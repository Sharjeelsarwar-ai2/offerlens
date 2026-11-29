import {
  BookOpenText,
  GitCompareArrows,
  ListChecks,
  MessageCircleQuestion,
  ScanSearch,
  ShieldCheck,
} from 'lucide-react';
import type { AgentStatus } from '../ai/activity';

/**
 * Shared by the full agents trail and the folded rail, so both
 * show the same icons and the same status words. Kept in its own
 * file (not in AgentTrail) so the linter's fast-refresh rule stays
 * quiet — a component file should only export components.
 */

/** The agent's icon, as a ready element (a plain helper, so no component is created during render). */
export function iconElement(id: string) {
  if (id.startsWith('extractor')) return <ScanSearch size={17} />;
  if (id.startsWith('verifier')) return <ShieldCheck size={17} />;
  if (id.startsWith('risk')) return <ListChecks size={17} />;
  if (id.startsWith('comparison')) return <GitCompareArrows size={17} />;
  if (id.startsWith('qa-lookup')) return <ListChecks size={17} />;
  if (id.startsWith('qa')) return <MessageCircleQuestion size={17} />;
  if (id.startsWith('deepdive')) return <BookOpenText size={17} />;
  return <ListChecks size={17} />;
}

/** The agent's status as a short word. */
export function statusLabel(status: AgentStatus): string {
  if (status === 'working') return 'Working';
  if (status === 'done') return 'Done';
  if (status === 'failed') return 'Failed';
  return 'Waiting';
}
