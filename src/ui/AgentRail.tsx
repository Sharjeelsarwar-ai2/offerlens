import { useMemo } from 'react';
import AgentTrail from './AgentTrail';
import { idlePlanEvents } from '../ai/activity';
import { useAgentActivity } from './AgentActivityContext';

/**
 * The right rail: "Agents at work", always rendered. Idle, it lists
 * every agent by name + role + status, so the team is visible before
 * any run. During a run it shows the live trail the Analyse page
 * publishes; after the run the trail stays as the record.
 * The panel itself is dark in both modes (ink-deep) — it is the
 * console of the product, and its ring keeps it distinct on a dark
 * page too.
 */
export default function AgentRail() {
  const { events } = useAgentActivity();
  const idle = useMemo(() => idlePlanEvents(), []);
  const live = events !== null && events.length > 0;
  const shown = live ? (events as NonNullable<typeof events>) : idle;

  return (
    <div className="space-y-4">
      <AgentTrail events={shown} />
      <div>
        <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
          Activity
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
          {live
            ? 'Showing the latest run — the trail stays here after it finishes.'
            : 'Agents idle — press Analyse to watch the Extractor, Verifier and risk check work through your letter.'}
        </p>
      </div>
    </div>
  );
}
