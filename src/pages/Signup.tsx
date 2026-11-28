import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { AuthCard, AuthError, AuthNotice, Field } from '../ui/auth';

/** Step 11 — Sign Up via supabase.auth.signUp(). */
export default function Signup() {
  const { user, configured, signUp } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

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

  if (done) {
    return (
      <AuthCard title="Check your email">
        <p className="text-ink-soft">
          If email confirmation is on, a confirmation link is on its way to{' '}
          <strong className="text-ink">{email}</strong>. Confirm it, then log in.
        </p>
        <Link
          to="/login"
          className="mt-5 inline-block rounded-lg bg-action px-4 py-2.5 font-medium text-ink-deep hover:bg-action-hover"
        >
          Go to log in
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Sign up" intro="One account keeps your analyses, dashboard and Q&A threads yours alone.">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {!configured && (
          <AuthNotice>
            Accounts are not connected yet — the Supabase project still needs to be created.
          </AuthNotice>
        )}
        <AuthError message={error} />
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
          className="w-full rounded-lg bg-action px-4 py-3 font-medium text-ink-deep hover:bg-action-hover disabled:opacity-50"
        >
          {busy ? 'Creating your account…' : 'Create account'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="text-accent-text underline underline-offset-2">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
