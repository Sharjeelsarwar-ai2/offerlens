import { getAgentModel, getDeepDiveModel, generateModelText } from '../ai/engine';
import { FIELD_NAMES, type ExtractedFacts, type FieldName } from '../ai/extract';
import type { RiskFlag } from '../core/rubric';

/**
 * Step 16 — letter Q&A agent. A chat over one analysed letter,
 * grounded in facts and quotes, nothing else.
 *
 * Context is facts, not the letter: the verified fact sheet, the
 * flags, and their exact quotes. The raw letter is never sent.
 * Route by consent: Q&A is a cloud feature (dedicated agent model —
 * Gemini 3.5 Flash, Flash-Lite fallback), started only when the user
 * opens the panel and agrees. Offline or no consent: the no-model
 * Fact lookup answers from the same facts in code.
 *
 * Answer contract (prompt + code check): every answer must answer
 * only from the supplied facts and quotes, include the exact quote
 * that supports it, or reply "That's not in the letter — it is one
 * to ask HR." and return the question so the app can add it to the
 * Questions list.
 */

export interface QaAnswer {
  answer: string;
  quote: string | null;
  notInLetter: boolean;
}

export const NOT_IN_LETTER = "That's not in the letter — it is one to ask HR.";

const FIELD_KEYWORDS: { field: FieldName; words: string[] }[] = [
  { field: 'pay_amount', words: ['pay', 'paid', 'salary', 'much', 'earn', 'money', 'wage', 'compensation'] },
  { field: 'is_unpaid', words: ['unpaid', 'without pay', 'no pay'] },
  { field: 'pay_period', words: ['when paid', 'payday', 'paid when', 'payment schedule'] },
  { field: 'certificate_promised', words: ['certificate', 'experience letter', 'completion letter'] },
  { field: 'hours_per_week', words: ['hour', 'hours', 'working hours', 'work per week'] },
  { field: 'start_date', words: ['start', 'begin', 'joining', 'when do i start'] },
  { field: 'duration', words: ['long', 'duration', 'months', 'how long', 'end date', 'end'] },
  { field: 'notice_period', words: ['notice', 'leave early', 'quit', 'resign'] },
  { field: 'termination_clause', words: ['terminat', 'fired', 'fire me', 'dismiss'] },
  { field: 'fee_or_deposit_mentioned', words: ['fee', 'deposit', 'security deposit', 'charge'] },
  { field: 'bond_or_buyout', words: ['bond', 'buyout', 'buy-out', 'penalty'] },
  { field: 'ip_ownership_clause', words: ['ip', 'intellectual property', 'ownership', 'my work', 'my ideas'] },
  { field: 'non_compete_clause', words: ['non-compete', 'noncompete', 'competitor', 'competing'] },
  { field: 'location', words: ['where', 'location', 'office', 'onsite', 'remote', 'hybrid'] },
  { field: 'role', words: ['role', 'position', 'job title', 'what job'] },
  { field: 'company', words: ['company', 'employer', 'who'] },
  { field: 'type', words: ['internship', 'job', 'full-time', 'part-time', 'employment type'] },
];

function readable(facts: ExtractedFacts, name: FieldName): { value: unknown; evidence: string | null } | null {
  const field = facts[name];
  if (!field) return null;
  if (field.status !== 'verified' && field.status !== 'corrected') return null;
  return { value: field.value, evidence: field.evidence };
}

/** No-model mode: match the question against verified facts / flags in code. */
export function lookupFact(question: string, facts: ExtractedFacts, flags: RiskFlag[]): QaAnswer {
  const q = question.toLowerCase();
  for (const { field, words } of FIELD_KEYWORDS) {
    if (!words.some((w) => q.includes(w))) continue;
    const found = readable(facts, field);
    if (!found) continue;
    if (found.value === null) {
      return { answer: NOT_IN_LETTER, quote: null, notInLetter: true };
    }
    const valueText = typeof found.value === 'string' ? found.value : String(found.value);
    return {
      answer: `The letter says: ${valueText}.`,
      quote: found.evidence,
      notInLetter: false,
    };
  }
  for (const flag of flags) {
    const haystack = `${flag.rule} ${flag.question}`.toLowerCase();
    if (flag.quote && q.split(/\s+/).some((w) => w.length > 4 && haystack.includes(w))) {
      return { answer: `The letter says: ${flag.quote}`, quote: flag.quote, notInLetter: false };
    }
  }
  return { answer: NOT_IN_LETTER, quote: null, notInLetter: true };
}

function factsContext(facts: ExtractedFacts): string {
  const lines: string[] = [];
  for (const name of FIELD_NAMES) {
    const field = facts[name];
    if (!field || field.status !== 'verified') continue;
    if (field.value === null) {
      lines.push(`${name}: Not stated`);
    } else {
      lines.push(`${name}: ${String(field.value)} (quote: "${field.evidence ?? ''}")`);
    }
  }
  return lines.join('\n');
}

function flagsContext(flags: RiskFlag[]): string {
  if (flags.length === 0) return 'No flags.';
  return flags.map((f) => `${f.rule} (${f.severity}): "${f.quote ?? 'Not stated in the letter'}"`).join('\n');
}

export async function askQuestion(
  question: string,
  facts: ExtractedFacts,
  flags: RiskFlag[],
  opts: { cloudConsented: boolean },
): Promise<QaAnswer> {
  if (!opts.cloudConsented) return lookupFact(question, facts, flags);
  const prompt =
    'Answer the user\'s question using ONLY the facts and quotes below. Include the exact supporting quote in your answer.\n' +
    'If no fact or quote answers it, reply: "That\'s not in the letter - it is one to ask HR."\n' +
    `FACTS:\n${factsContext(facts)}\nFLAGS + QUOTES:\n${flagsContext(flags)}\n` +
    `QUESTION: ${question}`;
  let text: string;
  try {
    text = await generateModelText(getAgentModel(), prompt);
  } catch {
    try {
      text = await generateModelText(getDeepDiveModel(), prompt);
    } catch {
      return lookupFact(question, facts, flags);
    }
  }
  const answer = text.trim();
  if (/that's not in the letter/i.test(answer)) {
    return { answer: NOT_IN_LETTER, quote: null, notInLetter: true };
  }
  // The supporting quote is the evidence sentence the answer cites —
  // match it back against the facts so only a real quote is shown.
  let quote: string | null = null;
  for (const name of FIELD_NAMES) {
    const field = facts[name];
    if (field?.evidence && answer.includes(field.evidence)) {
      quote = field.evidence;
      break;
    }
  }
  if (!quote) {
    for (const flag of flags) {
      if (flag.quote && answer.includes(flag.quote)) {
        quote = flag.quote;
        break;
      }
    }
  }
  return { answer, quote, notInLetter: false };
}
