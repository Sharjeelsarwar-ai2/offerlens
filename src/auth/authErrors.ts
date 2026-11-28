/**
 * Plain-language mapping for Supabase Auth errors (28 Nov 2026).
 *
 * DIAGNOSED BUG: the old mapper had a bare `/email/i` catch-all — ANY error
 * mentioning the word "email" was shown as "That email address does not look
 * valid." A fresh signup currently fails with Supabase 429
 * `over_email_send_rate_limit` ("email rate limit exceeded": the project's
 * built-in email sender hit its hourly cap), so a perfectly valid email was
 * told it was invalid. Match on `error.code` first (Supabase's own guidance),
 * then on precise message phrases — never on a single common word.
 */

export interface SignInOutcome {
  error: string | null;
  /** True when the password is right but the email is not confirmed yet. */
  unconfirmed: boolean;
}

const RATE_LIMIT =
  'Too many emails sent just now — please wait a few minutes and try again.';

function isRateLimit(code: string | undefined, message: string): boolean {
  return code === 'over_email_send_rate_limit' || /rate limit/i.test(message);
}

export function mapSignUpError(code: string | undefined, message: string): string {
  if (isRateLimit(code, message)) return RATE_LIMIT;
  if (/already/i.test(code ?? '') || /already registered|already exists/i.test(message)) {
    return 'That email already has an account — try logging in instead.';
  }
  if (/password/i.test(message)) return 'Password must be at least 6 characters.';
  if (/invalid format|Unable to validate email address/i.test(message)) {
    return 'That email address does not look valid.';
  }
  return message;
}

export function mapSignInError(code: string | undefined, message: string): SignInOutcome {
  if (code === 'email_not_confirmed' || /email not confirmed/i.test(message)) {
    return {
      error:
        'Your email is not confirmed yet — check your inbox (and spam) for the confirmation link, or resend it below.',
      unconfirmed: true,
    };
  }
  if (isRateLimit(code, message)) {
    return { error: 'Too many attempts just now — please wait a few minutes and try again.', unconfirmed: false };
  }
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(message)) {
    return { error: 'Email or password is wrong.', unconfirmed: false };
  }
  return { error: message, unconfirmed: false };
}

export function mapResendError(code: string | undefined, message: string): string {
  if (isRateLimit(code, message)) return RATE_LIMIT;
  return message;
}
