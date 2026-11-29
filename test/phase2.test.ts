/**
 * Phase 2 pure-function tests — no network, no model, no database.
 * Run: ./node_modules/.bin/esbuild test/phase2.test.ts --bundle --platform=node --format=esm --outfile=/tmp/phase2.test.mjs && node /tmp/phase2.test.mjs
 * Covers the guide's test requirements: one test per rubric rule,
 * the router's controlled routing, chunk-merge conflicts, and the
 * evidence checks that encode the 6 gate fixes.
 */
import { decideRoute } from '../src/ai/router';
import { applyRubric, durationInWeeks } from '../src/core/rubric';
import { buildQuestions } from '../src/core/questions';
import { chunkLetter, emptyFacts, mergeChunks, parseExtractionJson, extractFacts, countUsableFields, isEmptyExtraction, EmptyExtractionError, FIELD_NAMES, type ExtractedFacts, type FieldName } from '../src/ai/extract';
import { checkField } from '../src/ai/evidence';
import { buildVerificationPrompt } from '../src/agents/verify';
import { computeAnalytics, toSavedFacts, type SavedAnalysis } from '../src/db/analyses';
import { compareOffers } from '../src/agents/compare';
import { lookupFact } from '../src/agents/qa';
import { AgentTrail, pipelineStepPlan, comparisonStep, qaAgentStep, qaLookupStep, deepDiveStep, idlePlanEvents, derivePipelineStages, pipelineOverallStatus } from '../src/ai/activity';
import { buildExtractionReady } from '../src/ai/pipeline';
import { progressHint } from '../src/ui/progressHint';
import { extractTextFromFile, getFileKind, MAX_FILE_BYTES } from '../src/ai/upload';
import { isAppCheckTokenError } from '../src/ai/engine';
import type { RiskFlag } from '../src/core/rubric';

