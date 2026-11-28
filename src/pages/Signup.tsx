import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { AuthCard, AuthDivider, AuthError, AuthNotice, Field, GoogleButton } from '../ui/auth';

/**
 * Step 11 — Sign Up via supabase.auth.signUp().
 * The account IS saved in the database: Supabase Auth stores the email
 * and a hashed password in auth.users; login compares against that hash.
 *
 * 28 Nov 2026 fix: the old error mapper turned ANY error mentioning the
 * word "email" into "That email address does not look valid" — a fresh
 * signup failing with Supabase's 429 "email rate limit exceeded" was
 * shown as an invalid email. Errors are now mapped precisely, and the
 * done screen offers a resend plus the honest note that an already
 * registered email gets no new confirmation email.
 */
export default function Signup() {
  const { user, configured, signUp, signInWithGoogle, resendConfirmation } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);

  if (user) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await signUp(email.trim(), password);
    if (err) {
      setError(err);
    } else {
      setDone(true);
    }
    setBusy(false);
  }

  async function handleGoogle() {
    setGoogleBusy(true);
    setError(null);
    const err = await signInWithGoogle();
    if (err) setError(err);
    setGoogleBusy(false);
  }

  async function handleResend() {
    setResendBusy(true);
    setResendMsg(null);
    const err = await resendConfirmation(email.trim());
    setResendMsg(err ?? 'Sent — check your inbox (and your spam folder).');
    setResendBusy(false);
  }

  if (done) {
    return (
      <AuthCard title="Check your email">
        <p className="text-ink-soft">
          A confirmation link is on its way to <strong className="text-ink">{email}</strong>. Click it, then log
          in.
        </p>
        <div className="mt-5 border-t border-line pt-4">
          <p className="text-sm text-ink-soft">
            Didn&apos;t get the email? Check your spam folder — or send it again.
          </p>
          <button
            type="button"
            onClick={() => void handleResend()}
            disabled={resendBusy}
            className="mt-2 w-full rounded-full border border-line px-4 py-2.5 font-medium hover:bg-surface-muted disabled:opacity-50"
          >
            {resendBusy ? 'Sending…' : 'Resend confirmation email'}
          </button>
          {resendMsg && <p className="mt-2 text-sm text-ink-soft">{resendMsg}</p>}
          <p className="mt-3 text-sm text-muted">
            If you already have an account with this email, no new email is sent —{' '}
            <Link to="/login" className="text-accent-text underline underline-offset-2">
              log in instead
            </Link>
            .
          </p>
        </div>
        <Link
          to="/login"
          className="mt-5 inline-block rounded-full bg-action px-4 py-2.5 font-medium text-white hover:bg-action-hover"
        >
          Go to log in
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Sign up" intro="One account keeps your analyses, dashboard and Q&A threads yours alone." kicker="Your account">
      <div className="space-y-4">
        {!configured && (
          <AuthNotice>
            Accounts are not connected yet — the Supabase project still needs to be created.
          </AuthNotice>
        )}
        <GoogleButton onClick={() => void handleGoogle()} busy={googleBusy} />
        <AuthDivider />
        <AuthError message={error} />
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <Field id="email" label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
          <Field
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-action px-4 py-3 font-medium text-white hover:bg-action-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted motion-safe:active:scale-[0.98]"
          >
            {busy ? 'Creating your account…' : 'Create account'}
          </button>
        </form>
      </div>
      <p className="mt-4 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="text-accent-text underline underline-offset-2">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
