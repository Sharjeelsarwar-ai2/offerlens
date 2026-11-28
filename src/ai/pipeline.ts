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

export interface PipelineOptions {
  /** Label for this run's steps, e.g. "Offer A" on Compare. */
  label?: string;
  /** Key making step ids unique inside one trail, e.g. "a" / "b". */
  key?: string;
  /** Called with a fresh trail snapshot after every step change. */
  onEvent?: (events: AgentEvent[]) => void;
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
          : `Reading chunk ${p.chunk} of ${p.chunks}…`;
      onProgress?.({
        phase: 'extracting',
        message:
          p.phase === 'retrying'
            ? `Chunk ${p.chunk} of ${p.chunks} did not parse — retrying once…`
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

  let verification: VerificationResult;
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
  trail.finish(verifierStep.id, summaryLine(verification));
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
