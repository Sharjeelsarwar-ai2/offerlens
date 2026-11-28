import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { AuthCard, AuthDivider, AuthError, AuthNotice, Field, GoogleButton } from '../ui/auth';

/**
 * Step 11 — Login. On success go to /dashboard.
 *
 * 28 Nov 2026 fix: the old code showed "Email or password is wrong" for
 * EVERY login failure — including an unconfirmed email, where the password
 * was right and only the confirmation link was missing. An unconfirmed
 * login now says so plainly and offers a resend. A Google-signed-up
 * account has no password at all, so the page says to use Google above.
 */
export default function Login() {
  const { user, configured, signIn, signInWithGoogle, resendConfirmation } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard';
  const note = (location.state as { note?: string } | null)?.note;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [resendBusy, setResendBusy] = useState(false);
  const [resendMsg, setResendMsg] = useState<string | null>(null);

  if (user) return <Navigate to={from} replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setUnconfirmed(false);
    setResendMsg(null);
    const res = await signIn(email.trim(), password);
    setError(res.error);
    setUnconfirmed(res.unconfirmed);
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

  return (
    <AuthCard title="Log in" intro="Your saved analyses are yours alone — sign in to see them." kicker="Your account">
      <div className="space-y-4">
        {!configured && (
          <AuthNotice>
            Accounts are not connected yet — the Supabase project still needs to be created.
          </AuthNotice>
        )}
        {note && <AuthNotice>{note}</AuthNotice>}
        <GoogleButton onClick={() => void handleGoogle()} busy={googleBusy} />
        <AuthDivider />
        <AuthError message={error} />
        {unconfirmed && (
          <div>
            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={resendBusy}
              className="w-full rounded-full border border-line px-4 py-2.5 font-medium hover:bg-surface-muted disabled:opacity-50"
            >
              {resendBusy ? 'Sending…' : 'Resend confirmation email'}
            </button>
            {resendMsg && <p className="mt-2 text-sm text-ink-soft">{resendMsg}</p>}
          </div>
        )}
        {error && !unconfirmed && (
          <p className="text-sm text-muted">
            Signed up with Google? Use &lsquo;Continue with Google&rsquo; above — that account has no password.
          </p>
        )}
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <Field id="email" label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
          <Field
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-action px-4 py-3 font-medium text-white hover:bg-action-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted motion-safe:active:scale-[0.98]"
          >
            {busy ? 'Logging in…' : 'Log in'}
          </button>
        </form>
      </div>
      <p className="mt-4 text-center text-sm text-muted">
        <Link to="/forgot-password" className="text-accent-text underline underline-offset-2">
          Forgot your password?
        </Link>{' '}
        · No account yet?{' '}
        <Link to="/signup" className="text-accent-text underline underline-offset-2">
          Sign up
        </Link>
      </p>
    </AuthCard>
  );
}
