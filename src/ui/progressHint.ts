/**
 * Honest time hints shown during a run (28 Nov 2026, on-device
 * speed work: Nano extraction alone takes ~5 min per letter on the
 * teammate's 16 GB machine, and verification adds a second pass on
 * top — the page must say so plainly instead of leaving the user
 * staring at a spinner). Pure, so it is unit-testable in
 * test/phase2.test.ts. The words are estimates from the runs seen
 * so far, not promises: cloud runs have measured 29–137s, on-device
 * extraction ~5 min with verification still unmeasured.
 */
export function progressHint(
  source: 'ON_DEVICE' | 'IN_CLOUD',
  extracted: boolean,
): string {
  if (source === 'ON_DEVICE') {
    return extracted
      ? 'Verification still running — usually a few more minutes on-device.'
      : 'Extraction on this device usually takes a few minutes — the fact sheet appears as soon as it’s ready.';
  }
  return extracted
    ? 'Verification still running — usually under a minute more.'
    : 'Extraction usually takes under a minute — the fact sheet appears as soon as it’s ready.';
}