let passed = 0;
let failed = 0;
const pending: Promise<void>[] = [];
function test(name: string, fn: () => void | Promise<void>): void {
  try {
    const result = fn();
    if (result && typeof (result as Promise<void>).then === 'function') {
      pending.push(
        (result as Promise<void>).then(
          () => {
            passed += 1;
            console.log(`  ok  ${name}`);
          },
          (e: unknown) => {
            failed += 1;
            console.log(`FAIL  ${name}: ${e instanceof Error ? e.message : String(e)}`);
          },
        ),
      );
    } else {
      passed += 1;
      console.log(`  ok  ${name}`);
    }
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

function field(value: unknown, evidence: string | null, status: 'verified' | 'unverified' | 'corrected' | 'needs_review' = 'verified') {
  return {
    value,
    evidence,
    status,
    candidates: value !== null && evidence ? [{ value, evidence, chunk: 1 }] : [],
  };
}

function factsWith(patch: Partial<Record<FieldName, ReturnType<typeof field>>>): ExtractedFacts {
  const facts = emptyFacts();
  for (const [name, f] of Object.entries(patch)) {
    facts[name as FieldName] = f;
  }
  return facts;
}

const CLEAN_LETTER = `BrightPath Technologies
Offer of Employment — Junior AI Engineer
We are pleased to offer you the position of Junior AI Engineer (full-time) at BrightPath Technologies, based in Lahore (hybrid — three days in office, two remote).
Your starting salary will be Rs 120,000 per month, paid on the last working day of each month. Your normal working hours are 40 hours per week, Monday to Friday, 9:00am to 6:00pm.
Your start date is 5 January 2027. The first six months will be a probation period, during which either party may end the employment with two weeks' written notice. After probation, the notice period is one month on either side.
You will be entitled to 14 days of paid annual leave per year. Any intellectual property you create in the course of your employment will belong to BrightPath Technologies. For six months after leaving, you agree not to work for a direct competitor in Lahore.`;

const RISKY_LETTER = `SwiftHire Digital
INTERNSHIP OFFER LETTER
Congratulations! You have been selected as a Digital Marketing Intern at SwiftHire Digital for a period of three months, starting 1 December 2026.
This is an unpaid internship. You will be expected to work 50 hours per week, Monday to Saturday, including occasional Sundays during campaigns.
A refundable security deposit of Rs 20,000 must be paid before your first day. The deposit will be returned only if you complete the full three months.
No certificate will be issued on completion. The company may terminate this internship at any time, without notice and without giving a reason.
If you leave before the three months end, you agree to pay Rs 500,000 as a training bond buyout. All work, ideas and content you produce during the internship will belong solely to SwiftHire Digital.
By signing, you confirm you accept all terms above.
SwiftHire Digital, Karachi`;

console.log('Router — controlled hybrid routing');
test('Nano available → only_on_device, letter stays on device', () => {
  const d = decideRoute({ availability: 'available', letterLength: 1000, online: true, cloudConsented: false });
  eq(d.mode, 'only_on_device');
});
test('Nano unavailable, no consent → ask, nothing sent', () => {
  const d = decideRoute({ availability: 'unavailable', letterLength: 1000, online: true, cloudConsented: false });
  eq(d.mode, 'ask');
});
test('Nano unavailable, consented → only_in_cloud', () => {
  const d = decideRoute({ availability: 'unavailable', letterLength: 1000, online: true, cloudConsented: true });
  eq(d.mode, 'only_in_cloud');
});
test('Offline + no Nano → none, honest stop', () => {
  const d = decideRoute({ availability: 'unavailable', letterLength: 1000, online: false, cloudConsented: false });
  eq(d.mode, 'none');
});
test('Offline + Nano available → only_on_device still works', () => {
  const d = decideRoute({ availability: 'available', letterLength: 1000, online: false, cloudConsented: false });
  eq(d.mode, 'only_on_device');
});
test('Long letter is chunked, still on-device', () => {
  const d = decideRoute({ availability: 'available', letterLength: 20000, online: true, cloudConsented: false });
  eq(d.mode, 'only_on_device');
  ok(d.reason.includes('split into chunks'), 'chunk reason shown');
});
test('cloudRequested + Nano available → ask, consent first, never silent local', () => {
  const d = decideRoute({ availability: 'available', letterLength: 1000, online: true, cloudConsented: false, cloudRequested: true });
  eq(d.mode, 'ask');
  ok(d.reason.includes('chose the cloud'), 'choice reason shown');
});
test('cloudRequested + Nano downloading → ask too (cloud instead of waiting)', () => {
  const d = decideRoute({ availability: 'downloading', letterLength: 1000, online: true, cloudConsented: false, cloudRequested: true });
  eq(d.mode, 'ask');
});
test('cloudRequested + offline → none, honest stop, never silent local', () => {
  const d = decideRoute({ availability: 'available', letterLength: 1000, online: false, cloudConsented: false, cloudRequested: true });
  eq(d.mode, 'none');
});
test('no cloudRequested + Nano available → only_on_device (default stays local)', () => {
  const d = decideRoute({ availability: 'available', letterLength: 1000, online: true, cloudConsented: false });
  eq(d.mode, 'only_on_device');
});

console.log('Rubric — one test per rule (guide Step 4)');
const cleanFacts = factsWith({
  role: field('Junior AI Engineer', 'We are pleased to offer you the position of Junior AI Engineer (full-time) at BrightPath Technologies, based in Lahore (hybrid — three days in office, two remote).'),
  company: field('BrightPath Technologies', 'BrightPath Technologies'),
  type: field('job', 'We are pleased to offer you the position of Junior AI Engineer (full-time) at BrightPath Technologies, based in Lahore (hybrid — three days in office, two remote).'),
  pay_amount: field(120000, 'Your starting salary will be Rs 120,000 per month, paid on the last working day of each month.'),
  pay_period: field('per month', 'Your starting salary will be Rs 120,000 per month, paid on the last working day of each month.'),
  is_unpaid: field(false, 'Your starting salary will be Rs 120,000 per month, paid on the last working day of each month.'),
  start_date: field('5 January 2027', 'Your start date is 5 January 2027.'),
  duration: field('probation 6 months (ongoing role)', 'The first six months will be a probation period, during which either party may end the employment with two weeks\' written notice.'),
  hours_per_week: field(40, 'Your normal working hours are 40 hours per week, Monday to Friday, 9:00am to 6:00pm.'),
  location: field('Lahore, hybrid', 'We are pleased to offer you the position of Junior AI Engineer (full-time) at BrightPath Technologies, based in Lahore (hybrid — three days in office, two remote).'),
  notice_period: field('2 weeks during probation; 1 month after probation', 'After probation, the notice period is one month on either side.'),
  termination_clause: field('yes — notice terms stated', 'during which either party may end the employment with two weeks\' written notice.'),
  ip_ownership_clause: field('yes — IP belongs to employer', 'Any intellectual property you create in the course of your employment will belong to BrightPath Technologies.'),
  non_compete_clause: field('yes — 6 months, direct competitor in Lahore', 'For six months after leaving, you agree not to work for a direct competitor in Lahore.'),
});
test('clean letter triggers 0 flags', () => {
  eq(applyRubric(cleanFacts).length, 0);
});

const riskyFacts = factsWith({
  role: field('Digital Marketing Intern', 'You have been selected as a Digital Marketing Intern at SwiftHire Digital for a period of three months, starting 1 December 2026.'),
  company: field('SwiftHire Digital', 'SwiftHire Digital'),
  type: field('internship', 'INTERNSHIP OFFER LETTER'),
  is_unpaid: field(true, 'This is an unpaid internship.'),
  start_date: field('1 December 2026', 'for a period of three months, starting 1 December 2026.'),
  duration: field('3 months (from 1 Dec 2026)', 'for a period of three months, starting 1 December 2026.'),
  hours_per_week: field(50, 'You will be expected to work 50 hours per week, Monday to Saturday, including occasional Sundays during campaigns.'),
  location: field('Karachi', 'SwiftHire Digital, Karachi'),
  certificate_promised: field('no — no certificate will be issued', 'No certificate will be issued on completion.'),
  fee_or_deposit_mentioned: field('yes — Rs 20,000 refundable security deposit', 'A refundable security deposit of Rs 20,000 must be paid before your first day.'),
  termination_clause: field('yes — company may terminate at any time, without notice or reason', 'The company may terminate this internship at any time, without notice and without giving a reason.'),
  bond_or_buyout: field('yes — Rs 500,000 if leaving early', 'If you leave before the three months end, you agree to pay Rs 500,000 as a training bond buyout.'),
  ip_ownership_clause: field('yes — all work belongs solely to company', 'All work, ideas and content you produce during the internship will belong solely to SwiftHire Digital.'),
});
test('risky letter triggers 7 flags with correct quotes', () => {
  const flags = applyRubric(riskyFacts);
  eq(flags.length, 7, 'flag count');
  eq(flags.filter((f) => f.severity === 'high').length, 4, 'high flags');
  eq(flags.filter((f) => f.severity === 'medium').length, 3, 'medium flags');
  eq(flags.filter((f) => f.severity === 'low').length, 0, 'low flags');
});
test('pay null + internship → High "Pay not stated"', () => {
  const flags = applyRubric(factsWith({ type: field('internship', 'INTERNSHIP OFFER LETTER') }));
  ok(flags.some((f) => f.rule === 'Pay not stated' && f.severity === 'high'), 'pay rule');
});
test('unpaid + duration over 4 weeks → Medium', () => {
  const flags = applyRubric(factsWith({
    type: field('internship', 'INTERNSHIP OFFER LETTER'),
    is_unpaid: field(true, 'This is an unpaid internship.'),
    duration: field('3 months (from 1 Dec 2026)', 'for a period of three months, starting 1 December 2026.'),
    pay_amount: field(0, 'This is an unpaid internship.'),
  }));
  ok(flags.some((f) => f.rule === 'Unpaid for more than 4 weeks'), 'unpaid rule');
});
test('unpaid + short duration → no unpaid flag', () => {
  const flags = applyRubric(factsWith({
    type: field('internship', 'INTERNSHIP OFFER LETTER'),
    is_unpaid: field(true, 'This is an unpaid internship.'),
    duration: field('2 weeks', 'for a period of two weeks.'),
  }));
  ok(!flags.some((f) => f.rule === 'Unpaid for more than 4 weeks'), 'short unpaid not flagged');
});
test('fee mentioned → High with quote', () => {
  const flags = applyRubric(factsWith({
    type: field('internship', 'INTERNSHIP OFFER LETTER'),
    fee_or_deposit_mentioned: field('yes — Rs 20,000 deposit', 'A refundable security deposit of Rs 20,000 must be paid before your first day.'),
  }));
  const f = flags.find((x) => x.rule === 'Fee or deposit required');
  ok(!!f && f.severity === 'high' && !!f.quote, 'fee rule');
});
test('certificate null for internship → Medium, Not stated', () => {
  const flags = applyRubric(factsWith({ type: field('internship', 'INTERNSHIP OFFER LETTER') }));
  ok(flags.some((f) => f.rule === 'Certificate not stated' && f.quote === null), 'cert rule');
});
test('termination stated but notice null → Medium', () => {
  const flags = applyRubric(factsWith({
    type: field('job', 'Offer of Employment'),
    termination_clause: field('yes', 'The company may terminate this internship at any time, without notice and without giving a reason.'),
  }));
  ok(flags.some((f) => f.rule === 'Termination stated, notice not stated'), 'termination rule');
});
test('bond / buyout → High', () => {
  const flags = applyRubric(factsWith({
    type: field('internship', 'INTERNSHIP OFFER LETTER'),
    bond_or_buyout: field('yes — Rs 500,000', 'If you leave before the three months end, you agree to pay Rs 500,000 as a training bond buyout.'),
  }));
  ok(flags.some((f) => f.rule === 'Bond or buyout clause' && f.severity === 'high'), 'bond rule');
});
test('standard IP clause is NOT flagged; "belong solely" IS flagged', () => {
  const std = applyRubric(cleanFacts);
  ok(!std.some((f) => f.rule.includes('belong to the company')), 'standard IP not flagged');
  const broad = applyRubric(riskyFacts);
  ok(broad.some((f) => f.rule === 'All work and ideas belong to the company'), 'broad IP flagged');
});
test('6-month local non-compete NOT flagged; 12-month Pakistan-wide IS flagged', () => {
  const std = applyRubric(cleanFacts);
  ok(!std.some((f) => f.rule === 'Broad non-compete clause'), 'narrow non-compete not flagged');
  const longFacts = factsWith({
    type: field('job', 'Offer of Employment'),
    pay_amount: field(150000, 'Your gross salary will be Rs 150,000 per month.'),
    non_compete_clause: field('yes — 12 months, competing software company in Pakistan', 'for twelve months after leaving, you will not join a competing software company operating in Pakistan.'),
    start_date: field('12 January 2027', 'Your employment will begin on 12 January 2027.'),
    hours_per_week: field(45, 'You will work 45 hours per week.'),
    duration: field('probation 3 months (ongoing role)', 'The first three months are a probation period.'),
  });
  ok(applyRubric(longFacts).some((f) => f.rule === 'Broad non-compete clause'), 'broad non-compete flagged');
});
test('missing start date / hours / duration → one Low flag each', () => {
  const flags = applyRubric(factsWith({ type: field('job', 'Offer of Employment'), pay_amount: field(100000, 'Salary Rs 100,000 per month.') }));
  eq(flags.filter((f) => f.severity === 'low').length, 3, 'three low flags');
});
test('unverified fields are scored as Not stated', () => {
  const flags = applyRubric(factsWith({
    type: field('internship', 'INTERNSHIP OFFER LETTER'),
    pay_amount: field(120000, 'Salary Rs 120,000 per month.', 'unverified'),
  }));
  ok(flags.some((f) => f.rule === 'Pay not stated'), 'unverified pay counts as missing');
});
test('durationInWeeks parses words and numbers', () => {
  eq(durationInWeeks('3 months (from 1 Dec 2026)'), 12.99);
  eq(durationInWeeks('two weeks'), 2);
  eq(durationInWeeks('1 year'), 52);
  eq(durationInWeeks('probation 6 months (ongoing role)'), 25.98);
  eq(durationInWeeks('15 December 2026'), null);
});
test('buildQuestions dedupes and keeps one per flag', () => {
  const flags = applyRubric(riskyFacts);
  const qs = buildQuestions(flags);
  eq(qs.length, new Set(qs).size, 'no duplicates');
  ok(qs.length >= 4, 'at least 4 questions');
});

console.log('Evidence checks — the 6 gate fixes, in code');
test('gate fix 1: role from a greeting is rejected', () => {
  const letter = 'Dear Intern, Congratulations!\nWe are pleased to offer you the position of Remote Internship in Artificial Intelligence.';
  const r = checkField('role', field('Intern', 'Dear Intern, Congratulations!'), letter);
  eq(r.field.value, null, 'greeting role dropped');
});
test('gate fix 1b: role from the title sentence passes', () => {
  const letter = 'Dear Intern, Congratulations!\nWe are pleased to offer you the position of Remote Internship in Artificial Intelligence.';
  const r = checkField('role', field('Remote Internship in Artificial Intelligence', 'We are pleased to offer you the position of Remote Internship in Artificial Intelligence.'), letter);
  eq(r.field.value, 'Remote Internship in Artificial Intelligence');
});
test('gate fix 2: "Full-time" normalises to job + corrected', () => {
  const r = checkField('type', field('Full-time', 'We are pleased to offer you the position of Junior AI Engineer (full-time) at BrightPath Technologies.'), CLEAN_LETTER);
  eq(r.field.value, 'job');
  ok(r.corrected, 'marked corrected');
});
test('gate fix 3: is_unpaid=true with no "unpaid" in evidence is rejected', () => {
  const letter = 'This internship has been designed to provide you with valuable learning opportunities.';
  const r = checkField('is_unpaid', field(true, 'This internship has been designed to provide you with valuable learning opportunities.'), letter);
  eq(r.field.value, null, 'invented unpaid dropped');
});
test('gate fix 4: duration as a lone end date is rejected', () => {
  const letter = 'Start Date: November 15, 2026\nEnd Date: December 15, 2026';
  const r = checkField('duration', field('15 December 2026', 'End Date: December 15, 2026'), letter);
  eq(r.field.value, null, 'end-date-only duration dropped');
});
test('gate fix 5: notice period must name a length', () => {
  const letter = 'The company may terminate this internship at any time, without notice and without giving a reason.';
  const r = checkField('notice_period', field('without notice', 'The company may terminate this internship at any time, without notice and without giving a reason.'), letter);
  eq(r.field.value, null, '"without notice" is not a notice period');
});
test('gate fix 6a: annual leave as certificate_promised is rejected', () => {
  const r = checkField('certificate_promised', field('yes — 14 days leave', 'You will be entitled to 14 days of paid annual leave per year.'), CLEAN_LETTER);
  eq(r.field.value, null, 'leave is not a certificate');
});
test('gate fix 6b: termination rights as notice_period is rejected', () => {
  const letter = 'The company may terminate this internship at any time, without notice and without giving a reason.';
  const r = checkField('notice_period', field('company may terminate at any time', 'The company may terminate this internship at any time, without notice and without giving a reason.'), letter);
  eq(r.field.value, null, 'termination rights are not a notice period');
});
console.log('Rerun rules 8–11 — the 4 new error classes (28 Nov 2026)');
test('rerun rule 8: security deposit as pay_amount is rejected', () => {
  const letter = 'A refundable security deposit of Rs 20,000 must be paid before your first day. This is an unpaid internship.';
  const r = checkField('pay_amount', field(20000, 'A refundable security deposit of Rs 20,000 must be paid before your first day.'), letter);
  eq(r.field.value, null, 'deposit is not salary');
});
test('rerun rule 9: company-paid relocation as fee_or_deposit is rejected', () => {
  const letter = 'If you are required to relocate to another city for a project, the company will cover reasonable relocation costs on production of receipts, up to Rs 100,000.';
  const r = checkField('fee_or_deposit_mentioned', field('yes — Rs 100,000 relocation', 'If you are required to relocate to another city for a project, the company will cover reasonable relocation costs on production of receipts, up to Rs 100,000.'), letter);
  eq(r.field.value, null, 'relocation coverage is not a fee');
});
test('rerun rule 9b: a real deposit sentence still passes as fee_or_deposit', () => {
  const letter = 'A refundable security deposit of Rs 20,000 must be paid before your first day.';
  const r = checkField('fee_or_deposit_mentioned', field('yes — Rs 20,000 refundable security deposit', 'A refundable security deposit of Rs 20,000 must be paid before your first day.'), letter);
  eq(r.field.value, 'yes — Rs 20,000 refundable security deposit');
});
test('rerun rule 11: probation length alone as duration is rejected', () => {
  const letter = 'The first three months are a probation period, during which either side may terminate with one week\'s written notice.';
  const r = checkField('duration', field('three months', 'The first three months are a probation period, during which either side may terminate with one week\'s written notice.'), letter);
  eq(r.field.value, null, 'probation length is not the duration');
});
test('rerun rule 11b: "probation 3 months (ongoing role)" passes', () => {
  const letter = 'The first three months are a probation period, during which either side may terminate with one week\'s written notice.';
  const r = checkField('duration', field('probation 3 months (ongoing role)', 'The first three months are a probation period, during which either side may terminate with one week\'s written notice.'), letter);
  eq(r.field.value, 'probation 3 months (ongoing role)');
});
test('evidence not in the letter is rejected', () => {
  const r = checkField('pay_amount', field(999999, 'Your salary will be Rs 999,999 per month.'), CLEAN_LETTER);
  eq(r.field.value, null, 'invented pay dropped');
});
test('pay figure with different formatting still matches', () => {
  const r = checkField('pay_amount', field(120000, 'Your starting salary will be Rs 120,000 per month, paid on the last working day of each month.'), CLEAN_LETTER);
  eq(r.field.value, 120000);
});

console.log('Prompt v3 — Rules 12–16 (28 Nov 2026, from the 43/52 rerun) + Prompt v4 Rule 17 (29 Nov 2026, from the cloud check on Letter 2)');
const PROGREE_LETTER = `Progree — Your Career Our Mission

INTERNSHIP OFFER LETTER

3 November 2026

Dear Intern, Congratulations!
We are pleased to offer you the position of Remote Internship in Artificial Intelligence.

This letter confirms your selection for our Remote one Month Internship Program, which will be conducted from 5 November to 5 December 2026.

This internship has been designed to provide you with valuable learning opportunities and practical industry experience. Throughout the program, you will receive guidance, training, and mentorship to help you enhance your technical skills and gain a deeper understanding of development through hands-on projects and assignments.

As an intern, you are expected to:
- Complete all assigned tasks and projects responsibly.
- Follow the instructions and guidelines provided by the Progree Team.
- Maintain professionalism and commitment throughout the internship period.
- Participate actively in learning activities and training sessions.

We are excited to have you join our team and look forward to supporting your professional growth. We believe this internship will help you build the skills, knowledge, and experience needed for future career opportunities.

We wish you a rewarding, enjoyable, and successful internship experience with Progree.

Sincerely,
Umar Mushtaq, Founder & CEO
Islamabad, Pakistan`;

const DEVIXO_LETTER = `DEVIXO — INTERNSHIP OFFER LETTER

Issue Date: November 12, 2026
Dear Intern,

Congratulations!

We are pleased to offer you an opportunity to join Devixo Solutions as an AI/ML Intern. We are confident that your skills, knowledge and enthusiasm will be a valuable addition to our team.

This internship is designed to provide you with hands-on experience, industry exposure and practical learning in the field of Artificial Intelligence and Machine Learning.

During your internship, you will be working on real-world AI and machine learning projects, collaborating with our experienced team and contributing to solutions that create real impact. You will receive continuous guidance, mentorship and feedback to help you enhance your skills and grow professionally.

Roles and Responsibilities:
- Design, develop and evaluate machine learning models and AI-driven solutions.
- Collect, clean and preprocess data to prepare it for model training.
- Write clean, efficient and well-tested code following best practices.
- Document work, share insights and maintain confidentiality of proprietary information.

Upon successful completion of the internship, you will receive a formal Certificate of Completion along with a Letter of Recommendation, subject to satisfactory performance and adherence to program guidelines.

We believe this internship will be an excellent opportunity for you to learn, grow and build a strong foundation for your future career.

Welcome aboard! We look forward to an inspiring journey together.

Start Date: November 15, 2026
End Date: December 15, 2026

Warm regards, Devixo Solutions
Empowering Innovation. Delivering Solutions.
Pakistan`;

const NORTHBRIDGE_LETTER = `NorthBridge Systems (Pvt) Ltd — Offer of Employment

25 November 2026
Dear Hassan Raza,

We are pleased to offer you the position of Associate Software Engineer (full-time) at NorthBridge Systems, located in Islamabad. Your gross salary will be Rs 150,000 per month, reviewed annually each July, plus a yearly performance bonus of up to one month's salary at the company's discretion.

Your employment will begin on 12 January 2027. You will work 45 hours per week, Monday to Friday, with core hours 10:00am to 4:00pm and flexible start and finish times around them. The first three months are a probation period, during which either side may terminate with one week's written notice.

After probation, the notice period is two months on either side. The company may terminate your employment immediately for gross misconduct, as defined in the employee handbook. You will receive 18 days of paid annual leave, 10 days of sick leave, and public holidays as notified each year.

All inventions, code, designs and documentation you create during your employment, using company equipment or relating to company business, are the exclusive property of NorthBridge Systems. You also agree that for twelve months after leaving, you will not join a competing software company operating in Pakistan, nor solicit any NorthBridge client or employee.

If you are required to relocate to another city for a project, the company will cover reasonable relocation costs on production of receipts, up to Rs 100,000. This offer is conditional on satisfactory reference checks and remains open for acceptance until 10 December 2026.

Please sign and return one copy of this letter by the closing date.

Amna Tariq, HR Manager, NorthBridge Systems`;

test('v3 rule 12: start date without the year is dropped when the evidence states it', () => {
  const r = checkField('start_date', field('5 November', 'This letter confirms your selection for our Remote one Month Internship Program, which will be conducted from 5 November to 5 December 2026.'), PROGREE_LETTER);
  eq(r.field.value, null, 'year omitted from the date');
});
test('v3 rule 12b: start date WITH the year passes', () => {
  const r = checkField('start_date', field('5 November 2026', 'This letter confirms your selection for our Remote one Month Internship Program, which will be conducted from 5 November to 5 December 2026.'), PROGREE_LETTER);
  eq(r.field.value, '5 November 2026');
});
test('v3 rule 12c: "5 January" dropped, "5 January 2027" passes', () => {
  const ev = 'Your start date is 5 January 2027.';
  eq(checkField('start_date', field('5 January', ev), CLEAN_LETTER).field.value, null);
  eq(checkField('start_date', field('5 January 2027', ev), CLEAN_LETTER).field.value, '5 January 2027');
});
test('v3 rule 13a: "probation 1 month (ongoing role)" on a fixed internship is dropped', () => {
  const r = checkField('duration', field('probation 1 month (ongoing role)', 'This letter confirms your selection for our Remote one Month Internship Program, which will be conducted from 5 November to 5 December 2026.'), PROGREE_LETTER);
  eq(r.field.value, null, 'fixed internship is not a probation');
});
test('v3 rule 13b: "3 months (ongoing role)" on a fixed internship is dropped', () => {
  const r = checkField('duration', field('3 months (ongoing role)', 'for a period of three months, starting 1 December 2026.'), RISKY_LETTER);
  eq(r.field.value, null, 'fixed internship is not an ongoing role');
});
test('v3 rule 15a: explicit "no certificate" passes', () => {
  const r = checkField('certificate_promised', field('no — no certificate will be issued', 'No certificate will be issued on completion.'), RISKY_LETTER);
  eq(r.field.value, 'no — no certificate will be issued');
});
test('v3 rule 15b: "no" invented where the letter says nothing about certificates is dropped', () => {
  const r = checkField('certificate_promised', field('no', 'We are excited to have you join our team and look forward to supporting your professional growth.'), PROGREE_LETTER);
  eq(r.field.value, null, 'silence is not "no"');
});
test('v3 rule 3 strengthened: is_unpaid=false with no pay word anywhere in the letter is dropped', () => {
  const r = checkField('is_unpaid', field(false, 'This internship has been designed to provide you with valuable learning opportunities and practical industry experience.'), PROGREE_LETTER);
  eq(r.field.value, null, 'letter silent about pay');
});
test('v3 rule 3b: is_unpaid=false on the Devixo letter is dropped', () => {
  const r = checkField('is_unpaid', field(false, 'This internship is designed to provide you with hands-on experience, industry exposure and practical learning in the field of Artificial Intelligence and Machine Learning.'), DEVIXO_LETTER);
  eq(r.field.value, null, 'letter silent about pay');
});
test('v3 rule 3c: is_unpaid=true still passes when the letter says unpaid', () => {
  const r = checkField('is_unpaid', field(true, 'This is an unpaid internship.'), RISKY_LETTER);
  eq(r.field.value, true);
});
test('v3 rule 3d: paid leave as evidence for is_unpaid=false is dropped', () => {
  const r = checkField('is_unpaid', field(false, 'You will be entitled to 14 days of paid annual leave per year.'), CLEAN_LETTER);
  eq(r.field.value, null, 'leave is not pay');
});
test('v3 rule 10 strengthened: notice_period "None" is dropped', () => {
  const r = checkField('notice_period', field('None', 'The company may terminate this internship at any time, without notice and without giving a reason.'), RISKY_LETTER);
  eq(r.field.value, null, '"None" is not a notice period');
});
test('v3 rule 10b: notice_period "N/A" is dropped', () => {
  const r = checkField('notice_period', field('N/A', 'The company may terminate this internship at any time, without notice and without giving a reason.'), RISKY_LETTER);
  eq(r.field.value, null, '"N/A" is not a notice period');
});
test('v3 rule 16: annual leave inside the IP field is dropped', () => {
  const r = checkField('ip_ownership_clause', field('Employer owns work-related intellectual property. 14 days of paid annual leave per year.', 'Any intellectual property you create in the course of your employment will belong to BrightPath Technologies.'), CLEAN_LETTER);
  eq(r.field.value, null, 'leave is not IP');
});
test('v3 rule 16b: non-compete inside the IP field is dropped', () => {
  const r = checkField('ip_ownership_clause', field('Company owns inventions, code, designs and documentation. For twelve months after leaving, you will not join a competing software company.', 'All inventions, code, designs and documentation you create during your employment, using company equipment or relating to company business, are the exclusive property of NorthBridge Systems.'), NORTHBRIDGE_LETTER);
  eq(r.field.value, null, 'non-compete is not IP');
});
test('v3 rule 16c: a clean IP value still passes', () => {
  const r = checkField('ip_ownership_clause', field('Company owns inventions, code, designs and documentation', 'All inventions, code, designs and documentation you create during your employment, using company equipment or relating to company business, are the exclusive property of NorthBridge Systems.'), NORTHBRIDGE_LETTER);
  eq(r.field.value, 'Company owns inventions, code, designs and documentation');
});

console.log('Prompt v4 — Rule 17 (29 Nov 2026, from the cloud check on Letter 2)');
test('v4 rule 17a: duration derived from start + end dates passes the code check', () => {
  const r = checkField('duration', field('1 month (15 November – 15 December 2026)', 'Start Date: November 15, 2026'), DEVIXO_LETTER);
  eq(r.field.value, '1 month (15 November – 15 December 2026)', 'derived duration survives verification pass 1');
});
test('v4 rule 17b: derived duration with an invented end date is dropped', () => {
  const r = checkField('duration', field('1 month (15 November – 15 December 2026)', 'End Date: December 15, 2027'), DEVIXO_LETTER);
  eq(r.field.value, null, 'evidence quote is not in the letter');
});
test('v4 rule 17c: verification prompt accepts a computed duration — and only duration', () => {
  const p = buildVerificationPrompt('duration', '1 month (15 November – 15 December 2026)', 'Start Date: November 15, 2026', DEVIXO_LETTER);
  if (!p.includes('may be COMPUTED from a start date and an end date')) throw new Error('duration note missing from verification prompt');
  if (!p.includes('BOTH dates appear in the letter chunk')) throw new Error('duration note does not require both dates');
  const q = buildVerificationPrompt('start_date', '15 November 2026', 'Start Date: November 15, 2026', DEVIXO_LETTER);
  if (q.includes('COMPUTED')) throw new Error('duration note leaked into another field');
});

console.log('Chunk merge — no first-wins (guide Step 3)');
function chunkFactsFor(payValue: unknown, payEvidence: string | null, chunk: number): ExtractedFacts {
  const facts = emptyFacts();
  facts.pay_amount = {
    value: payValue,
    evidence: payEvidence,
    status: 'unverified',
    candidates: payValue !== null && payEvidence ? [{ value: payValue, evidence: payEvidence, chunk }] : [],
  };
  return facts;
}
const mergeLetter = 'Your starting salary will be Rs 120,000 per month. Your starting salary will be Rs 130,000 per month.';
test('same pay twice → merged, all evidence kept', () => {
  const merged = mergeChunks([
    chunkFactsFor(120000, 'Your starting salary will be Rs 120,000 per month.', 1),
    chunkFactsFor(120000, 'Your starting salary will be Rs 120,000 per month.', 2),
  ], mergeLetter);
  eq(merged.pay_amount.value, 120000);
  eq(merged.pay_amount.candidates.length, 1, 'identical evidence deduped');
});
test('two different salaries → needs_review, both candidates kept', () => {
  const merged = mergeChunks([
    chunkFactsFor(120000, 'Your starting salary will be Rs 120,000 per month.', 1),
    chunkFactsFor(130000, 'Your starting salary will be Rs 130,000 per month.', 2),
  ], mergeLetter);
  eq(merged.pay_amount.value, null);
  eq(merged.pay_amount.status, 'needs_review');
  eq(merged.pay_amount.candidates.length, 2);
});
test('formatting-only difference is not a conflict', () => {
  const merged = mergeChunks([
    chunkFactsFor(120000, 'Your starting salary will be Rs 120,000 per month.', 1),
    chunkFactsFor('Rs 120,000', 'Your starting salary will be Rs 120,000 per month.', 2),
  ], mergeLetter);
  eq(merged.pay_amount.status, 'unverified');
  eq(merged.pay_amount.value, 120000);
});
test('unevidenced candidate is dropped', () => {
  const merged = mergeChunks([
    chunkFactsFor(120000, 'Your starting salary will be Rs 120,000 per month.', 1),
    chunkFactsFor(999999, 'Your salary will be Rs 999,999 per month.', 2),
  ], mergeLetter);
  eq(merged.pay_amount.value, 120000);
  eq(merged.pay_amount.candidates.length, 1);
});
test('merge repairs paraphrased evidence with the real letter sentence', () => {
  const facts = emptyFacts();
  facts.role = {
    value: 'Junior AI Engineer',
    evidence: 'The candidate will serve as Junior AI Engineer.',
    status: 'unverified',
    candidates: [{ value: 'Junior AI Engineer', evidence: 'The candidate will serve as Junior AI Engineer.', chunk: 1 }],
  };
  const merged = mergeChunks([facts], CLEAN_LETTER);
  eq(merged.role.value, 'Junior AI Engineer');
  ok(merged.role.evidence !== null && CLEAN_LETTER.includes(merged.role.evidence), 'evidence is the real letter sentence');
});
test('merge repairs a value with no evidence at all', () => {
  const merged = mergeChunks([chunkFactsFor(120000, null, 1)], mergeLetter);
  eq(merged.pay_amount.value, 120000);
  eq(merged.pay_amount.evidence, 'Your starting salary will be Rs 120,000 per month.');
});
test('merge keeps an unrepairable value as unverified instead of dropping it', () => {
  const facts = emptyFacts();
  facts.role = {
    value: 'Chief Wizard Officer',
    evidence: 'The candidate will serve as Chief Wizard Officer.',
    status: 'unverified',
    candidates: [{ value: 'Chief Wizard Officer', evidence: 'The candidate will serve as Chief Wizard Officer.', chunk: 1 }],
  };
  const merged = mergeChunks([facts], CLEAN_LETTER);
  eq(merged.role.value, 'Chief Wizard Officer', 'value kept for verification to adjudicate');
  eq(merged.role.status, 'unverified');
});
test('chunkLetter splits long letters on paragraphs', () => {
  const para = 'Sentence one. Sentence two. ';
  const long = Array.from({ length: 400 }, () => para).join('\n\n');
  const chunks = chunkLetter(long);
  ok(chunks.length > 1, 'split into chunks');
  ok(chunks.every((c) => c.length <= 9000), 'every chunk under the limit');
});
test('parseExtractionJson strips fences and coerces types', () => {
  const json = '```json\n{"role": {"value": "Junior AI Engineer", "evidence": "x", "status": "unverified", "candidates": []}, "pay_amount": {"value": "Rs 120,000", "evidence": "y", "status": "unverified", "candidates": []}, "is_unpaid": {"value": false, "evidence": "z", "status": "unverified", "candidates": []}}\n```';
  const facts = parseExtractionJson(json, 1);
  eq(facts.role.value, 'Junior AI Engineer');
  eq(facts.pay_amount.value, 120000, 'pay coerced to number');
  eq(facts.is_unpaid.value, false);
  eq(facts.company.value, null, 'missing field is null');
});

console.log('Save sanitising + analytics (guide Steps 12–13)');
function savedRow(patch: Partial<SavedAnalysis>): SavedAnalysis {
  return {
    id: '1', user_id: 'u1', company: 'X', role_title: 'R', offer_type: 'internship',
    facts: emptyFacts(), flags: [], questions: [], ran_where: 'cloud', created_at: new Date().toISOString(),
    ...patch,
  };
}
test('toSavedFacts nulls unverified values, keeps needs_review candidates', () => {
  const facts = emptyFacts();
  facts.pay_amount = field(120000, 'Salary Rs 120,000 per month.', 'verified');
  facts.role = field('Intern', 'Dear Intern', 'unverified');
  facts.hours_per_week = { value: null, evidence: null, status: 'needs_review', candidates: [{ value: 40, evidence: '40 hours per week', chunk: 1 }, { value: 48, evidence: '48 hours weekly', chunk: 3 }] };
  const saved = toSavedFacts(facts);
  eq(saved.pay_amount.value, 120000);
  eq(saved.role.value, null, 'unverified value nulled');
  eq(saved.hours_per_week.value, null);
  eq(saved.hours_per_week.candidates.length, 2, 'candidates preserved');
});
test('computeAnalytics counts exactly the six guide numbers', () => {
  const risky = savedRow({
    offer_type: 'internship',
    facts: factsWith({
      is_unpaid: field(true, 'This is an unpaid internship.'),
      certificate_promised: field('no', 'No certificate will be issued on completion.'),
    }),
    flags: applyRubric(riskyFacts),
  });
  const clean = savedRow({
    offer_type: 'job',
    facts: factsWith({ pay_amount: field(120000, 'Salary Rs 120,000 per month.') }),
    flags: [],
  });
  const a = computeAnalytics([risky, clean]);
  eq(a.totalOffers, 2);
  eq(a.highRiskFlags, 4);
  eq(a.mediumRiskFlags, 3);
  eq(a.salaryMissing, 1, 'risky row has no pay');
  eq(a.unpaidInternships, 1);
  eq(a.certificateMissing, 1);
});

console.log(`\n${passed} passed, ${failed} failed (part 1)`);

console.log('Comparison — ranking is code, never the model (guide Step 15)');
function comparedOffer(label: string, patch: Partial<Record<FieldName, ReturnType<typeof field>>>, flags: RiskFlag[]) {
  return { label, facts: factsWith(patch), flags };
}
const cleanSide = comparedOffer('Offer A', {
  type: field('job', 'Offer of Employment'),
  pay_amount: field(120000, 'Salary Rs 120,000 per month.'),
  certificate_promised: field('yes — certificate on completion', 'You will receive a certificate on completion.'),
  start_date: field('5 January 2027', 'Your start date is 5 January 2027.'),
  hours_per_week: field(40, '40 hours per week.'),
  duration: field('probation 6 months (ongoing role)', 'The first six months will be a probation period.'),
}, []);
const riskySide = comparedOffer('Offer B', {
  type: field('internship', 'INTERNSHIP OFFER LETTER'),
  is_unpaid: field(true, 'This is an unpaid internship.'),
  fee_or_deposit_mentioned: field('yes — Rs 20,000 deposit', 'A refundable security deposit of Rs 20,000 must be paid.'),
  certificate_promised: field('no — no certificate', 'No certificate will be issued on completion.'),
  start_date: field('1 December 2026', 'starting 1 December 2026.'),
  hours_per_week: field(50, '50 hours per week.'),
  duration: field('3 months', 'for a period of three months.'),
}, applyRubric(riskyFacts));
test('clean vs risky ranks the clean offer first with traceable reasons', () => {
  const r = compareOffers(cleanSide, riskySide);
  eq(r.winner, 'A');
  ok(r.reasons.length >= 3, `at least 3 reasons, got ${r.reasons.length}`);
  ok(r.rows.length === 8, '8 aligned rows');
});
test('swapping the boxes swaps the result', () => {
  const r = compareOffers(riskySide, cleanSide);
  eq(r.winner, 'B');
});
test('two identical letters return No clear winner', () => {
  const r = compareOffers(cleanSide, { ...cleanSide, label: 'Offer B' });
  eq(r.winner, 'tie');
  ok(r.reasons.some((x) => x.includes('No clear winner')), 'tie reason shown');
});

console.log('Q&A Fact lookup — no-model mode (guide p.17)');
test('fact question returns the fact + exact quote', () => {
  const a = lookupFact('How much will I be paid?', cleanFacts, []);
  eq(a.notInLetter, false);
  ok(a.answer.includes('120000') || a.answer.includes('120,000'), 'answer carries the pay figure');
  ok(a.quote !== null && a.quote.includes('120,000'), 'quote is the exact sentence');
});
test('unanswerable question returns the not-in-the-letter reply', () => {
  const a = lookupFact('Does the letter mention a yearly bonus?', cleanFacts, []);
  eq(a.notInLetter, true);
  eq(a.answer, "That's not in the letter — it is one to ask HR.");
});
test('a null field answers "not in the letter", not a guess', () => {
  const a = lookupFact('Do I get a certificate?', cleanFacts, []);
  eq(a.notInLetter, true);
});

console.log('Agent activity — the trail only records steps that really run');
test('pipeline plan: extractor, verifier, risk check — in that order', () => {
  const plan = pipelineStepPlan('only_in_cloud');
  eq(plan.map((s) => s.id).join(','), 'extractor,verifier,risk');
});
test('pipeline plan: the risk check is never labelled as an agent', () => {
  const plan = pipelineStepPlan('only_on_device');
  const risk = plan[2];
  eq(risk.kind, 'check');
  eq(risk.name, 'Risk check');
  ok(plan.filter((s) => s.kind === 'agent').length === 2, 'only extractor + verifier are agents');
});
test('pipeline plan: extractor name follows where it runs', () => {
  eq(pipelineStepPlan('only_on_device')[0].name, 'Extractor · On device');
  eq(pipelineStepPlan('only_in_cloud')[0].name, 'Extractor · Cloud');
});
test('pipeline plan: Compare labels carry the offer side', () => {
  const plan = pipelineStepPlan('only_in_cloud', { label: 'Offer A', key: 'a' });
  ok(plan[0].name.includes('Offer A'), 'extractor carries the label');
  eq(plan[0].id, 'extractor-a');
  eq(plan[2].id, 'risk-a');
});
test('agent steps are agents; lookup and risk are checks', () => {
  eq(comparisonStep().kind, 'agent');
  eq(qaAgentStep().kind, 'agent');
  eq(deepDiveStep().kind, 'agent');
  eq(qaLookupStep().kind, 'check');
  eq(qaLookupStep().name, 'Fact lookup');
});
test('trail: a step reports working then done, in order', () => {
  let clock = 1000;
  const trail = new AgentTrail(() => clock);
  const [extractor, verifier, risk] = pipelineStepPlan('only_in_cloud');
  trail.queue(extractor);
  trail.queue(verifier);
  trail.queue(risk);
  eq(trail.snapshot().map((e) => e.status).join(','), 'queued,queued,queued');
  clock = 1500;
  trail.start('extractor', 'Reading the letter…');
  let snap = trail.snapshot();
  eq(snap[0].status, 'working');
  eq(snap[0].activity, 'Reading the letter…');
  eq(snap[0].startedAt, 1500);
  clock = 2300;
  trail.update('extractor', 'Reading chunk 2 of 3…');
  eq(trail.snapshot()[0].activity, 'Reading chunk 2 of 3…');
  trail.finish('extractor', '17 fields pulled · 1 chunk · 0.8s');
  snap = trail.snapshot();
  eq(snap[0].status, 'done');
  eq(snap[0].finishedAt, 2300);
  eq(snap[0].result, '17 fields pulled · 1 chunk · 0.8s');
  eq(snap[1].status, 'queued');
});
test('trail: failing a step records failed with the message', () => {
  const trail = new AgentTrail(() => 5000);
  const [extractor] = pipelineStepPlan('only_in_cloud');
  trail.queue(extractor);
  trail.start('extractor', 'Reading the letter…');
  trail.fail('extractor', 'Extraction failed on chunk 1: model error');
  const snap = trail.snapshot();
  eq(snap[0].status, 'failed');
  eq(snap[0].result, 'Extraction failed on chunk 1: model error');
  ok(snap[0].finishedAt !== null, 'failed step has a finish time');
});
test('trail: failWorking fails only the working steps', () => {
  const trail = new AgentTrail(() => 7000);
  const [extractor, verifier, risk] = pipelineStepPlan('only_in_cloud');
  trail.queue(extractor);
  trail.queue(verifier);
  trail.queue(risk);
  trail.start('extractor', 'Reading…');
  trail.finish('extractor', '17 fields pulled');
  trail.start('verifier', 'Checking…');
  trail.failWorking('Something went wrong');
  const snap = trail.snapshot();
  eq(snap[0].status, 'done');
  eq(snap[1].status, 'failed');
  eq(snap[2].status, 'queued');
});
test('trail: snapshots are copies — later mutations do not rewrite history', () => {
  const trail = new AgentTrail(() => 9000);
  const [extractor] = pipelineStepPlan('only_in_cloud');
  trail.queue(extractor);
  const before = trail.snapshot();
  trail.start('extractor', 'Reading…');
  eq(before[0].status, 'queued');
  eq(trail.snapshot()[0].status, 'working');
});
test('idle plan: all six agents + the rules check, queued, in order', () => {
  const idle = idlePlanEvents();
  eq(idle.map((e) => e.id).join(','), 'extractor,verifier,risk,comparison,qa,deepdive');
  eq(idle.every((e) => e.status === 'queued'), true);
  eq(idle.every((e) => e.startedAt === null && e.finishedAt === null), true);
  eq(idle.every((e) => e.result === null), true);
});
test('idle plan: only the risk check is a check — the rest are agents', () => {
  const idle = idlePlanEvents();
  const risk = idle.find((e) => e.id === 'risk');
  eq(risk?.kind, 'check');
  eq(risk?.name, 'Risk check');
  eq(idle.filter((e) => e.kind === 'agent').length, 5);
});
test('idle plan: no routing claim before a run — no on-device/cloud label', () => {
  const idle = idlePlanEvents();
  ok(idle.every((e) => !/On device|Cloud/.test(e.name)), 'no run location is named yet');
  eq(idle[0].name, 'Extractor');
});

console.log('File upload — text is read on the device, never sent (PDF/DOCX parsing is browser-checked)');
test('getFileKind recognises .pdf, .docx, .txt — case-insensitive', () => {
  eq(getFileKind('letter.pdf'), 'pdf');
  eq(getFileKind('LETTER.PDF'), 'pdf');
  eq(getFileKind('offer.docx'), 'docx');
  eq(getFileKind('notes.txt'), 'txt');
});
test('getFileKind rejects .doc, images and extension-less names', () => {
  eq(getFileKind('letter.doc'), null);
  eq(getFileKind('scan.png'), null);
  eq(getFileKind('letter'), null);
});
test('txt file: text is returned trimmed, with file name and kind', async () => {
  const file = new File(['  Dear Intern,\n\nYou are offered Rs 50,000 per month.  '], 'offer.txt', { type: 'text/plain' });
  const out = await extractTextFromFile(file);
  eq(out.kind, 'txt');
  eq(out.fileName, 'offer.txt');
  ok(out.text.startsWith('Dear Intern,'), 'leading whitespace trimmed');
  ok(out.text.includes('Rs 50,000'), 'content kept');
});
test('txt file: CRLF and runaway blank lines are normalised', async () => {
  const file = new File(['Line one.\r\n\r\n\r\n\r\nLine two.'], 'offer.txt', { type: 'text/plain' });
  const out = await extractTextFromFile(file);
  eq(out.text, 'Line one.\n\nLine two.');
});
test('txt file with no readable text throws the plain-language error', async () => {
  const file = new File(['   \n\n  '], 'empty.txt', { type: 'text/plain' });
  try {
    await extractTextFromFile(file);
    throw new Error('should have thrown');
  } catch (e) {
    ok((e as Error).message.includes('No readable text found'), 'empty-file error');
    ok((e as Error).message.includes('image OCR'), 'error names the OCR limit');
  }
});
test('unsupported type throws before anything is read', async () => {
  const file = new File(['x'], 'letter.doc', { type: 'application/msword' });
  try {
    await extractTextFromFile(file);
    throw new Error('should have thrown');
  } catch (e) {
    ok((e as Error).message.includes('not supported yet'), 'unsupported-type error');
    ok((e as Error).message.includes('.pdf'), 'error lists the supported types');
  }
});
test('oversize file throws before anything is read', async () => {
  const fake = { name: 'big.pdf', size: MAX_FILE_BYTES + 1, arrayBuffer: async () => new ArrayBuffer(0) } as unknown as File;
  try {
    await extractTextFromFile(fake);
    throw new Error('should have thrown');
  } catch (e) {
    ok((e as Error).message.includes('10 MB'), 'oversize error names the limit');
  }
});

console.log('App Check 401 — only a 401 invalid-token error triggers the fresh-token retry (28 Nov 2026)');
test('isAppCheckTokenError matches the live 401 message', () => {
  ok(
    isAppCheckTokenError(
      new Error(
        'AI: Error fetching from https://firebasevertexai.googleapis.com/v1beta/projects/offerlens-c87f6/models/gemini-3.5-flash-lite:generateContent: [401] Firebase App Check token is invalid. (AI/fetch-error)',
      ),
    ),
    'live 401 message matches',
  );
  ok(isAppCheckTokenError('[401] Firebase App Check token is invalid'), 'string form matches');
});
test('isAppCheckTokenError rejects non-401 and non-App-Check errors', () => {
  ok(!isAppCheckTokenError(new Error('Model response contained no JSON object.')), 'parse error rejected');
  ok(!isAppCheckTokenError(new Error('[403] Permission denied.')), '403 rejected');
  ok(!isAppCheckTokenError(new Error('[401] Unauthorized')), '401 without App Check rejected');
  ok(!isAppCheckTokenError(new Error('Firebase App Check token is invalid')), 'no 401, no match');
});

console.log('Pipeline stepper — derivePipelineStages (28 Nov 2026, professional redesign)');
test('idle (null events) shows the three stages queued with honest locations', () => {
  const stages = derivePipelineStages(null);
  eq(stages.length, 3, 'three stages');
  eq(stages[0].name, 'Extractor', 'stage 1 name');
  eq(stages[1].name, 'Verifier', 'stage 2 name');
  eq(stages[2].name, 'Risk check', 'stage 3 name');
  eq(stages[0].where, 'On-device / Cloud', 'extractor location undecided before routing');
  eq(stages[1].where, 'On-device / Cloud', 'verifier location undecided before routing');
  eq(stages[2].where, 'Rules · no AI', 'risk check never claims AI');
  ok(stages[2].isCheck, 'risk check is the check kind');
  ok(!stages[0].isCheck && !stages[1].isCheck, 'agents are not checks');
  ok(stages.every((s) => s.status === 'queued'), 'all queued');
  ok(stages.every((s) => s.line === null), 'no line while queued');
  eq(pipelineOverallStatus(stages), 'ready', 'overall ready');
});
test('live working extractor shows its activity; the others stay queued', () => {
  const trail = new AgentTrail();
  for (const step of pipelineStepPlan('only_in_cloud')) trail.queue(step);
  trail.start('extractor', 'Reading chunk 1 of 3…');
  const stages = derivePipelineStages(trail.snapshot());
  eq(stages[0].status, 'working', 'extractor working');
  eq(stages[0].where, 'Cloud', 'location taken from the event name');
  eq(stages[0].line, 'Reading chunk 1 of 3…', 'live activity shown');
  eq(stages[1].status, 'queued', 'verifier still queued');
  eq(stages[2].status, 'queued', 'risk still queued');
  eq(pipelineOverallStatus(stages), 'running', 'overall running');
});
test('live done stages show their one-line results; overall done', () => {
  const trail = new AgentTrail();
  for (const step of pipelineStepPlan('only_in_cloud')) trail.queue(step);
  trail.start('extractor', 'Reading…');
  trail.finish('extractor', '13 fields pulled · 1 chunk · 53.7s');
  trail.start('verifier', 'Checking…');
  trail.finish('verifier', '13 verified · 4 not stated');
  trail.finish('risk', 'No flags — nothing tripped the rubric');
  const stages = derivePipelineStages(trail.snapshot());
  eq(stages[0].line, '13 fields pulled · 1 chunk · 53.7s', 'extractor result');
  eq(stages[1].line, '13 verified · 4 not stated', 'verifier result');
  eq(stages[2].line, 'No flags — nothing tripped the rubric', 'risk result');
  eq(stages[2].where, 'Rules · no AI', 'risk check never gains a model location');
  ok(stages.every((s) => s.status === 'done'), 'all done');
  eq(pipelineOverallStatus(stages), 'done', 'overall done');
});
test('live failed stage shows the error and overall failed', () => {
  const trail = new AgentTrail();
  for (const step of pipelineStepPlan('only_in_cloud')) trail.queue(step);
  trail.fail('extractor', 'Extraction failed on chunk 1: model error');
  const stages = derivePipelineStages(trail.snapshot());
  eq(stages[0].status, 'failed', 'extractor failed');
  eq(stages[0].line, 'Extraction failed on chunk 1: model error', 'honest error shown');
  eq(pipelineOverallStatus(stages), 'failed', 'overall failed');
});
test('on-device run reports On-device, not Cloud', () => {
  const trail = new AgentTrail();
  for (const step of pipelineStepPlan('only_on_device')) trail.queue(step);
  trail.start('extractor', 'Reading on this device…');
  const stages = derivePipelineStages(trail.snapshot());
  eq(stages[0].where, 'On device', 'on-device location shown');
  eq(stages[0].name, 'Extractor', 'name without the location suffix');
});

console.log('Progressive results — the intermediate extraction payload (28 Nov 2026, on-device speed work)');
test('intermediate payload carries the extracted sheet verbatim, still unverified', () => {
  const facts = factsWith({
    role: field('Junior AI Engineer', 'Junior AI Engineer (full-time) at BrightPath.', 'unverified'),
    pay_amount: field(120000, 'Rs 120,000 per month.', 'unverified'),
    duration: field(null, null, 'needs_review'),
  });
  const trail = new AgentTrail();
  for (const step of pipelineStepPlan('only_on_device')) trail.queue(step);
  trail.start('extractor', 'Reading the letter…');
  trail.finish('extractor', '13 fields pulled · 1 chunk · 301.2s');
  const ready = buildExtractionReady(
    { facts, chunks: 1, durationMs: 301200, modelUsed: 'Gemini Nano 4 (on-device)', inferenceSource: 'ON_DEVICE', partial: false },
    trail.snapshot(),
  );
  ok(ready.facts === facts, 'same sheet object, not a copy that could drift');
  eq(ready.facts.role.status, 'unverified', 'extraction status is NOT promoted to verified');
  eq(ready.facts.duration.status, 'needs_review', 'chunk conflict stays needs_review');
  eq(ready.facts.role.value, 'Junior AI Engineer', 'value untouched');
});
test('intermediate payload carries extraction metadata for the UI', () => {
  const facts = emptyFacts();
  const ready = buildExtractionReady(
    { facts, chunks: 2, durationMs: 45200, modelUsed: 'gemini-3.5-flash', inferenceSource: 'IN_CLOUD', partial: true },
    [],
  );
  eq(ready.chunks, 2, 'chunks');
  eq(ready.durationMs, 45200, 'extraction elapsed');
  eq(ready.modelUsed, 'gemini-3.5-flash', 'model');
  eq(ready.inferenceSource, 'IN_CLOUD', 'source');
  eq(ready.partial, true, 'partial flag survives — the UI must say so');
});
test('intermediate payload trail shows extractor done, verifier still queued', () => {
  const trail = new AgentTrail();
  for (const step of pipelineStepPlan('only_on_device')) trail.queue(step);
  trail.start('extractor', 'Reading the letter…');
  trail.finish('extractor', '13 fields pulled · 1 chunk · 301.2s');
  const ready = buildExtractionReady(
    { facts: emptyFacts(), chunks: 1, durationMs: 301200, modelUsed: 'Gemini Nano 4 (on-device)', inferenceSource: 'ON_DEVICE', partial: false },
    trail.snapshot(),
  );
  eq(ready.trail.length, 3, 'three steps');
  eq(ready.trail[0].status, 'done', 'extractor done at emission time');
  eq(ready.trail[1].status, 'queued', 'verifier has not started yet');
  eq(ready.trail[2].status, 'queued', 'risk check has not started yet');
});

console.log('Progressive results — honest run time hints (28 Nov 2026, on-device speed work)');
test('time hint is honest and calm for on-device runs', () => {
  eq(
    progressHint('ON_DEVICE', false),
    'Extraction on this device usually takes a few minutes — the fact sheet appears as soon as it’s ready.',
    'before extraction, on-device: minutes, sheet at the extraction mark',
  );
  eq(
    progressHint('ON_DEVICE', true),
    'Verification still running — usually a few more minutes on-device.',
    'verifying, on-device: a few more minutes',
  );
});
test('time hint is shorter for cloud runs', () => {
  eq(
    progressHint('IN_CLOUD', false),
    'Extraction usually takes under a minute — the fact sheet appears as soon as it’s ready.',
    'before extraction, cloud: under a minute',
  );
  eq(
    progressHint('IN_CLOUD', true),
    'Verification still running — usually under a minute more.',
    'verifying, cloud: under a minute more',
  );
});

console.log('On-device empty extraction — failed run, not an empty result (29 Nov 2026)');
const ALL_NULL_JSON = JSON.stringify(
  Object.fromEntries(FIELD_NAMES.map((n) => [n, { value: null, evidence: null, status: 'unverified', candidates: [] }])),
);
const VALID_JSON = JSON.stringify({
  role: {
    value: 'Junior AI Engineer',
    evidence: 'We are pleased to offer you the position of Junior AI Engineer (full-time) at BrightPath Technologies, based in Lahore (hybrid — three days in office, two remote).',
    status: 'unverified',
    candidates: [],
  },
  company: {
    value: 'BrightPath Technologies',
    evidence: 'We are pleased to offer you the position of Junior AI Engineer (full-time) at BrightPath Technologies, based in Lahore (hybrid — three days in office, two remote).',
    status: 'unverified',
    candidates: [],
  },
  pay_amount: {
    value: 120000,
    evidence: 'Your starting salary will be Rs 120,000 per month, paid on the last working day of each month.',
    status: 'unverified',
    candidates: [],
  },
});
const BAD_EVIDENCE_JSON = JSON.stringify({
  role: { value: 'Junior AI Engineer', evidence: 'The candidate will serve as Junior AI Engineer.', status: 'unverified', candidates: [] },
  company: { value: 'BrightPath Technologies', evidence: 'SwiftHire Digital is pleased to offer you a role.', status: 'unverified', candidates: [] },
});
test('countUsableFields counts only non-null values', () => {
  eq(countUsableFields(emptyFacts()), 0, 'empty facts → 0');
  eq(
    countUsableFields(factsWith({ role: field('Junior AI Engineer', 'We are pleased to offer you the position of Junior AI Engineer (full-time) at BrightPath Technologies, based in Lahore (hybrid — three days in office, two remote).'), company: field('BrightPath Technologies', 'We are pleased to offer you the position of Junior AI Engineer (full-time) at BrightPath Technologies, based in Lahore (hybrid — three days in office, two remote).') })),
    2,
    'two valued fields → 2',
  );
  const review = emptyFacts();
  review.role = { value: null, evidence: null, status: 'needs_review', candidates: [{ value: 'A', evidence: 'B', chunk: 1 }] };
  eq(countUsableFields(review), 0, 'a needs_review field with null value is not usable');
});
test('isEmptyExtraction is true only when nothing was pulled', () => {
  ok(isEmptyExtraction(emptyFacts()), 'empty facts are an empty extraction');
  ok(!isEmptyExtraction(factsWith({ role: field('Junior AI Engineer', 'x') })), 'one valued field is not empty');
});
test('EmptyExtractionError is an Error with the honest message', () => {
  const e = new EmptyExtractionError();
  ok(e instanceof Error, 'an Error');
  eq(e.name, 'EmptyExtractionError', 'name');
  eq(e.message, 'On-device extraction returned no usable facts from the letter.', 'message');
});
test('on-device: an empty first run is retried once and the retry result stands', async () => {
  let calls = 0;
  const phases: string[] = [];
  const fake = async () => {
    calls += 1;
    return calls === 1 ? ALL_NULL_JSON : VALID_JSON;
  };
  const result = await extractFacts(CLEAN_LETTER, 'only_on_device', (p) => phases.push(p.phase), { generateText: fake });
  eq(calls, 2, 'one automatic whole-run retry');
  ok(phases.includes('empty_retry'), 'the retry is reported as empty_retry');
  eq(result.facts.role.value, 'Junior AI Engineer', 'retry pulled the role');
  eq(result.facts.company.value, 'BrightPath Technologies', 'retry pulled the company');
  eq(result.facts.pay_amount.value, 120000, 'retry pulled the pay');
  eq(result.inferenceSource, 'ON_DEVICE', 'still on-device');
  eq(result.partial, false, 'not partial');
});
test('on-device: still empty after the retry throws EmptyExtractionError', async () => {
  let calls = 0;
  const fake = async () => {
    calls += 1;
    return ALL_NULL_JSON;
  };
  let caught: unknown = null;
  try {
    await extractFacts(CLEAN_LETTER, 'only_on_device', undefined, { generateText: fake });
  } catch (e) {
    caught = e;
  }
  ok(caught instanceof EmptyExtractionError, 'throws EmptyExtractionError');
  eq(calls, 2, 'one automatic retry, then fail');
});
test('on-device: unparseable output twice still fails honestly, not silently', async () => {
  let calls = 0;
  const fake = async () => {
    calls += 1;
    return 'this is not json at all';
  };
  let caught: unknown = null;
  try {
    await extractFacts(CLEAN_LETTER, 'only_on_device', undefined, { generateText: fake });
  } catch (e) {
    caught = e;
  }
  ok(caught instanceof EmptyExtractionError, 'throws EmptyExtractionError');
  eq(calls, 4, 'main + simple-prompt retry, then the same again on the whole-run retry');
});
test('on-device: correct values with paraphrased evidence are repaired, not dropped', async () => {
  let calls = 0;
  const fake = async () => {
    calls += 1;
    return BAD_EVIDENCE_JSON;
  };
  const result = await extractFacts(CLEAN_LETTER, 'only_on_device', undefined, { generateText: fake });
  eq(calls, 1, 'no empty retry — the values were repaired');
  eq(result.facts.role.value, 'Junior AI Engineer', 'role repaired');
  eq(result.facts.company.value, 'BrightPath Technologies', 'company repaired');
  ok(result.facts.role.evidence !== null && CLEAN_LETTER.includes(result.facts.role.evidence), 'repaired evidence is a real letter sentence');
});
test('on-device: values with null evidence are repaired from the letter', async () => {
  const noEvidence = JSON.stringify({
    role: { value: 'Junior AI Engineer', evidence: null, status: 'unverified', candidates: [] },
    pay_amount: { value: 120000, evidence: null, status: 'unverified', candidates: [] },
  });
  const result = await extractFacts(CLEAN_LETTER, 'only_on_device', undefined, { generateText: async () => noEvidence });
  eq(result.facts.role.value, 'Junior AI Engineer');
  eq(result.facts.pay_amount.value, 120000);
  ok(result.facts.role.evidence !== null && CLEAN_LETTER.includes(result.facts.role.evidence), 'role evidence repaired');
});
test('cloud: an empty extraction is returned as-is — the cloud path is untouched', async () => {
  let calls = 0;
  const fake = async () => {
    calls += 1;
    return ALL_NULL_JSON;
  };
  const result = await extractFacts(CLEAN_LETTER, 'only_in_cloud', undefined, { generateText: fake });
  eq(calls, 1, 'no whole-run retry for cloud');
  eq(result.inferenceSource, 'IN_CLOUD', 'cloud');
  ok(isEmptyExtraction(result.facts), 'cloud empty result passes through unchanged');
});

await Promise.all(pending);
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
