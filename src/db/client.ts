import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * The ONLY file that creates the Supabase client (guide appendix).
 * Supabase is Auth + database only — no AI in Supabase.
 *
 * Frontend env holds only VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
 * The service-role key never ships in the browser, env files, or Git.
 * Until Sharjeel creates the Supabase project, this returns null and the
 * app runs signed-out with an honest "not connected yet" state.
 */

export function isSupabaseConfigured(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}

let client: SupabaseClient | null | undefined;

export function getSupabaseClient(): SupabaseClient | null {
  if (client !== undefined) return client;
  if (!isSupabaseConfigured()) {
    client = null;
    return null;
  }
  client = createClient(
    import.meta.env.VITE_SUPABASE_URL as string,
    import.meta.env.VITE_SUPABASE_ANON_KEY as string,
  );
  return client;
}

export class NotConfiguredError extends Error {
  constructor(what: string) {
    super(`${what} is not connected yet — the Supabase project still needs to be created.`);
    this.name = 'NotConfiguredError';
  }
}

/** Throws NotConfiguredError when no Supabase project is configured. */
export function requireSupabaseClient(): SupabaseClient {
  const c = getSupabaseClient();
  if (!c) throw new NotConfiguredError('Supabase');
  return c;
}
