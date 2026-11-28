import type { ExtractedFacts, FieldName } from '../ai/extract';
import type { RiskFlag } from '../core/rubric';
import type { ComparedOffer, ComparisonResult } from '../agents/compare';
import { formatValue } from './fieldValue';

/**
 * The Comparison Report as plain text — the single source of truth
 * for the Download Markdown and Copy exports (28 Nov 2026). Pure:
 * no DOM, no clipboard, no network, so it is unit-tested in
 * test/report.test.ts. Only verified / corrected facts are quoted;
 * anything else reads "Not stated", the same rule compare.ts uses.
 */

const ROW_FIELD: Record<string, FieldName[]> = {
  Pay: ['pay_amount'],
  Type: ['type'],
  Duration: ['duration'],
  'Hours per week': ['hours_per_week'],
  Certificate: ['certificate_promised'],
  'Fee or deposit': ['fee_or_deposit_mentioned'],
  'Notice period': ['notice_period'],
  'Bond / non-compete': ['bond_or_buyout', 'non_compete_clause'],
};

function readableValue(facts: ExtractedFacts, name: FieldName): unknown {
  const field = facts[name];
  if (!field) return null;
  if (field.status !== 'verified' && field.status !== 'corrected') return null;
  return field.value;
}

/** The exact letter sentence behind a row, when the fact is verified. */
export function rowEvidence(facts: ExtractedFacts, rowField: string): string | null {
  for (const name of ROW_FIELD[rowField] ?? []) {
    const field = facts[name];
    if (!field) continue;
    if (field.status !== 'verified' && field.status !== 'corrected') continue;
    if (field.evidence) return field.evidence;
  }
  return null;
}

export function companyName(offer: ComparedOffer): string {
  const value = readableValue(offer.facts, 'company');
  return typeof value === 'string' && value.trim() ? value.trim() : offer.label;
}

export function comparisonReportTitle(a: ComparedOffer, b: ComparedOffer): string {
  return `${companyName(a)} vs ${companyName(b)}`;
}

function verdictLine(result: ComparisonResult, a: ComparedOffer, b: ComparedOffer): string {
  if (result.winner === 'tie') return 'No clear winner';
  return result.winner === 'A' ? `${companyName(a)} ranks ahead` : `${companyName(b)} ranks ahead`;
}

export function buildComparisonMarkdown(
  result: ComparisonResult,
  a: ComparedOffer,
  b: ComparedOffer,
  dateLabel: string,
): string {
  const lines: string[] = [];
  const nameA = companyName(a);
  const nameB = companyName(b);
  lines.push(`# Comparison report — ${nameA} vs ${nameB}`);
  lines.push('');
  lines.push(
    `${dateLabel} · 2 offers · ${result.rows.length} facts checked · ranking computed in code`,
  );
  lines.push('');
  lines.push('## The ranking');
  lines.push('');
  lines.push(
    `${verdictLine(result, a, b)} — ${result.scoreA} point${result.scoreA === 1 ? '' : 's'} to ${result.scoreB}.`,
  );
  lines.push('');
  result.reasons.forEach((reason, i) => {
    lines.push(`${i + 1}. ${reason}`);
  });
  lines.push('');
  lines.push('## The facts, side by side');
  lines.push('');
  for (const row of result.rows) {
    lines.push(`### ${row.field}`);
    lines.push('');
    lines.push(`- ${nameA}: ${row.a}`);
    const evA = rowEvidence(a.facts, row.field);
    if (evA) lines.push(`  > "${evA}"`);
    lines.push(`- ${nameB}: ${row.b}`);
    const evB = rowEvidence(b.facts, row.field);
    if (evB) lines.push(`  > "${evB}"`);
    lines.push('');
  }
  const flagsSection = (offer: ComparedOffer, name: string) => {
    lines.push(`## What to check — ${name}`);
    lines.push('');
    if (offer.flags.length === 0) {
      lines.push('No flags — nothing in this letter tripped the rubric.');
    } else {
      for (const flag of offer.flags) {
        lines.push(`- ${flag.rule} (${flag.severity})`);
        if (flag.quote) lines.push(`  > "${flag.quote}"`);
        lines.push(`  Ask HR: ${flag.question}`);
      }
    }
    lines.push('');
  };
  flagsSection(a, nameA);
  flagsSection(b, nameB);
  lines.push('## Method');
  lines.push('');
  lines.push(
    'The ranking is computed in code from five rules — a fee loses to no fee; stated pay beats Not stated, and paid beats unpaid; fewer high-risk flags wins; a promised certificate beats Not stated for internships; a bond or non-compete counts against that side. No model decided the ranking. OfferLens explains letters; it is not legal advice.',
  );
  return lines.join('\n');
}

/** One line per flag, for the on-screen verdict sections. */
export function flagSummary(flags: RiskFlag[]): string {
  const high = flags.filter((f) => f.severity === 'high').length;
  const medium = flags.filter((f) => f.severity === 'medium').length;
  if (flags.length === 0) return 'No flags — nothing in this letter tripped the rubric.';
  const parts: string[] = [];
  if (high > 0) parts.push(`${high} to check first`);
  if (medium > 0) parts.push(`${medium} worth asking`);
  const low = flags.length - high - medium;
  if (low > 0) parts.push(`${low} for your records`);
  return parts.join(' · ');
}

/** The display value of one fact, or "Not stated". */
export function factDisplay(facts: ExtractedFacts, name: FieldName): string {
  const value = readableValue(facts, name);
  if (value === null || value === undefined) return 'Not stated';
  return formatValue(name, value);
}
