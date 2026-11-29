import type { AgentStatus } from '../ai/activity';

/**
 * The folded rail's status language, kept in a plain .ts file so
 * the tests can import it without JSX. Done = green. Working =
 * teal. Failed = red. Queued = dim.
 *
 * Done green (#16a34a) is deliberately not teal: green means
 * "finished" here, teal means "working".
 */

/** The circle for an agent in the folded strip, by its status. */
export function foldedCircleClass(status: AgentStatus): string {
  if (status === 'done') return 'bg-[#16a34a] text-white';
  if (status === 'working') return 'bg-teal text-ink-deep ring-2 ring-teal/40';
  if (status === 'failed') return 'bg-danger text-white';
  return 'bg-white/10 text-white/50';
}

/** The line segment below an agent: the path already travelled. */
export function foldedSegmentClass(status: AgentStatus): string {
  if (status === 'done') return 'bg-[#16a34a]';
  if (status === 'working') return 'bg-teal';
  if (status === 'failed') return 'bg-danger';
  return 'bg-white/15';
}
