import { extractFacts, type ExtractedFacts, type ExtractionMode } from './extract';
import { verifyFacts, type VerificationResult } from '../agents/verify';
import { applyRubric, type RiskFlag } from '../core/rubric';
import { buildQuestions } from '../core/questions';
import { AgentTrail, pipelineStepPlan, type AgentEvent } from './activity';

/**
 * The full analysis pipeline, shared by Analyse (/) and Compare
 * (/compare): extraction (Step 3) → verification (Step 14) → rubric
 * (Step 4) → questions. One function, so both screens run the exact
 * same checks. `mode` comes from the router's decision (Step 2).
 *
 * Agent activity: every step the pipeline really runs is reported
 * through `opts.onEvent` as it happens — Extractor, Verifier, then
 * the deterministic risk check (labelled "rules, no AI", never an
 * agent). The finished trail comes back in the result, so the UI can
 * keep it as the run's activity record after the results land.
 */

export interface AnalysisResult {
  facts: ExtractedFacts;
  flags: RiskFlag[];
  questions: string[];
  verification: VerificationResult;
  inferenceSource: 'ON_DEVICE' | 'IN_CLOUD';
  modelUsed: string;
  durationMs: number;
  /** The run's activity trail, in the order the steps ran. */
  trail: AgentEvent[];
}

export interface PipelineProgress {
  phase: 'extracting' | 'verifying';
  message: string;
}

/**
 * The intermediate result, emitted as soon as extraction finishes
 * and BEFORE verification runs (28 Nov 2026, on-device speed work:
 * Nano extraction alone takes ~5 min per letter on Hasnain's
 * machine, and verification adds a second pass on top — so the
 * fact sheet must reach the screen at the extraction mark, not
 * only at the end of the whole run).
 *
 * `facts` is the sheet exactly as pulled — every field still
 * 'unverified' (or 'needs_review' on a chunk conflict). It is NOT
 * the verified sheet: nothing here has passed the second pass yet,
 * so the UI must show it as "checking…" and must replace it with
 * the final result's facts when they arrive. No flag, question or
 * save may be derived from this payload.
 */
export interface ExtractionReady {
  facts: ExtractedFacts;
  chunks: number;
  durationMs: number;
  modelUsed: string;
  inferenceSource: 'ON_DEVICE' | 'IN_CLOUD';
  /** True when a chunk failed to parse even after the retry. */
  partial: boolean;
  /** Trail snapshot at the moment extraction finished. */
  trail: AgentEvent[];
}

/** Pure builder for the intermediate payload — kept separate so it
    is unit-testable without a model. */
export function buildExtractionReady(
  extraction: { facts: ExtractedFacts; chunks: number; durationMs: number; modelUsed: string; inferenceSource: 'ON_DEVICE' | 'IN_CLOUD'; partial: boolean },
  trail: AgentEvent[],
): ExtractionReady {
  return {
    facts: extraction.facts,
    chunks: extraction.chunks,
    durationMs: extraction.durationMs,
    modelUsed: extraction.modelUsed,
    inferenceSource: extraction.inferenceSource,
    partial: extraction.partial,
    trail,
  };
}

export interface PipelineOptions {
  /** Label for this run's steps, e.g. "Offer A" on Compare. */
  label?: string;
  /** Key making step ids unique inside one trail, e.g. "a" / "b". */
  key?: string;
  /** Called with a fresh trail snapshot after every step change. */
  onEvent?: (events: AgentEvent[]) => void;
  /**
   * Called ONCE, immediately after extraction finishes and before
   * verification starts, with the extracted (still unverified) fact
   * sheet. Lets the UI show results progressively instead of all
   * at once at the end. Optional — callers that ignore it see the
   * exact same final result as before.
   */
  onExtracted?: (ready: ExtractionReady) => void;
}

