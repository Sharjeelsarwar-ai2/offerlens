import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  PanelRightClose,
  X,
} from 'lucide-react';
import type { AgentEvent } from '../ai/activity';
import { iconElement, statusLabel } from './agentShared';

/**
 * "Agents at work" — the live activity panel, built to the
 * reference mockup (29 Nov 2026): one white card per agent with
 * a solid coloured icon circle, name, kind pill, status and
 * elapsed time, and an activity summary strip (completed /
 * running / waiting, all counted from the real trail — never
 * invented) above the cards. The rail column behind the cards is
 * the dark ink-deep of the original panel, so the white cards
 * stand out against it. The working card is unmistakable (teal
 * tint, pulsing dot). Queued cards are the plan, not activity —
 * they say "Waiting". The panel stays after the run as the
 * activity trail.
 *
 * Icon-circle colours are the mockup's own: Extractor green,
 * Verifier blue, Risk check orange, Comparison purple, Q&A teal,
 * Deep-dive purple; checks are always orange. The chevron on a
 * card folds that card's detail lines; compact trails (deep-dive,
 * Q&A, Compare) have no chevron and always show the activity line.
 */

/** Solid icon-circle colour, measured from the reference mockup. */
function circleClassFor(event: AgentEvent): string {
  if (event.kind === 'check') return 'bg-[#fdaa3e]';
  if (event.id.startsWith('extractor')) return 'bg-[#038d6c]';
  if (event.id.startsWith('verifier')) return 'bg-[#0d88fb]';
  if (event.id.startsWith('comparison')) return 'bg-[#824bf1]';
  if (event.id.startsWith('qa')) return 'bg-[#04c0b7]';
  if (event.id.startsWith('deepdive')) return 'bg-[#7d39c9]';
  return 'bg-[#04c0b7]';
}

function formatElapsed(event: AgentEvent, now: number): string {
  if (event.startedAt === null) return '—';
  const end = event.finishedAt ?? now;
  return `${((end - event.startedAt) / 1000).toFixed(1)}s`;
}

export interface AgentTrailProps {
  events: AgentEvent[];
  /** Compact rows (Compare / side panels). */
  compact?: boolean;
  /** Collapse the rail to its folded strip (full rail only). */
  onFold?: () => void;
}

function AgentCard({ event, now, compact }: { event: AgentEvent; now: number; compact: boolean }) {
  const [expanded, setExpanded] = useState(true);
  const working = event.status === 'working';
  return (
    <li
      className={`rounded-xl border p-2.5 shadow-sm ${
        working ? 'border-teal/50 bg-teal/[0.06]' : 'border-line bg-surface'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ${circleClassFor(event)}`}
          aria-hidden="true"
        >
          {iconElement(event.id)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-ink">{event.name}</p>
          <span
            className={`mt-1 inline-block rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tracking-widest whitespace-nowrap uppercase ${
              event.kind === 'agent' ? 'bg-teal/15 text-accent-text' : 'bg-amber/10 text-amber-ink'
            }`}
          >
            {event.kind === 'agent' ? 'Agent' : 'Rules · no AI'}
          </span>
          {expanded && !compact && (
            <p className="mt-1 text-xs text-muted">{event.detail}</p>
          )}
          {expanded && (
            <p className="mt-1 flex items-baseline justify-between gap-3 font-mono text-xs leading-relaxed break-words text-ink-soft [overflow-wrap:anywhere]">
              <span className="min-w-0 flex-1">
                {working ? event.activity : (event.result ?? event.activity)}
              </span>
              <span className="shrink-0 text-muted tabular-nums">{formatElapsed(event, now)}</span>
            </p>
          )}
        </div>
        <span className="flex shrink-0 items-start gap-1">
          <span
            className={`flex items-center gap-1.5 pt-0.5 text-xs font-medium whitespace-nowrap ${
              event.status === 'failed'
                ? 'text-danger'
                : event.status === 'queued'
                  ? 'text-muted'
                  : 'text-accent-text'
            }`}
          >
            {working ? (
              <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-teal" aria-hidden="true" />
            ) : event.status === 'queued' ? (
              <Clock size={13} aria-hidden="true" />
            ) : null}
            {statusLabel(event.status)}
          </span>
          {!compact && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              aria-label={expanded ? `Collapse ${event.name}` : `Expand ${event.name}`}
              className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-line/60 hover:text-ink"
            >
              <ChevronDown
                size={15}
                className={`transition-transform duration-200 ${expanded ? '' : 'rotate-180'}`}
                aria-hidden="true"
              />
            </button>
          )}
        </span>
      </div>
    </li>
  );
}

