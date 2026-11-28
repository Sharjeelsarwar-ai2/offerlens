import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { AuthCard, AuthError, AuthNotice, Field } from '../ui/auth';

/** Step 11 — Login. On success go to /dashboard. One generic error. */
export default function Login() {
  const { user, configured, signIn } = useAuth();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard';
  const note = (location.state as { note?: string } | null)?.note;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={from} replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await signIn(email.trim(), password);
    setError(err);
    setBusy(false);
  }

  return (
    <AuthCard title="Log in" intro="Your saved analyses are yours alone — sign in to see them.">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {!configured && (
          <AuthNotice>
            Accounts are not connected yet — the Supabase project still needs to be created.
          </AuthNotice>
        )}
        {note && <AuthNotice>{note}</AuthNotice>}
        <AuthError message={error} />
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
          className="w-full rounded-lg bg-action px-4 py-3 font-medium text-ink-deep hover:bg-action-hover disabled:opacity-50"
        >
          {busy ? 'Logging in…' : 'Log in'}
        </button>
      </form>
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