function summaryLine(result: VerificationResult): string {
  const s = result.summary;
  const parts = [`${s.verified} verified`];
  if (s.corrected > 0) parts.push(`${s.corrected} corrected`);
  if (s.notStated > 0) parts.push(`${s.notStated} not stated`);
  if (s.unverified > 0) parts.push(`${s.unverified} could not be confirmed`);
  if (s.needsReview > 0) parts.push(`${s.needsReview} need review`);
  if (s.quoteCheckedOnly) parts.push('quote-checked only');
  return parts.join(' · ');
}

export async function runAnalysis(
  letter: string,
  mode: ExtractionMode,
  onProgress?: (p: PipelineProgress) => void,
  opts?: PipelineOptions,
): Promise<AnalysisResult> {
  const started = Date.now();
  const trail = new AgentTrail();
  const steps = pipelineStepPlan(mode, opts);
  const [extractorStep, verifierStep, riskStep] = steps;
  for (const step of steps) trail.queue(step);
  const emit = () => opts?.onEvent?.(trail.snapshot());
  emit();

  let extraction;
  try {
    trail.start(extractorStep.id, 'Reading the letter…');
    emit();
    extraction = await extractFacts(letter, mode, (p) => {
      const message =
        p.phase === 'retrying'
          ? `Chunk ${p.chunk} of ${p.chunks} did not parse — retrying once…`
          : p.phase === 'empty_retry'
            ? `On-device extraction returned no facts — trying once more…`
            : `Reading chunk ${p.chunk} of ${p.chunks}…`;
      onProgress?.({
        phase: 'extracting',
        message:
          p.phase === 'retrying'
            ? `Chunk ${p.chunk} of ${p.chunks} did not parse — retrying once…`
            : p.phase === 'empty_retry'
              ? `On-device extraction returned no facts — trying once more…`
              : `Extracting facts — chunk ${p.chunk} of ${p.chunks}…`,
      });
      trail.update(extractorStep.id, message);
      emit();
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    trail.fail(extractorStep.id, message);
    emit();
    throw e;
  }
  const pulled = Object.values(extraction.facts).filter((f) => f.value !== null).length;
  trail.finish(
    extractorStep.id,
    `${pulled} fields pulled · ${extraction.chunks} chunk${extraction.chunks === 1 ? '' : 's'} · ${(extraction.durationMs / 1000).toFixed(1)}s`,
  );
  emit();
  // Progressive results: the extracted sheet goes out NOW, before
  // the verification pass — on Nano the second pass costs minutes
  // more, and the user should see the sheet at the extraction mark.
  opts?.onExtracted?.(buildExtractionReady(extraction, trail.snapshot()));

  let verification: VerificationResult;
  const verifyStarted = Date.now();
  try {
    trail.start(verifierStep.id, 'Checking the facts against the letter’s exact words…');
    emit();
    verification = await verifyFacts(
      extraction.facts,
      letter,
      mode === 'only_on_device' ? 'only_on_device' : 'only_in_cloud',
      (p) => {
        if (p.total > 0) {
          onProgress?.({ phase: 'verifying', message: `Verifying facts — ${p.done} of ${p.total} checked…` });
          trail.update(verifierStep.id, `Checking ${p.field} — ${p.done} of ${p.total}…`);
          emit();
        }
      },
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    trail.fail(verifierStep.id, message);
    emit();
    throw e;
  }
  const verifyMs = Date.now() - verifyStarted;
  trail.finish(verifierStep.id, `${summaryLine(verification)} · ${(verifyMs / 1000).toFixed(1)}s`);
  emit();

  trail.start(riskStep.id, 'Scoring the verified facts against the rubric…');
  emit();
  const flags = applyRubric(verification.facts);
  const high = flags.filter((f) => f.severity === 'high').length;
  trail.finish(
    riskStep.id,
    flags.length === 0
      ? 'No flags — nothing tripped the rubric.'
      : `${flags.length} flag${flags.length === 1 ? '' : 's'} · ${high} high`,
  );
  emit();

  return {
    facts: verification.facts,
    flags,
    questions: buildQuestions(flags),
    verification,
    inferenceSource: extraction.inferenceSource,
    modelUsed: extraction.modelUsed,
    durationMs: Date.now() - started,
    trail: trail.snapshot(),
  };
}
