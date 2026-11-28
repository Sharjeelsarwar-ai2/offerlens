import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '../db/client';
import { mapResendError, mapSignInError, mapSignUpError, type SignInOutcome } from './authErrors';

/**
 * Step 11 — AuthProvider at the app root. Holds the current session;
 * every component reads the user from here — no component calls
 * Supabase Auth on its own. Until the Supabase project exists,
 * `configured` is false and the app runs signed-out.
 *
 * Auth is Supabase Auth: on signup the credentials ARE saved in the
 * database (auth.users, password stored hashed — never in plain text),
 * and login compares the typed password against that stored hash.
 * Google sign-in is the same account system via OAuth — no separate
 * password is stored for it.
 */

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  configured: boolean;
  loading: boolean;
  /** Returns { error, unconfirmed } — unconfirmed means the password was right but the email is not confirmed yet. */
  signIn: (email: string, password: string) => Promise<SignInOutcome>;
  /** Returns an error message, or null on success. */
  signUp: (email: string, password: string) => Promise<string | null>;
  /** Google OAuth via Supabase. Returns an error message, or null once the redirect to Google starts. */
  signInWithGoogle: () => Promise<string | null>;
  /** Re-sends the signup confirmation email. Returns an error message, or null on success. */
  resendConfirmation: (email: string) => Promise<string | null>;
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
      if (!client) {
        return {
          error: 'Accounts are not connected yet — the Supabase project still needs to be created.',
          unconfirmed: false,
        };
      }
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (!error) return { error: null, unconfirmed: false };
      return mapSignInError(error.code, error.message);
    },
    signUp: async (email, password) => {
      const client = getSupabaseClient();
      if (!client) return 'Accounts are not connected yet — the Supabase project still needs to be created.';
      const { error } = await client.auth.signUp({ email, password });
      if (error) return mapSignUpError(error.code, error.message);
      return null;
    },
    signInWithGoogle: async () => {
      const client = getSupabaseClient();
      if (!client) return 'Accounts are not connected yet — the Supabase project still needs to be created.';
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (!error) return null;
      if (/not enabled|unsupported provider/i.test(error.message)) {
        return 'Google sign-in is not switched on yet — enable the Google provider in the Supabase dashboard first.';
      }
      return error.message;
    },
    resendConfirmation: async (email) => {
      const client = getSupabaseClient();
      if (!client) return 'Accounts are not connected yet — the Supabase project still needs to be created.';
      const { error } = await client.auth.resend({ type: 'signup', email });
      if (error) return mapResendError(error.code, error.message);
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
      return error ? mapSignUpError(error.code, error.message) : null;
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

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
