import type { ReactNode } from 'react';
import { ScanSearch } from 'lucide-react';

/** Shared quiet-form parts for the Step 11 account screens. */

export function AuthCard({
  title,
  intro,
  kicker,
  children,
}: {
  title: string;
  intro?: string;
  kicker?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-md">
      <span className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-action text-white" aria-hidden="true">
        <ScanSearch size={20} />
      </span>
      {kicker && (
        <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">{kicker}</p>
      )}
      <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">{title}</h1>
      {intro && <p className="mt-2 leading-relaxed text-ink-soft">{intro}</p>}
      <div className="mt-6 rounded-xl border border-line bg-surface-raised p-6 shadow-lift">{children}</div>
    </div>
  );
}

export function Field({
  id,
  label,
  type,
  value,
  onChange,
  autoComplete,
  required = true,
}: {
  id: string;
  label: string;
  type: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        required={required}
        className="w-full rounded-lg border border-line bg-bg px-3 py-2.5 text-base focus:border-accent-text"
      />
    </div>
  );
}

export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md border border-danger/40 bg-danger/10 px-3 py-2.5 text-sm text-danger">
      {message}
    </p>
  );
}

export function AuthNotice({ children }: { children: ReactNode }) {
  return <p className="rounded-md border border-amber/60 bg-amber/10 px-3 py-2.5 text-sm">{children}</p>;
}

/** "Continue with Google" — Supabase OAuth. White pill, Google's own G mark. */
export function GoogleButton({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="flex w-full items-center justify-center gap-2.5 rounded-full border border-line bg-white px-4 py-3 font-medium text-black hover:bg-surface-muted disabled:opacity-50"
    >
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
        <path
          fill="#FFC107"
          d="M43.611 20.083H42V20H24v8h11.303C33.654 32.657 29.223 36 24 36c-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
        />
        <path
          fill="#FF3D00"
          d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
        />
        <path
          fill="#4CAF50"
          d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
        />
        <path
          fill="#1976D2"
          d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571.001-.001.002-.001.003-.002l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
        />
      </svg>
      {busy ? 'Opening Google…' : 'Continue with Google'}
    </button>
  );
}

export function AuthDivider() {
  return (
    <div className="flex items-center gap-3 text-sm text-muted" aria-hidden="true">
      <span className="h-px flex-1 bg-line" />
      <span>or</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}
