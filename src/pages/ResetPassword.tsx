import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { AuthCard, AuthError, AuthNotice, Field } from '../ui/auth';

/** Step 11 — reset page: the email link lands here, updateUser() sets the new password. */
export default function ResetPassword() {
  const { configured, updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    const err = await updatePassword(password);
    if (err) setError(err);
    else setDone(true);
    setBusy(false);
  }

  if (done) {
    return (
      <AuthCard title="Password updated">
        <p className="text-ink-soft">Your password is changed. Log in with the new one.</p>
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
    <AuthCard title="Choose a new password">
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {!configured && (
          <AuthNotice>
            Accounts are not connected yet — the Supabase project still needs to be created.
          </AuthNotice>
        )}
        <AuthError message={error} />
        <Field
          id="password"
          label="New password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
        />
        <Field
          id="confirm"
          label="Confirm new password"
          type="password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
        />
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-action px-4 py-3 font-medium text-white hover:bg-action-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted motion-safe:active:scale-[0.98]"
        >
          {busy ? 'Updating…' : 'Update password'}
        </button>
      </form>
    </AuthCard>
  );
}
