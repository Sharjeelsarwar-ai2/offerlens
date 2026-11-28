/**
 * Comparison-report tests — pure, no network, no database.
 * Run: ./node_modules/.bin/esbuild test/report.test.ts --bundle --platform=node --format=esm --outfile=/tmp/report.test.mjs && node /tmp/report.test.mjs
 * Covers the 28 Nov 2026 Comparison Report: the Markdown builder
 * (the single source for Download + Copy), the title, the evidence
 * quotes and the "only verified facts" rule.
 */
import { compareOffers } from '../src/agents/compare';
import { emptyFacts, type ExtractedFacts } from '../src/ai/extract';
import { applyRubric } from '../src/core/rubric';
import {
  buildComparisonMarkdown,
  companyName,
  comparisonReportTitle,
  factDisplay,
  flagSummary,
  rowEvidence,
} from '../src/ui/comparisonReport';
import { pluralNoun } from '../src/ui/fieldValue';

let passed = 0;
let failed = 0;
function test(name: string, fn: () => void): void {
  try {
    fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (e) {
    failed += 1;
    console.log(`FAIL  ${name}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
function eq<T>(actual: T, expected: T, label = ''): void {
  if (actual !== expected) throw new Error(`${label} expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}
function ok(cond: boolean, label = ''): void {
  if (!cond) throw new Error(`expected truthy: ${label}`);
}
function has(haystack: string, needle: string, label = ''): void {
  if (!haystack.includes(needle)) throw new Error(`${label} expected text to include ${JSON.stringify(needle)}`);
}
function lacks(haystack: string, needle: string, label = ''): void {
  if (haystack.includes(needle)) throw new Error(`${label} expected text NOT to include ${JSON.stringify(needle)}`);
}

function field(value: unknown, evidence: string | null, status: 'verified' | 'unverified' = 'verified') {
  return { value, evidence, status, candidates: [] };
}

function brightPathFacts(): ExtractedFacts {
  const f = emptyFacts();
  f.company = field('BrightPath Technologies', 'BrightPath Technologies', 'verified');
  f.role = field('Junior AI Engineer', 'the position of Junior AI Engineer', 'verified');
  f.type = field('job', 'full-time', 'verified');
  f.pay_amount = field(120000, 'Your starting salary will be Rs 120,000 per month', 'verified');
  f.pay_period = field('month', 'Rs 120,000 per month', 'verified');
  f.is_unpaid = field(false, null, 'verified');
  f.start_date = field('5 January 2027', 'Your start date is 5 January 2027', 'verified');
  f.duration = field('6 months probation', 'The first six months will be a probation period', 'verified');
  f.hours_per_week = field(40, '40 hours per week', 'verified');
  f.location = field('Lahore', 'based in Lahore', 'verified');
  f.certificate_promised = field(null, null, 'unverified');
  f.fee_or_deposit_mentioned = field(null, null, 'unverified');
  f.notice_period = field('one month', 'the notice period is one month on either side', 'verified');
  f.bond_or_buyout = field(null, null, 'unverified');
  f.non_compete_clause = field('6 months, Lahore', 'not to work for a direct competitor in Lahore', 'verified');
  return f;
}

function swiftHireFacts(): ExtractedFacts {
  const f = emptyFacts();
  f.company = field('SwiftHire Digital', 'SwiftHire Digital', 'verified');
  f.role = field('Digital Marketing Intern', 'selected as a Digital Marketing Intern', 'verified');
  f.type = field('internship', 'INTERNSHIP OFFER LETTER', 'verified');
  f.pay_amount = field(null, null, 'unverified');
  f.is_unpaid = field(true, 'This is an unpaid internship', 'verified');
  f.start_date = field('1 December 2026', 'starting 1 December 2026', 'verified');
  f.duration = field('three months', 'for a period of three months', 'verified');
  f.hours_per_week = field(50, '50 hours per week', 'verified');
  f.location = field('Karachi', 'SwiftHire Digital, Karachi', 'verified');
  f.certificate_promised = field('no', 'No certificate will be issued on completion', 'verified');
  f.fee_or_deposit_mentioned = field('Rs 20,000', 'A refundable security deposit of Rs 20,000 must be paid', 'verified');
  f.notice_period = field(null, null, 'unverified');
  f.bond_or_buyout = field('Rs 500,000', 'you agree to pay Rs 500,000 as a training bond buyout', 'verified');
  f.non_compete_clause = field(null, null, 'unverified');
  return f;
}

const brightPath = { label: 'Offer A', facts: brightPathFacts(), flags: applyRubric(brightPathFacts()) };
const swiftHire = { label: 'Offer B', facts: swiftHireFacts(), flags: applyRubric(swiftHireFacts()) };
const compared = compareOffers(brightPath, swiftHire);

test('ranking: BrightPath (paid, no fee) beats SwiftHire (unpaid, deposit, bond)', () => {
  eq(compared.winner, 'A');
  ok(compared.scoreA > compared.scoreB, 'scoreA above scoreB');
  ok(compared.reasons.length >= 3, 'several reasons');
});

test('title names both companies', () => {
  eq(comparisonReportTitle(brightPath, swiftHire), 'BrightPath Technologies vs SwiftHire Digital');
});

test('title falls back to the side label when the company is not stated', () => {
  const noName = { label: 'Offer A', facts: emptyFacts(), flags: [] };
  eq(companyName(noName), 'Offer A');
});

test('markdown carries the verdict, scores and every reason', () => {
  const md = buildComparisonMarkdown(compared, brightPath, swiftHire, '28 Nov 2026');
  has(md, '# Comparison report — BrightPath Technologies vs SwiftHire Digital');
  has(md, '28 Nov 2026 · 2 offers · 8 facts checked · ranking computed in code');
  has(md, 'BrightPath Technologies ranks ahead');
  has(md, `${compared.scoreA} point`);
  for (const reason of compared.reasons) has(md, reason);
});

test('markdown quotes the exact letter sentences behind the facts', () => {
  const md = buildComparisonMarkdown(compared, brightPath, swiftHire, '28 Nov 2026');
  has(md, 'Your starting salary will be Rs 120,000 per month');
  has(md, 'A refundable security deposit of Rs 20,000 must be paid');
  has(md, 'This is an unpaid internship');
});

test('unverified values never appear as facts — only "Not stated"', () => {
  const md = buildComparisonMarkdown(compared, brightPath, swiftHire, '28 Nov 2026');
  // SwiftHire pay is unverified: the Pay row must read Not stated.
  has(md, '- SwiftHire Digital: Not stated');
  // And no unverified evidence leaks in.
  lacks(md, 'null');
  eq(rowEvidence(swiftHireFacts(), 'Pay'), null);
  eq(rowEvidence(brightPathFacts(), 'Pay'), 'Your starting salary will be Rs 120,000 per month');
});

test('markdown lists each side’s flags with the ask-HR question', () => {
  const md = buildComparisonMarkdown(compared, brightPath, swiftHire, '28 Nov 2026');
  has(md, '## What to check — SwiftHire Digital');
  ok(swiftHire.flags.length > 0, 'risky letter has flags');
  has(md, swiftHire.flags[0].rule);
  has(md, `Ask HR: ${swiftHire.flags[0].question}`);
});

test('markdown ends with the honest method note', () => {
  const md = buildComparisonMarkdown(compared, brightPath, swiftHire, '28 Nov 2026');
  has(md, 'No model decided the ranking');
  has(md, 'not legal advice');
});

test('flagSummary reads as one honest line', () => {
  eq(flagSummary([]), 'No flags — nothing in this letter tripped the rubric.');
  ok(flagSummary(swiftHire.flags).includes('check first'), 'high flags named');
});

test('pluralNoun: 1 reads singular, 0 and 2+ read plural (Dashboard summary, 29 Nov 2026)', () => {
  eq(pluralNoun(1, 'unpaid internship', 'unpaid internships'), 'unpaid internship');
  eq(pluralNoun(0, 'unpaid internship', 'unpaid internships'), 'unpaid internships');
  eq(pluralNoun(2, 'high-risk flag', 'high-risk flags'), 'high-risk flags');
  eq(pluralNoun(1, 'high-risk flag', 'high-risk flags'), 'high-risk flag');
  eq(pluralNoun(1, 'medium-risk flag', 'medium-risk flags'), 'medium-risk flag');
  eq(pluralNoun(1, 'salary missing', 'salary missing'), 'salary missing');
  eq(pluralNoun(3, 'certificate missing', 'certificate missing'), 'certificate missing');
});

test('factDisplay formats pay and falls back to Not stated', () => {
  eq(factDisplay(brightPathFacts(), 'pay_amount'), 'Rs 120,000');
  eq(factDisplay(swiftHireFacts(), 'pay_amount'), 'Not stated');
  eq(factDisplay(swiftHireFacts(), 'is_unpaid'), 'Yes');
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
