import { getAgentModel, getDeepDiveModel, generateModelText } from '../ai/engine';
import type { ExtractedFacts, FieldName } from '../ai/extract';
import type { RiskFlag } from '../core/rubric';

/**
 * Step 15 — offer comparison agent. Mostly orchestration: it reuses
 * the pipeline twice. Alignment and ranking are computed in code
 * with traceable reasons. The dedicated agent model (Gemini 3.5
 * Flash) only words the explanation, by consent — the ranking itself
 * never comes from a model.
 *
 * Ranking order (guide, published): (1) a fee or deposit loses to no
 * fee; (2) stated pay beats Not stated, and a paid offer beats an
 * unpaid one; (3) fewer High flags wins; (4) certificate promised
 * beats Not stated for internships; (5) a bond or non-compete counts
 * against that side. If the rules tie, the result is No clear winner.
 */

export interface ComparedOffer {
  label: string;
  facts: ExtractedFacts;
  flags: RiskFlag[];
}

export interface ComparisonRow {
  field: string;
  a: string;
  b: string;
}

export type ComparisonWinner = 'A' | 'B' | 'tie';

export interface ComparisonResult {
  rows: ComparisonRow[];
  winner: ComparisonWinner;
  reasons: string[];
  scoreA: number;
  scoreB: number;
}

function readable(facts: ExtractedFacts, name: FieldName): unknown {
  const field = facts[name];
  if (!field) return null;
  if (field.status !== 'verified' && field.status !== 'corrected') return null;
  return field.value;
}

