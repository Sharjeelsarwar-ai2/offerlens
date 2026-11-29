import { useMemo } from 'react';
import AgentTrail from './AgentTrail';
import FoldedRail from './FoldedRail';
import { idlePlanEvents } from '../ai/activity';
import { useAgentActivity } from './AgentActivityContext';

/**
 * The right rail: "Agents at work", always rendered. Idle, it lists
 * every agent by name + role + status, so the team is visible before
 * any run. During a run it shows the live trail the Analyse page
 * publishes; after the run the trail stays as the record.
 * The cards are white and the rail column behind them is the
 * dark ink-deep of the original panel, so the white cards stand
 * out against it — the panel background, the borders and the
 * spaces between cards are all that dark, and nothing else in
 * the panel changed.
 * The rail folds to a 64px strip (like the sidebar): the six agent
 * icons on one vertical progress line, a done agent's circle green.
 */
export interface AgentRailProps {
  railFolded: boolean;
  onFold: () => void;
  onExpand: () => void;
}

export default function AgentRail({ railFolded, onFold, onExpand }: AgentRailProps) {
  const { events } = useAgentActivity();
  const idle = useMemo(() => idlePlanEvents(), []);
  const live = events !== null && events.length > 0;
  const shown = live ? (events as NonNullable<typeof events>) : idle;

  return (
    <div className="space-y-4">
      {railFolded ? (
        <FoldedRail events={shown} onExpand={onExpand} />
      ) : (
        <AgentTrail events={shown} onFold={onFold} />
      )}
      {!railFolded && (
        <div>
          <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-white/50 uppercase">
            Activity
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-white/70">
            {live
              ? 'Showing the latest run — the trail stays here after it finishes.'
              : 'Agents idle — press Analyse to watch the Extractor, Verifier and risk check work through your letter.'}
          </p>
        </div>
      )}
    </div>
  );
}
