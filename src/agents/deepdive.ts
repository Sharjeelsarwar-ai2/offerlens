import { getDeepDiveModel, generateModelText } from '../ai/engine';
import { FIELD_NAMES, type ExtractedFacts } from '../ai/extract';
import type { RiskFlag } from '../core/rubric';

/**
 * Step 5 — optional cloud deep-dive. Model: gemini-3.5-flash-lite,
 * named explicitly, via Firebase AI Logic, only_in_cloud. This code
 * path does not exist until the user presses "Ask cloud AI" on a
 * specific flag. The request sends ONLY the flag name, the clause
 * quote, and the extracted facts it needs — stripped of names,
 * company, emails, and dates of birth. Never the raw letter.
 */

function factsForDeepDive(facts: ExtractedFacts): string {
  const lines: string[] = [];
  for (const name of FIELD_NAMES) {
    // Names and company are stripped before anything is sent.
    if (name === 'company' || name === 'role') continue;
    const field = facts[name];
    if (!field || field.status !== 'verified' || field.value === null) continue;
    lines.push(`${name}: ${String(field.value)}`);
  }
  return lines.length > 0 ? lines.join('; ') : 'No other facts were verified.';
}

export async function explainFlag(flag: RiskFlag, facts: ExtractedFacts): Promise<string> {
  const prompt =
    'Explain this contract clause in plain language for a student.\n' +
    `Flag: ${flag.rule}  Clause quote: "${flag.quote ?? 'Not stated in the letter'}"\n` +
    `Facts you may use: ${factsForDeepDive(facts)}\n` +
    'Reply with: 1) what it means in 2-3 short sentences, ' +
    '2) what it means in practice, 3) one question for HR. ' +
    'Do not give legal advice.';
  return generateModelText(getDeepDiveModel(), prompt);
}
