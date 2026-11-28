import { extractFacts, type ExtractedFacts, type ExtractionMode } from './extract';
import { verifyFacts, type VerificationResult } from '../agents/verify';
import { applyRubric, type RiskFlag } from '../core/rubric';
import { buildQuestions } from '../core/questions';

/**
 * The full analysis pipeline, shared by Analyse (/) and Compare
 * (/compare): extraction (Step 3) → verification (Step 14) → rubric
 * (Step 4) → questions. One function, so both screens run the exact
 * same checks. `mode` comes from the router's decision (Step 2).
 */

export interface AnalysisResult {
  facts: ExtractedFacts;
  flags: RiskFlag[];
  questions: string[];
  verification: VerificationResult;
  inferenceSource: 'ON_DEVICE' | 'IN_CLOUD';
  modelUsed: string;
  durationMs: number;
}

export interface PipelineProgress {
  phase: 'extracting' | 'verifying';
  message: string;
}

export async function runAnalysis(
  letter: string,
  mode: ExtractionMode,
  onProgress?: (p: PipelineProgress) => void,
): Promise<AnalysisResult> {
  const started = Date.now();
  const extraction = await extractFacts(letter, mode, (p) => {
    onProgress?.({
      phase: 'extracting',
      message:
        p.phase === 'retrying'
          ? `Chunk ${p.chunk} of ${p.chunks} did not parse — retrying once…`
          : `Extracting facts — chunk ${p.chunk} of ${p.chunks}…`,
    });
  });
  const verification = await verifyFacts(
    extraction.facts,
    letter,
    mode === 'only_on_device' ? 'only_on_device' : 'only_in_cloud',
    (p) => {
      if (p.total > 0) {
        onProgress?.({ phase: 'verifying', message: `Verifying facts — ${p.done} of ${p.total} checked…` });
      }
    },
  );
  const flags = applyRubric(verification.facts);
  return {
    facts: verification.facts,
    flags,
    questions: buildQuestions(flags),
    verification,
    inferenceSource: extraction.inferenceSource,
    modelUsed: extraction.modelUsed,
    durationMs: Date.now() - started,
  };
}
