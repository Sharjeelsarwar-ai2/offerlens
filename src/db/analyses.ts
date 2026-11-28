import type { ExtractedFacts } from '../ai/extract';
import type { RiskFlag } from '../core/rubric';
import { certificateIsNo } from '../core/rubric';
import { getSupabaseClient, NotConfiguredError } from './client';

/**
 * Step 12 — save / list / get / delete analyses + Step 13 analytics.
 * The raw letter text is NEVER saved — history stores what OfferLens
 * found (facts + flags + questions), not the letter itself.
 *
 * Saved facts are the verified sheet (Step 14): unverified values
 * are stored as null, so History / comparison / Q&A never resurrect
 * a removed fact; needs_review stores value null with candidates
 * preserved. Ownership is enforced TWICE (29 Nov 2026): the RLS
 * policies (appendix) AND an explicit `.eq('user_id', userId)` on
 * every read/delete below, so a row can only ever be listed, opened
 * or deleted by the account that saved it — even if RLS were ever
 * misconfigured, the app itself never asks for another user's rows.
 */

export interface SavedAnalysis {
  id: string;
  user_id: string;
  company: string | null;
  role_title: string | null;
  offer_type: 'job' | 'internship' | 'other';
  facts: ExtractedFacts;
  flags: RiskFlag[];
  questions: string[];
  ran_where: string | null;
  created_at: string;
}

export interface RiskAnalytics {
  totalOffers: number;
  highRiskFlags: number;
  mediumRiskFlags: number;
  salaryMissing: number;
  unpaidInternships: number;
  certificateMissing: number;
}

export const EMPTY_ANALYTICS: RiskAnalytics = {
  totalOffers: 0,
  highRiskFlags: 0,
  mediumRiskFlags: 0,
  salaryMissing: 0,
  unpaidInternships: 0,
  certificateMissing: 0,
};

function requireClient() {
  const client = getSupabaseClient();
  if (!client) throw new NotConfiguredError('Supabase');
  return client;
}

async function requireUserId(): Promise<string> {
  const client = requireClient();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new Error('You are not signed in.');
  return data.user.id;
}

/** Strip unverified values before saving — they must never come back as facts. */
export function toSavedFacts(facts: ExtractedFacts): ExtractedFacts {
  const saved = {} as ExtractedFacts;
  for (const name of Object.keys(facts) as (keyof ExtractedFacts)[]) {
    const field = facts[name];
    if (field.status === 'verified' || field.status === 'corrected') {
      saved[name] = { ...field, candidates: [...field.candidates] };
    } else if (field.status === 'needs_review') {
      saved[name] = { value: null, evidence: null, status: 'needs_review', candidates: [...field.candidates] };
    } else {
      saved[name] = { value: null, evidence: field.evidence, status: 'unverified', candidates: [...field.candidates] };
    }
  }
  return saved;
}

function rowToSavedAnalysis(row: Record<string, unknown>): SavedAnalysis {
  return {
    id: row.id as string,
    user_id: row.user_id as string,
    company: (row.company as string | null) ?? null,
    role_title: (row.role_title as string | null) ?? null,
    offer_type: row.offer_type as 'job' | 'internship' | 'other',
    facts: row.facts as ExtractedFacts,
    flags: (row.flags as RiskFlag[]) ?? [],
    questions: (row.questions as string[]) ?? [],
    ran_where: (row.ran_where as string | null) ?? null,
    created_at: row.created_at as string,
  };
}

export async function saveAnalysis(input: Omit<SavedAnalysis, 'id' | 'user_id' | 'created_at'>): Promise<SavedAnalysis> {
  const client = requireClient();
  const userId = await requireUserId();
  const { data, error } = await client
    .from('analyses')
    .insert({
      user_id: userId,
      company: input.company,
      role_title: input.role_title,
      offer_type: input.offer_type,
      facts: toSavedFacts(input.facts),
      flags: input.flags,
      questions: input.questions,
      ran_where: input.ran_where,
    })
    .select()
    .single();
  if (error) throw new Error(`Could not save this analysis: ${error.message}`);
  return rowToSavedAnalysis(data as Record<string, unknown>);
}

export async function listAnalyses(limit = 50): Promise<SavedAnalysis[]> {
  const client = requireClient();
  const userId = await requireUserId();
  const { data, error } = await client
    .from('analyses')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load history: ${error.message}`);
  return (data as Record<string, unknown>[]).map(rowToSavedAnalysis);
}

export async function getAnalysis(id: string): Promise<SavedAnalysis | null> {
  const client = requireClient();
  const userId = await requireUserId();
  const { data, error } = await client
    .from('analyses')
    .select('*')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(`Could not load this analysis: ${error.message}`);
  if (!data) return null;
  return rowToSavedAnalysis(data as Record<string, unknown>);
}

export async function deleteAnalysis(id: string): Promise<void> {
  const client = requireClient();
  const userId = await requireUserId();
  const { error } = await client.from('analyses').delete().eq('id', id).eq('user_id', userId);
  if (error) throw new Error(`Could not delete this analysis: ${error.message}`);
}

/**
 * Step 13 — the six analytics counts, defined exactly by the guide:
 * total offers; High flags; Medium flags; salary missing (pay_amount
 * null); unpaid internships (internship + is_unpaid true); certificate
 * missing (internship + certificate_promised null). Computed over the
 * user's own saved rows only.
 */
export function computeAnalytics(rows: SavedAnalysis[]): RiskAnalytics {
  const analytics: RiskAnalytics = { ...EMPTY_ANALYTICS };
  analytics.totalOffers = rows.length;
  for (const row of rows) {
    for (const flag of row.flags) {
      if (flag.severity === 'high') analytics.highRiskFlags += 1;
      if (flag.severity === 'medium') analytics.mediumRiskFlags += 1;
    }
    const pay = row.facts.pay_amount?.value ?? null;
    if (pay === null) analytics.salaryMissing += 1;
    if (row.offer_type === 'internship') {
      if (row.facts.is_unpaid?.value === true) analytics.unpaidInternships += 1;
      // Certificate missing = not stated, or explicitly refused: the
      // guide's demo arc counts the risky sample's "no certificate"
      // here, not just the null case.
      const cert = row.facts.certificate_promised?.value ?? null;
      if (cert === null || certificateIsNo(cert)) analytics.certificateMissing += 1;
    }
  }
  return analytics;
}
