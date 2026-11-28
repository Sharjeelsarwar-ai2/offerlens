import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '../db/client';

/**
 * Step 11 — AuthProvider at the app root. Holds the current session;
 * every component reads the user from here — no component calls
 * Supabase Auth on its own. Until the Supabase project exists,
 * `configured` is false and the app runs signed-out.
 */

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  configured: boolean;
  loading: boolean;
  /** Returns an error message, or null on success. */
  signIn: (email: string, password: string) => Promise<string | null>;
  /** Returns an error message, or null on success. */
  signUp: (email: string, password: string) => Promise<string | null>;
  /** Always shows the same message — never reveals whether the email exists. */
  resetPassword: (email: string) => Promise<string | null>;
  updatePassword: (password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const configured = isSupabaseConfigured();

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) {
      setLoading(false);
      return;
    }
    client.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: listener } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const value: AuthContextValue = {
    user,
    session,
    configured,
    loading,
    signIn: async (email, password) => {
      const client = getSupabaseClient();
      if (!client) return 'Accounts are not connected yet — the Supabase project still needs to be created.';
      const { error } = await client.auth.signInWithPassword({ email, password });
      // One generic error — never reveal whether the email or the password failed.
      return error ? 'Email or password is wrong.' : null;
    },
    signUp: async (email, password) => {
      const client = getSupabaseClient();
      if (!client) return 'Accounts are not connected yet — the Supabase project still needs to be created.';
      const { error } = await client.auth.signUp({ email, password });
      if (error) return plainAuthError(error.message);
      return null;
    },
    resetPassword: async (email) => {
      const client = getSupabaseClient();
      if (!client) return 'Accounts are not connected yet — the Supabase project still needs to be created.';
      await client.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      return null;
    },
    updatePassword: async (password) => {
      const client = getSupabaseClient();
      if (!client) return 'Accounts are not connected yet — the Supabase project still needs to be created.';
      const { error } = await client.auth.updateUser({ password });
      return error ? plainAuthError(error.message) : null;
    },
    signOut: async () => {
      const client = getSupabaseClient();
      if (client) await client.auth.signOut();
      setSession(null);
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function plainAuthError(message: string): string {
  // Supabase errors are technical; show them in plain words.
  if (/already registered|already exists/i.test(message)) return 'That email already has an account — try logging in instead.';
  if (/password/i.test(message)) return 'Password must be at least 6 characters.';
  if (/email/i.test(message)) return 'That email address does not look valid.';
  return message;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