export default function AgentTrail({ events, compact = false, onFold }: AgentTrailProps) {
  const anyWorking = events.some((e) => e.status === 'working');
  const allDone = events.length > 0 && events.every((e) => e.status === 'done');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!anyWorking) return;
    const timer = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(timer);
  }, [anyWorking]);

  if (events.length === 0) return null;

  // One atomic status message for screen readers, changing only when a
  // step starts, finishes or fails — never on every activity-line
  // update, so the panel does not chatter.
  const doneCount = events.filter((e) => e.status === 'done').length;
  const workingCount = events.filter((e) => e.status === 'working').length;
  const waitingCount = events.filter((e) => e.status === 'queued').length;
  const failedCount = events.filter((e) => e.status === 'failed').length;
  const workingEvent = events.find((e) => e.status === 'working');
  const failedEvent = events.find((e) => e.status === 'failed');
  const statusText = failedEvent
    ? `${failedEvent.name} failed. ${doneCount} of ${events.length} steps done.`
    : workingEvent
      ? `${workingEvent.name} working. ${doneCount} of ${events.length} steps done.`
      : allDone
        ? `All ${events.length} steps done.`
        : `${events.length} steps queued.`;

  return (
    <section aria-label="Agents at work" className="rail-fade-in text-ink">
      <p role="status" aria-atomic="true" className="sr-only">
        {statusText}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-3">
        <p className="text-[15px] font-bold tracking-tight text-white">Agents at Work</p>
        <span className="flex items-center gap-1.5">
          <span className="rounded-full bg-white/15 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-widest whitespace-nowrap text-white uppercase">
            {events.length} agent{events.length === 1 ? '' : 's'}
          </span>
          {anyWorking ? (
            <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-widest whitespace-nowrap text-white uppercase">
              <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-teal" aria-hidden="true" />
              Live
            </span>
          ) : allDone ? (
            <span className="rounded-full bg-white/15 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-widest whitespace-nowrap text-white uppercase">
              Done
            </span>
          ) : (
            <span className="rounded-full bg-white/10 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-widest whitespace-nowrap text-white/70 uppercase">
              Queued
            </span>
          )}
          {!compact && onFold && (
            <button
              type="button"
              onClick={onFold}
              aria-label="Collapse agents panel"
              title="Collapse agents panel"
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition-colors duration-200 hover:bg-white/20 lg:flex"
            >
              <PanelRightClose size={16} aria-hidden="true" />
            </button>
          )}
        </span>
      </div>

      {/* Activity summary — full rail only: completed / running /
          waiting counted from the real trail, in one obvious card. */}
      {!compact && (
        <div className="px-3 pt-3">
          <div className="rounded-xl border border-line bg-surface px-4 py-3 shadow-sm">
            <div className="flex items-center divide-x divide-line">
              <div className="flex min-w-0 flex-1 items-center gap-1.5 pr-2">
                <CheckCircle2 size={14} className="shrink-0 text-accent-text" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-ink tabular-nums">
                    {doneCount}/{events.length}
                  </p>
                  <p className="font-mono text-[9px] tracking-[0.1em] whitespace-nowrap text-muted uppercase">Completed</p>
                </div>
              </div>
              <div className="flex min-w-0 flex-1 items-center gap-1.5 px-2">
                <Clock size={14} className="shrink-0 text-accent-text" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-ink tabular-nums">{workingCount}</p>
                  <p className="font-mono text-[9px] tracking-[0.1em] whitespace-nowrap text-muted uppercase">Running</p>
                </div>
              </div>
              <div className="flex min-w-0 flex-1 items-center gap-1.5 pl-2">
                <Clock size={14} className="shrink-0 text-accent-text" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-ink tabular-nums">{waitingCount}</p>
                  <p className="font-mono text-[9px] tracking-[0.1em] whitespace-nowrap text-muted uppercase">Waiting</p>
                </div>
              </div>
              {failedCount > 0 && (
                <div className="flex min-w-0 flex-1 items-center gap-1.5 pl-2">
                  <X size={14} className="shrink-0 text-danger" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-danger tabular-nums">{failedCount}</p>
                    <p className="font-mono text-[9px] tracking-[0.1em] whitespace-nowrap text-danger/80 uppercase">Failed</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ul className="space-y-3 px-3 pt-3 pb-4">
        {events.map((event) => (
          <AgentCard key={event.id} event={event} now={now} compact={compact} />
        ))}
      </ul>

      <div className="px-3 pb-4">
        <p className="rounded-xl border border-line bg-surface p-3.5 text-sm leading-relaxed text-ink-soft shadow-sm">
          Every fact is checked against the letter’s exact words before it is shown.
        </p>
      </div>
    </section>
  );
}
