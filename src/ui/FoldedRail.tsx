import { PanelRightOpen } from 'lucide-react';
import type { AgentEvent } from '../ai/activity';
import { iconElement, statusLabel } from './agentShared';
import { foldedCircleClass, foldedSegmentClass } from './foldedRailClasses';

/**
 * The folded agents rail: a narrow 64px strip (the rail's folded
 * state, like the sidebar's). The six agent icons sit in a column
 * on one vertical progress line — the line runs from one agent
 * icon to the next, and the segment below an agent shows how far
 * the run has got: green once that agent is done, teal while it
 * is working, dim while it is still queued. A done agent's circle
 * is green; a working one is teal with a pulsing dot; a queued
 * one is dim. Clicking any icon (or the expand button) opens the
 * full rail again. Each icon carries the agent's name and status
 * as its label, so the strip is still readable without the cards.
 */

export interface FoldedRailProps {
  events: AgentEvent[];
  onExpand: () => void;
}

export default function FoldedRail({ events, onExpand }: FoldedRailProps) {
  if (events.length === 0) return null;
  const doneCount = events.filter((e) => e.status === 'done').length;

  return (
    <div className="flex flex-col items-center py-2">
      <button
        type="button"
        onClick={onExpand}
        aria-label="Expand agents panel"
        title="Expand agents panel"
        className="flex h-9 w-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
      >
        <PanelRightOpen size={18} aria-hidden="true" />
      </button>
      <ul className="mt-3 flex flex-col items-center">
        {events.map((event, i) => (
          <li key={event.id} className="flex flex-col items-center">
            <button
              type="button"
              onClick={onExpand}
              title={`${event.name} — ${statusLabel(event.status)}`}
              aria-label={`${event.name} — ${statusLabel(event.status)}. Expand agents panel.`}
              className={`relative flex h-9 w-9 items-center justify-center rounded-full ${foldedCircleClass(event.status)}`}
            >
              {iconElement(event.id)}
              {event.status === 'working' && (
                <span
                  className="absolute -top-0.5 -right-0.5 h-2 w-2 animate-pulse-dot rounded-full bg-white ring-2 ring-ink-deep"
                  aria-hidden="true"
                />
              )}
            </button>
            {i < events.length - 1 && (
              <span
                className={`h-5 w-0.5 rounded-full ${foldedSegmentClass(event.status)}`}
                aria-hidden="true"
              />
            )}
          </li>
        ))}
      </ul>
      <p
        className="mt-3 font-mono text-[10px] text-white/50 tabular-nums"
        aria-label={`${doneCount} of ${events.length} agents done`}
      >
        {doneCount}/{events.length}
      </p>
    </div>
  );
}
