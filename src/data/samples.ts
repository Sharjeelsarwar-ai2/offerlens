/**
 * Step 1 — the two built-in sample letters, written from patterns
 * actually seen (gate pack, Letters 3 and 4). Every populated field
 * should extract cleanly; the risky one carries the flags a student
 * should spot. Names changed.
 */

export interface SampleLetter {
  id: 'clean' | 'risky';
  label: string;
  text: string;
}

export const CLEAN_SAMPLE: SampleLetter = {
  id: 'clean',
  label: 'Clean sample — Junior AI Engineer',
  text: `BrightPath Technologies
Offer of Employment — Junior AI Engineer

20 November 2026
Dear Ayesha Khan,

We are pleased to offer you the position of Junior AI Engineer (full-time) at BrightPath Technologies, based in Lahore (hybrid — three days in office, two remote).

Your starting salary will be Rs 120,000 per month, paid on the last working day of each month. Your normal working hours are 40 hours per week, Monday to Friday, 9:00am to 6:00pm.

Your start date is 5 January 2027. The first six months will be a probation period, during which either party may end the employment with two weeks' written notice. After probation, the notice period is one month on either side.

You will be entitled to 14 days of paid annual leave per year. Any intellectual property you create in the course of your employment will belong to BrightPath Technologies. For six months after leaving, you agree not to work for a direct competitor in Lahore.

We look forward to welcoming you to the team.

Sara Iqbal, Head of People, BrightPath Technologies`,
};

export const RISKY_SAMPLE: SampleLetter = {
  id: 'risky',
  label: 'Risky sample — Digital Marketing Intern',
  text: `SwiftHire Digital
INTERNSHIP OFFER LETTER

18 November 2026
Dear Bilal Ahmed,

Congratulations! You have been selected as a Digital Marketing Intern at SwiftHire Digital for a period of three months, starting 1 December 2026.

This is an unpaid internship. You will be expected to work 50 hours per week, Monday to Saturday, including occasional Sundays during campaigns.

A refundable security deposit of Rs 20,000 must be paid before your first day. The deposit will be returned only if you complete the full three months.

No certificate will be issued on completion. The company may terminate this internship at any time, without notice and without giving a reason.

If you leave before the three months end, you agree to pay Rs 500,000 as a training bond buyout. All work, ideas and content you produce during the internship will belong solely to SwiftHire Digital.

By signing, you confirm you accept all terms above.

SwiftHire Digital, Karachi`,
};

export const SAMPLE_LETTERS: SampleLetter[] = [CLEAN_SAMPLE, RISKY_SAMPLE];
