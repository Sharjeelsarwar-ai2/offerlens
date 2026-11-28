/**
 * Auth error-mapping tests — pure, no network, no database.
 * Run: ./node_modules/.bin/jiti test/auth.test.ts
 * Covers the 28 Nov 2026 signup bug: a Supabase 429 "email rate limit
 * exceeded" must NEVER be shown as an invalid email address.
 */
import { mapResendError, mapSignInError, mapSignUpError } from '../src/auth/authErrors';

let passed = 0;
let failed = 0;
const pending: Promise<void>[] = [];
function test(name: string, fn: () => void | Promise<void>): void {
  try {
    const result = fn();
    if (result && typeof (result as Promise<void>).then === 'function') {
      pending.push(
        (result as Promise<void>).then(
          () => {
            passed += 1;
            console.log(`  ok  ${name}`);
          },
          (e: unknown) => {
            failed += 1;
            console.log(`FAIL  ${name}: ${e instanceof Error ? e.message : String(e)}`);
          },
        ),
      );
    } else {
      passed += 1;
      console.log(`  ok  ${name}`);
    }
  } catch (e) {
    failed += 1;
    console.log(`FAIL  ${name}: ${e instanceof Error ? e.message : String(e)}`);
  }
}
function eq<T>(actual: T, expected: T, label = ''): void {
  if (actual !== expected) throw new Error(`${label} expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

const RATE_LIMIT = 'Too many emails sent just now — please wait a few minutes and try again.';

test('signup: email rate limit is a wait-and-retry message, never "invalid email"', () => {
  eq(
    mapSignUpError('over_email_send_rate_limit', 'email rate limit exceeded'),
    RATE_LIMIT,
    'rate limit by code',
  );
  eq(mapSignUpError(undefined, 'email rate limit exceeded'), RATE_LIMIT, 'rate limit by message');
  const msg = mapSignUpError('over_email_send_rate_limit', 'email rate limit exceeded');
  eq(msg.includes('does not look valid'), false, 'must not say the email is invalid');
});

test('signup: already-registered email points at login', () => {
  eq(
    mapSignUpError(undefined, 'User already registered'),
    'That email already has an account — try logging in instead.',
    'duplicate by message',
  );
});

test('signup: weak password and bad format keep their own messages', () => {
  eq(
    mapSignUpError(undefined, 'Password should be at least 6 characters.'),
    'Password must be at least 6 characters.',
    'weak password',
  );
  eq(
    mapSignUpError(undefined, 'Unable to validate email address: invalid format'),
    'That email address does not look valid.',
    'bad format',
  );
});

test('signup: unknown errors pass through untouched', () => {
  eq(mapSignUpError(undefined, 'Something else broke'), 'Something else broke', 'passthrough');
});

test('login: unconfirmed email is named, with a resend path', () => {
  const byCode = mapSignInError('email_not_confirmed', 'Email not confirmed');
  eq(byCode.unconfirmed, true, 'unconfirmed by code');
  eq(byCode.error?.includes('not confirmed yet'), true, 'names the cause');
  eq(byCode.error?.includes('resend'), true, 'points at resend');
  const byMessage = mapSignInError(undefined, 'Email not confirmed');
  eq(byMessage.unconfirmed, true, 'unconfirmed by message');
});

test('login: wrong credentials stay generic', () => {
  const res = mapSignInError('invalid_credentials', 'Invalid login credentials');
  eq(res.error, 'Email or password is wrong.', 'generic message');
  eq(res.unconfirmed, false, 'not unconfirmed');
});

test('login: rate limit is a wait-and-retry message', () => {
  const res = mapSignInError('over_email_send_rate_limit', 'email rate limit exceeded');
  eq(res.unconfirmed, false, 'not unconfirmed');
  eq(res.error?.includes('wait a few minutes'), true, 'wait message');
});

test('resend: rate limit is a wait-and-retry message', () => {
  eq(mapResendError('over_email_send_rate_limit', 'email rate limit exceeded'), RATE_LIMIT, 'resend rate limit');
  eq(mapResendError(undefined, 'Email rate limit exceeded'), RATE_LIMIT, 'resend rate limit by message');
});

await Promise.all(pending);
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