function display(facts: ExtractedFacts, name: FieldName): string {
  const value = readable(facts, name);
  if (value === null || value === undefined) return 'Not stated';
  if (name === 'pay_amount' && typeof value === 'number') return `Rs ${value.toLocaleString('en-US')}`;
  if (name === 'hours_per_week' && typeof value === 'number') return `${value} hours`;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function highFlags(flags: RiskFlag[]): number {
  return flags.filter((f) => f.severity === 'high').length;
}

function hasBondOrNonCompete(facts: ExtractedFacts): boolean {
  return readable(facts, 'bond_or_buyout') !== null || readable(facts, 'non_compete_clause') !== null;
}

export function compareOffers(a: ComparedOffer, b: ComparedOffer): ComparisonResult {
  const rows: ComparisonRow[] = [
    { field: 'Pay', a: display(a.facts, 'pay_amount'), b: display(b.facts, 'pay_amount') },
    { field: 'Type', a: display(a.facts, 'type'), b: display(b.facts, 'type') },
    { field: 'Duration', a: display(a.facts, 'duration'), b: display(b.facts, 'duration') },
    { field: 'Hours per week', a: display(a.facts, 'hours_per_week'), b: display(b.facts, 'hours_per_week') },
    { field: 'Certificate', a: display(a.facts, 'certificate_promised'), b: display(b.facts, 'certificate_promised') },
    { field: 'Fee or deposit', a: display(a.facts, 'fee_or_deposit_mentioned'), b: display(b.facts, 'fee_or_deposit_mentioned') },
    { field: 'Notice period', a: display(a.facts, 'notice_period'), b: display(b.facts, 'notice_period') },
    { field: 'Bond / non-compete', a: hasBondOrNonCompete(a.facts) ? 'Yes' : 'No', b: hasBondOrNonCompete(b.facts) ? 'Yes' : 'No' },
  ];

  const reasons: string[] = [];
  let scoreA = 0;
  let scoreB = 0;
  const award = (side: 'A' | 'B', reason: string) => {
    if (side === 'A') scoreA += 1;
    else scoreB += 1;
    reasons.push(reason);
  };

  // (1) A fee or deposit loses to no fee.
  const feeA = readable(a.facts, 'fee_or_deposit_mentioned') !== null;
  const feeB = readable(b.facts, 'fee_or_deposit_mentioned') !== null;
  if (feeA && !feeB) award('B', `${b.label} asks for no fee; ${a.label} asks for one.`);
  if (feeB && !feeA) award('A', `${a.label} asks for no fee; ${b.label} asks for one.`);

  // (2) Stated pay beats Not stated; paid beats unpaid.
  const payA = readable(a.facts, 'pay_amount');
  const payB = readable(b.facts, 'pay_amount');
  const unpaidA = readable(a.facts, 'is_unpaid') === true;
  const unpaidB = readable(b.facts, 'is_unpaid') === true;
  if (payA !== null && payB === null) award('A', `${a.label} states pay; ${b.label} does not.`);
  if (payB !== null && payA === null) award('B', `${b.label} states pay; ${a.label} does not.`);
  if (unpaidA && !unpaidB) award('B', `${a.label} is unpaid; ${b.label} is paid.`);
  if (unpaidB && !unpaidA) award('A', `${b.label} is unpaid; ${a.label} is paid.`);

  // (3) Fewer High flags wins.
  const highA = highFlags(a.flags);
  const highB = highFlags(b.flags);
  if (highA < highB) award('A', `${a.label} has ${highA} high-risk flag${highA === 1 ? '' : 's'}; ${b.label} has ${highB}.`);
  if (highB < highA) award('B', `${b.label} has ${highB} high-risk flag${highB === 1 ? '' : 's'}; ${a.label} has ${highA}.`);

  // (4) Certificate promised beats Not stated (internships).
  const typeA = readable(a.facts, 'type');
  const typeB = readable(b.facts, 'type');
  const certA = readable(a.facts, 'certificate_promised');
  const certB = readable(b.facts, 'certificate_promised');
  const certWins = (cert: unknown): boolean =>
    typeof cert === 'string' && /^(yes|y)\b/i.test(cert.trim());
  if ((typeA === 'internship' || typeB === 'internship') && certWins(certA) && !certWins(certB)) {
    award('A', `${a.label} promises a certificate; ${b.label} does not.`);
  }
  if ((typeA === 'internship' || typeB === 'internship') && certWins(certB) && !certWins(certA)) {
    award('B', `${b.label} promises a certificate; ${a.label} does not.`);
  }

  // (5) A bond or non-compete counts against that side.
  const bondA = hasBondOrNonCompete(a.facts);
  const bondB = hasBondOrNonCompete(b.facts);
  if (bondA && !bondB) award('B', `${a.label} carries a bond or non-compete; ${b.label} does not.`);
  if (bondB && !bondA) award('A', `${b.label} carries a bond or non-compete; ${a.label} does not.`);

  const winner: ComparisonWinner = scoreA === scoreB ? 'tie' : scoreA > scoreB ? 'A' : 'B';
  if (winner === 'tie') {
    reasons.push('No clear winner — the two offers are even on the rules above.');
  }
  return { rows, winner, reasons, scoreA, scoreB };
}

function factsForExplanation(offer: ComparedOffer): string {
  const lines: string[] = [];
  const names: FieldName[] = [
    'role', 'type', 'pay_amount', 'is_unpaid', 'duration', 'hours_per_week',
    'certificate_promised', 'fee_or_deposit_mentioned', 'notice_period',
    'bond_or_buyout', 'non_compete_clause',
  ];
  for (const name of names) {
    const value = readable(offer.facts, name);
    lines.push(`${name}: ${value === null || value === undefined ? 'Not stated' : String(value)}`);
  }
  return lines.join('; ');
}

export async function explainRanking(
  result: ComparisonResult,
  a: ComparedOffer,
  b: ComparedOffer,
): Promise<string> {
  const winnerText =
    result.winner === 'tie' ? 'No clear winner' : result.winner === 'A' ? a.label : b.label;
  const prompt =
    'Explain this already-decided ranking in 3-4 plain sentences.\n' +
    `Winner: ${winnerText}  Reasons from code: ${result.reasons.join(' ')}\n` +
    `Offer A facts: ${factsForExplanation(a)}\n` +
    `Offer B facts: ${factsForExplanation(b)}\n` +
    'Use only these facts and reasons. Do not change the ranking, do not add a reason that is not listed, no legal advice.';
  try {
    return await generateModelText(getAgentModel(), prompt);
  } catch {
    return await generateModelText(getDeepDiveModel(), prompt);
  }
}
