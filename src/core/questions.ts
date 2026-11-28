import type { RiskFlag } from './rubric';

/**
 * Step 4 — flags -> questions for HR. One question per flag; the
 * Questions list is shown on the results screen with a Copy button.
 */
export function buildQuestions(flags: RiskFlag[]): string[] {
  const seen = new Set<string>();
  const questions: string[] = [];
  for (const f of flags) {
    if (!seen.has(f.question)) {
      seen.add(f.question);
      questions.push(f.question);
    }
  }
  return questions;
}
