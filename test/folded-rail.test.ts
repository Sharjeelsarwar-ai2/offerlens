/**
 * Folded-rail pure-function tests — no network, no model, no database.
 * Run: npx jiti test/folded-rail.test.ts
 * Covers the folded strip's status language: a done agent's circle
 * is green (never teal), a working one is teal, a queued one is dim,
 * and the progress line below an agent shows the path already
 * travelled in the same colours.
 */
import { foldedCircleClass, foldedSegmentClass } from '../src/ui/foldedRailClasses';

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
function ok(cond: boolean, label = ''): void {
  if (!cond) throw new Error(label || 'expected truthy value');
}
function eq<T>(actual: T, expected: T, label = ''): void {
  if (actual !== expected) {
    throw new Error(`${label ? `${label}: ` : ''}expected ${String(expected)}, got ${String(actual)}`);
  }
}

test('done: the circle is green, not teal', () => {
  const cls = foldedCircleClass('done');
  ok(cls.includes('bg-[#16a34a]'), 'done circle is green');
  ok(!cls.includes('bg-teal'), 'done circle is not teal');
});

test('working: the circle is teal', () => {
  const cls = foldedCircleClass('working');
  ok(cls.includes('bg-teal'), 'working circle is teal');
  ok(!cls.includes('bg-[#16a34a]'), 'working circle is not green');
});

test('queued: the circle is dim, neither green nor teal', () => {
  const cls = foldedCircleClass('queued');
  ok(cls.includes('bg-white/10'), 'queued circle is dim');
  ok(!cls.includes('bg-teal') && !cls.includes('bg-[#16a34a]'), 'queued circle has no status colour');
});

test('failed: the circle is red', () => {
  ok(foldedCircleClass('failed').includes('bg-danger'), 'failed circle is red');
});

test('the line below a done agent is green', () => {
  eq(foldedSegmentClass('done'), 'bg-[#16a34a]');
});

test('the line below a working agent is teal', () => {
  eq(foldedSegmentClass('working'), 'bg-teal');
});

test('the line below a queued agent is dim', () => {
  eq(foldedSegmentClass('queued'), 'bg-white/15');
});

test('the line below a failed agent is red', () => {
  eq(foldedSegmentClass('failed'), 'bg-danger');
});

await Promise.all(pending);
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
