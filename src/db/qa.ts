import { getSupabaseClient, NotConfiguredError } from './client';

/**
 * Step 16 (built last in that step) — save / load / delete Q&A
 * messages per analysis. Saved Q&A is only the Q&A: question,
 * answer, analysis_id — never the raw letter. Deleting an analysis
 * cascade-deletes its chats; Delete thread deletes that analysis's
 * rows; load oldest first.
 *
 * Ownership is enforced twice (29 Nov 2026), as in db/analyses.ts:
 * the RLS policies (appendix, including the composite-FK check that
 * a message links only to an analysis of the same user) AND an
 * explicit `.eq('user_id', userId)` on every read/delete below.
 */

export interface QaMessage {
  id: string;
  analysis_id: string;
  question: string;
  answer: string;
  user_id: string;
  created_at: string;
}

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

export async function saveQaMessage(analysisId: string, question: string, answer: string): Promise<QaMessage> {
  const client = requireClient();
  const userId = await requireUserId();
  const { data, error } = await client
    .from('qa_messages')
    .insert({ analysis_id: analysisId, question, answer, user_id: userId })
    .select()
    .single();
  if (error) throw new Error(`Could not save this answer: ${error.message}`);
  return data as QaMessage;
}

export async function loadQaThread(analysisId: string): Promise<QaMessage[]> {
  const client = requireClient();
  const userId = await requireUserId();
  const { data, error } = await client
    .from('qa_messages')
    .select('*')
    .eq('analysis_id', analysisId)
    .eq('user_id', userId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(`Could not load this Q&A thread: ${error.message}`);
  return (data as QaMessage[]) ?? [];
}

export async function deleteQaThread(analysisId: string): Promise<void> {
  const client = requireClient();
  const userId = await requireUserId();
  const { error } = await client
    .from('qa_messages')
    .delete()
    .eq('analysis_id', analysisId)
    .eq('user_id', userId);
  if (error) throw new Error(`Could not delete this Q&A thread: ${error.message}`);
}
