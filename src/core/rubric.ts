import type { ExtractedFacts, FieldName } from '../ai/extract';

/**
 * Step 4 — the risk rubric. TYPES ONLY for now.
 *
 * Scoring is NOT an AI job: plain TypeScript rules over the extracted
 * facts. Same input, same flags, every time. The rubric reads only
 * the `value` of fields whose status is 'verified' or 'corrected';
 * 'unverified' and 'needs_review' fields are scored as Not stated.
 *
 * Rules are the guide's table (p.9), tuned with the real letters so
 * the guide's own Done-when holds: the risky sample triggers 7
 * flags, the clean sample 0. Two tunings, both documented:
 *  - IP ownership is flagged only when the clause claims everything
 *    ("belong solely", "all work ... belong") — a standard
 *    "IP you create belongs to the employer" clause is normal.
 *  - A non-compete is flagged only when it is broad (12+ months or
 *    country-wide) — a 6-month, one-city clause is standard.
 */

export type FlagSeverity = 'high' | 'medium' | 'low';
export type FlagGroup = 'Check first' | 'Worth asking' | 'For your records';

export interface RiskFlag {
  /** Rule name in plain English. */
  rule: string;
  severity: FlagSeverity;
  group: FlagGroup;
  /** The exact quote, or null when the letter does not state it. */
  quote: string | null;
  question: string;
}

const GROUP: Record<FlagSeverity, FlagGroup> = {
  high: 'Check first',
  medium: 'Worth asking',
  low: 'For your records',
};

/** Value only when the field is verified or corrected; otherwise Not stated. */
function readable(facts: ExtractedFacts, name: FieldName): unknown {
  const field = facts[name];
  if (!field) return null;
  if (field.status !== 'verified' && field.status !== 'corrected') return null;
  return field.value;
}

function evidenceOf(facts: ExtractedFacts, name: FieldName): string | null {
  const field = facts[name];
  if (!field) return null;
  if (field.status !== 'verified' && field.status !== 'corrected') return null;
  return typeof field.evidence === 'string' ? field.evidence : null;
}

function flag(rule: string, severity: FlagSeverity, quote: string | null, question: string): RiskFlag {
  return { rule, severity, group: GROUP[severity], quote, question };
}

/** "3 months" / "12 weeks" / "1 year" → weeks, for the unpaid-length rule. */
export function durationInWeeks(duration: unknown): number | null {
  if (typeof duration !== 'string') return null;
  const text = duration.toLowerCase();
  const match = text.match(/(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(day|week|month|year)s?/);
  if (!match) return null;
  const words: Record<string, number> = {
    one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
    nine: 9, ten: 10, eleven: 11, twelve: 12,
  };
  const amount = /^\d+$/.test(match[1]) ? Number(match[1]) : (words[match[1]] ?? 0);
  if (!amount) return null;
  if (match[2] === 'day') return amount / 7;
  if (match[2] === 'week') return amount;
  if (match[2] === 'month') return amount * 4.33;
  return amount * 52;
}

export function certificateIsNo(value: unknown): boolean {
  return typeof value === 'string' && /^(no|not)\b/i.test(value.trim());
}

export function applyRubric(facts: ExtractedFacts): RiskFlag[] {
  const flags: RiskFlag[] = [];
  const type = readable(facts, 'type');
  const pay = readable(facts, 'pay_amount');
  const isUnpaid = readable(facts, 'is_unpaid');
  const duration = readable(facts, 'duration');
  const fee = readable(facts, 'fee_or_deposit_mentioned');
  const certificate = readable(facts, 'certificate_promised');
  const termination = readable(facts, 'termination_clause');
  const notice = readable(facts, 'notice_period');
  const bond = readable(facts, 'bond_or_buyout');
  const ip = readable(facts, 'ip_ownership_clause');
  const nonCompete = readable(facts, 'non_compete_clause');
  const startDate = readable(facts, 'start_date');
  const hours = readable(facts, 'hours_per_week');

  // Pay is null AND type is internship/job.
  if (pay === null && (type === 'internship' || type === 'job')) {
    flags.push(flag(
      'Pay not stated',
      'high',
      null,
      'Is this role paid, and if so, how much and when?',
    ));
  }

  // Unpaid AND the stint is over 4 weeks.
  if (isUnpaid === true) {
    const weeks = durationInWeeks(duration);
    if (weeks !== null && weeks > 4) {
      flags.push(flag(
        'Unpaid for more than 4 weeks',
        'medium',
        evidenceOf(facts, 'is_unpaid'),
        'What training or mentorship is included for an unpaid period of this length?',
      ));
    }
  }

  // Fee, deposit, or training charge mentioned.
  if (fee !== null) {
    flags.push(flag(
      'Fee or deposit required',
      'high',
      evidenceOf(facts, 'fee_or_deposit_mentioned'),
      'Why is a fee required, and is it refundable?',
    ));
  }

  // Certificate / completion letter is null — or explicitly refused — for an internship.
  if (type === 'internship' && (certificate === null || certificateIsNo(certificate))) {
    flags.push(flag(
      certificate === null ? 'Certificate not stated' : 'No certificate issued',
      'medium',
      evidenceOf(facts, 'certificate_promised'),
      'Will I receive a certificate or experience letter on completion?',
    ));
  }

  // Termination quote exists but notice period is null.
  if (termination !== null && notice === null) {
    flags.push(flag(
      'Termination stated, notice not stated',
      'medium',
      evidenceOf(facts, 'termination_clause'),
      'How much notice applies on both sides?',
    ));
  }

  // Bond or buyout.
  if (bond !== null) {
    flags.push(flag(
      'Bond or buyout clause',
      'high',
      evidenceOf(facts, 'bond_or_buyout'),
      'Can you explain this clause and what it covers after I leave?',
    ));
  }

  // IP ownership — only when the clause claims everything.
  if (ip !== null) {
    const quote = evidenceOf(facts, 'ip_ownership_clause') ?? '';
    const broad = /\bsolely\b/i.test(quote) || /\ball\s+(work|ideas|content|inventions|intellectual property)[^.]*\bbelong\b/i.test(quote);
    if (broad) {
      flags.push(flag(
        'All work and ideas belong to the company',
        'high',
        evidenceOf(facts, 'ip_ownership_clause'),
        'Can you explain what IP this covers after I leave?',
      ));
    }
  }

  // Non-compete — only when broad (12+ months or country-wide).
  if (nonCompete !== null) {
    const quote = evidenceOf(facts, 'non_compete_clause') ?? '';
    const months = durationInWeeks(nonCompete);
    const broad = (months !== null && months >= 52) || /\bPakistan\b/.test(quote) || /\bany competitor\b/i.test(quote);
    if (broad) {
      flags.push(flag(
        'Broad non-compete clause',
        'high',
        evidenceOf(facts, 'non_compete_clause'),
        'Can you explain this clause and what it covers after I leave?',
      ));
    }
  }

  // Start date, hours, or duration is null.
  if (startDate === null) {
    flags.push(flag('Start date not stated', 'low', null, 'Can you confirm the start date in writing?'));
  }
  if (hours === null) {
    flags.push(flag('Weekly hours not stated', 'low', null, 'Can you confirm the weekly hours in writing?'));
  }
  if (duration === null) {
    flags.push(flag('Duration not stated', 'low', null, 'Can you confirm the end date in writing?'));
  }

  return flags;
}
