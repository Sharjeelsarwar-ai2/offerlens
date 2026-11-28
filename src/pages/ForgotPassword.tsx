import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { AuthCard, AuthNotice, Field } from '../ui/auth';

/**
 * Step 11 — Forgot Password. Always shows the same message — never
 * reveals whether the email exists.
 */
export default function ForgotPassword() {
  const { configured, resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    await resetPassword(email.trim());
    setSent(true);
    setBusy(false);
  }

  return (
    <AuthCard title="Forgot password" intro="Enter the email you signed up with." kicker="Your account">
      {!sent ? (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {!configured && (
            <AuthNotice>
              Accounts are not connected yet — the Supabase project still needs to be created.
            </AuthNotice>
          )}
          <Field id="email" label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-action px-4 py-3 font-medium text-white hover:bg-action-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted motion-safe:active:scale-[0.98]"
          >
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      ) : (
        <p className="text-ink-soft">
          If that email exists, a reset link is on its way. Check your inbox — and your spam folder.
        </p>
      )}
      <p className="mt-4 text-center text-sm text-muted">
        <Link to="/login" className="text-accent-text underline underline-offset-2">
          Back to log in
        </Link>
      </p>
    </AuthCard>
  );
}
