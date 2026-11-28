import type { EvidenceField, FieldName } from './extract';

/**
 * The code quote-check (guide Step 14, "code check first — no model").
 * Pure functions, no network: every non-null extracted value must be
 * backed by an exact sentence from the letter, and the value must
 * match what that sentence actually says. Shared by extraction
 * (Step 3 validation) and verification (Step 14 code pass), so the
 * two passes can never disagree about what counts as evidence.
 */

export function normalizeText(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Digits only, for comparing amounts and hours across formats. */
export function digitsOf(text: string): string {
  return text.replace(/[^0-9]/g, '');
}

export function quoteInLetter(evidence: string, letter: string): boolean {
  const normEvidence = normalizeText(evidence);
  if (normEvidence.length < 3) return false;
  return normalizeText(letter).includes(normEvidence);
}

/** Significant words of a value (length > 2), for the "value in evidence" check. */
function significantWords(value: string): string[] {
  return normalizeText(value)
    .split(' ')
    .filter((w) => w.length > 2);
}

/** Fraction of the value's significant words that appear in the evidence. */
export function valueWordsInEvidence(value: string, evidence: string): number {
  const words = significantWords(value);
  if (words.length === 0) return 1;
  const normEvidence = ` ${normalizeText(evidence)} `;
  const found = words.filter((w) => normEvidence.includes(` ${w} `)).length;
  return found / words.length;
}

const DURATION_WORDS = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(day|week|month|year)s?\b/i;
const MONTH_NAMES = [
  'january', 'february', 'march', 'april', 'may', 'june',
  'july', 'august', 'september', 'october', 'november', 'december',
  'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec',
];

/**
 * Does the value match what its own evidence quote says? This is the
 * field-meaning check (rerun pack Rule 5): a fact that does not match
 * its field's meaning fails here — e.g. paid annual leave as
 * certificate_promised, or termination rights as notice_period.
 * Returns null when it matches, or a short reason when it does not.
 */
export function valueMatchesEvidence(field: FieldName, value: unknown, evidence: string): string | null {
  const ev = normalizeText(evidence);
  const str = typeof value === 'string' ? value : String(value);

  switch (field) {
    case 'role': {
      if (/^dear\b/.test(normalizeText(evidence))) return 'evidence is a greeting, not the job title';
      if (valueWordsInEvidence(str, evidence) < 0.6) return 'role is not in its evidence quote';
      return null;
    }
    case 'company': {
      if (valueWordsInEvidence(str, evidence) < 0.6) return 'company name is not in its evidence quote';
      return null;
    }
    case 'type': {
      const expected = ev.includes('internship')
        ? 'internship'
        : /\b(employment|full-time|full time|part-time|part time|job|position)\b/.test(ev)
          ? 'job'
          : null;
      if (expected && str !== expected) return `evidence describes a ${expected}, not "${str}"`;
      return null;
    }
    case 'pay_amount': {
      // A deposit, fee or bond figure is NOT pay (rerun Rule 8):
      // the code check drops it even if the model disobeyed the
      // prompt — e.g. a Rs 20,000 security deposit as pay_amount.
      if (/\b(deposit|bond|fee)\b/.test(ev)) return 'pay figure is a deposit, fee or bond, not salary';
      const vDigits = digitsOf(str);
      const eDigits = digitsOf(evidence);
      if (!vDigits || !eDigits.includes(vDigits)) return 'pay figure is not in its evidence quote';
      return null;
    }
    case 'hours_per_week': {
      const vDigits = digitsOf(str);
      const eDigits = digitsOf(evidence);
      if (!vDigits || !eDigits.includes(vDigits)) return 'hours figure is not in its evidence quote';
      return null;
    }
    case 'is_unpaid': {
      if (value === true) {
        if (!/\b(unpaid|without pay|no pay)\b/.test(ev)) return 'letter does not say the role is unpaid';
        return null;
      }
      if (value === false) {
        // Paid leave is not pay (Rules 6/16): "14 days of paid annual
        // leave" as evidence for is_unpaid=false is an invention.
        if (/\bleave\b/.test(ev) && !/\b(salary|rs|per month|per week|stipend|wage)\b/.test(ev)) {
          return 'evidence is about leave, not pay';
        }
        if (!/\b(salary|paid|pay|rs|per month|per week)\b/.test(ev)) return 'letter does not state pay';
        return null;
      }
      return 'is_unpaid must be true, false, or null';
    }
    case 'start_date': {
      const tokens = normalizeText(str).split(' ').filter((t) => t.length > 1);
      const monthHit = tokens.some((t) => MONTH_NAMES.includes(t));
      const numHit = tokens.some((t) => /\d+/.test(t) && ev.includes(t));
      if (!monthHit && !numHit) return 'start date is not in its evidence quote';
      // Rule 12: the year must not be dropped when the evidence
      // states it ("5 November" is not "5 November 2026").
      if (!/\b(19|20)\d{2}\b/.test(str) && /\b(19|20)\d{2}\b/.test(evidence)) {
        return 'start date is missing the year stated in its evidence';
      }
      return null;
    }
    case 'duration': {
      // A lone end date is not a duration (gate error 4): the value
      // must state a span — a length word or two dates.
      if (!DURATION_WORDS.test(str) && !/–|-/.test(str)) {
        return 'duration must be a span, not a single date';
      }
      // A probation length alone is not the duration (rerun Rule 11):
      // when the evidence is a probation sentence, the value must say
      // so — e.g. "probation 3 months (ongoing role)".
      if (/\bprobation\b/.test(ev) && !/\b(probation|ongoing)\b/.test(normalizeText(str))) {
        return 'duration is the probation length, not the full span';
      }
      // Rule 13 (mirror of the above): the value must not ADD a
      // probation or an ongoing role the evidence does not state —
      // a fixed-duration internship is neither. The "ongoing" check
      // is skipped when the evidence is a probation sentence, because
      // the "(ongoing role)" format legitimately follows a probation
      // period in an ongoing role (Rule 11).
      const normStr = normalizeText(str);
      if (/\bprobation\b/.test(normStr) && !/\bprobation\b/.test(ev)) {
        return 'value adds a probation period the evidence does not state';
      }
      if (/\bongoing\b/.test(normStr) && !/\b(probation|ongoing)\b/.test(ev)) {
        return 'value adds an ongoing role the evidence does not state';
      }
      return null;
    }
    case 'notice_period': {
      // Rule 10 (strengthened): "None" / "N/A" is not a notice
      // period — it is the absence of one, so the value is null.
      const trimmed = str.trim().toLowerCase();
      if (
        trimmed === 'none' ||
        trimmed === 'n/a' ||
        trimmed === 'na' ||
        trimmed === 'not applicable' ||
        trimmed === 'no notice period' ||
        trimmed === 'no notice'
      ) {
        return '"None" is not a notice period — return null when none is stated';
      }
      // "May terminate without notice" states NO notice period (gate
      // error 6): a notice period must name a length of time.
      if (!DURATION_WORDS.test(str)) return 'no notice length is stated in the evidence';
      return null;
    }
    case 'termination_clause': {
      if (!ev.includes('terminat')) return 'evidence does not mention termination';
      return null;
    }
    case 'certificate_promised': {
      if (!ev.includes('certificate')) return 'evidence does not mention a certificate';
      if (/^(no|not)\b/i.test(str.trim())) {
        if (!/\b(no certificate|not be issued|will not|no .* will be issued)\b/.test(ev)) {
          return 'evidence does not say no certificate is issued';
        }
      }
      return null;
    }
    case 'fee_or_deposit_mentioned': {
      if (!/\b(fee|deposit|security|payment|payable)\b/.test(ev)) {
        return 'evidence does not mention a fee or deposit';
      }
      // Company-paid expenses are NOT fees (rerun Rule 9): the
      // company covering relocation costs is not a fee or deposit.
      if (/\brelocation\b/.test(ev) && /\b(cover|reimburse)\b/.test(ev)) {
        return 'evidence describes company-paid relocation, not a fee or deposit';
      }
      return null;
    }
    case 'bond_or_buyout': {
      if (!/\b(bond|buyout|buy-out)\b/.test(ev) && !(/\bpay\b/.test(ev) && /\bleav/.test(ev))) {
        return 'evidence does not mention a bond or buyout';
      }
      return null;
    }
    case 'ip_ownership_clause': {
      if (!/\b(intellectual property|invention|belong|property)\b/.test(ev)) {
        return 'evidence does not mention IP ownership';
      }
      // Rule 16: the IP field must not carry another clause — annual
      // leave and non-compete text belong in their own fields.
      if (/\b(leave|competitor|competing)\b/.test(normalizeText(str))) {
        return 'IP field contains another clause (leave or non-compete)';
      }
      return null;
    }
    case 'non_compete_clause': {
      if (!/\b(competitor|competing|not work for|not join)\b/.test(ev)) {
        return 'evidence does not mention a non-compete';
      }
      return null;
    }
    case 'location': {
      if (valueWordsInEvidence(str, evidence) < 0.6) return 'location is not in its evidence quote';
      return null;
    }
    case 'pay_period': {
      if (!/\b(per month|monthly|per week|weekly|per year|annually|per annum)\b/.test(ev)) {
        return 'evidence does not state a pay period';
      }
      return null;
    }
    default:
      return null;
  }
}

export function emptyEvidenceField(): EvidenceField {
  return { value: null, evidence: null, status: 'unverified', candidates: [] };
}

export interface FieldCheck {
  field: EvidenceField;
  /** True when the code check changed the value (e.g. enum normalisation). */
  corrected: boolean;
  /** Short reason when the value was dropped. */
  problem: string | null;
}

/**
 * One field through the code quote-check. A non-null value survives
 * only with exact evidence in the letter and a value that matches it.
 * offer_type is normalised to the enum here ("Full-time" → "job") and
 * marked corrected — the one code fix the gate asked for (error 2).
 */
export function checkField(fieldName: FieldName, field: EvidenceField, letter: string): FieldCheck {
  const checked: EvidenceField = {
    value: field.value,
    evidence: field.evidence,
    status: field.status,
    candidates: field.candidates,
  };

  if (checked.value === null || checked.value === undefined || checked.value === '') {
    checked.value = null;
    checked.evidence = null;
    return { field: checked, corrected: false, problem: null };
  }

  // Rule 3 (strengthened, Prompt v3): if the letter says nothing
  // about pay at all, is_unpaid cannot be true or false — the model
  // invented it. The evidence check in valueMatchesEvidence is the
  // backstop; this letter-level check catches the case where any
  // sentence is cited as if it were pay evidence.
  if (fieldName === 'is_unpaid') {
    const letterHasPay =
      /\b(unpaid|salary|stipend|wage|remuneration|compensation|honorarium|paid|pay)\b/i.test(letter) ||
      /rs\s*\d/i.test(letter) ||
      /\bper (month|week|year|annum)\b/i.test(letter);
    if (!letterHasPay) {
      checked.value = null;
      checked.evidence = null;
      return { field: checked, corrected: false, problem: 'letter does not state anything about pay' };
    }
  }

  // offer_type is an enum (job / internship / other) — never the
  // arrangement wording. Normalise, do not drop.
  if (fieldName === 'type' && typeof checked.value === 'string') {
    const raw = checked.value.trim().toLowerCase();
    if (raw === 'job' || raw === 'internship' || raw === 'other') {
      checked.value = raw;
    } else if (raw.includes('intern')) {
      checked.value = 'internship';
    } else if (raw.includes('full') || raw.includes('part') || raw.includes('remote') || raw.includes('hybrid') || raw.includes('employ')) {
      checked.value = 'job';
    } else {
      checked.value = null;
      checked.evidence = null;
      return { field: checked, corrected: false, problem: `offer type "${field.value}" is not job / internship / other` };
    }
    if (checked.value !== field.value) {
      // Keep the original evidence; the value-vs-evidence check below
      // still has to pass for the corrected value.
      const problem = checked.evidence
        ? valueMatchesEvidence(fieldName, checked.value, checked.evidence)
        : 'no evidence';
      if (problem) {
        checked.value = null;
        checked.evidence = null;
        return { field: checked, corrected: false, problem };
      }
      checked.status = 'corrected';
      return { field: checked, corrected: true, problem: null };
    }
  }

  if (typeof checked.evidence !== 'string' || checked.evidence.trim().length === 0) {
    checked.value = null;
    checked.evidence = null;
    return { field: checked, corrected: false, problem: 'value has no evidence quote' };
  }

  if (!quoteInLetter(checked.evidence, letter)) {
    checked.value = null;
    checked.evidence = null;
    return { field: checked, corrected: false, problem: 'evidence quote is not in the letter' };
  }

  const mismatch = valueMatchesEvidence(fieldName, checked.value, checked.evidence);
  if (mismatch) {
    checked.value = null;
    checked.evidence = null;
    return { field: checked, corrected: false, problem: mismatch };
  }

  return { field: checked, corrected: false, problem: null };
}
