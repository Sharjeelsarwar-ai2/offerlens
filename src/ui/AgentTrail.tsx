import { useEffect, useState } from 'react';
import {
  BookOpenText,
  Check,
  GitCompareArrows,
  ListChecks,
  Loader2,
  MessageCircleQuestion,
  ScanSearch,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AgentEvent, AgentStatus } from '../ai/activity';

/**
 * "Agents at work" — the live activity panel. Dark console panel:
 * one row per step the run really ran, in order. The working row is
 * unmistakable (pulsing dot, highlighted row, LIVE badge). Queued
 * rows are the plan, not activity — they say "Waiting…". The panel
 * stays after the run as the activity trail.
 */

function iconFor(id: string) {
  if (id.startsWith('extractor')) return ScanSearch;
  if (id.startsWith('verifier')) return ShieldCheck;
  if (id.startsWith('risk')) return ListChecks;
  if (id.startsWith('comparison')) return GitCompareArrows;
  if (id.startsWith('qa-lookup')) return ListChecks;
  if (id.startsWith('qa')) return MessageCircleQuestion;
  if (id.startsWith('deepdive')) return BookOpenText;
  return ListChecks;
}

function formatElapsed(event: AgentEvent, now: number): string {
  if (event.startedAt === null) return '—';
  const end = event.finishedAt ?? now;
  return `${((end - event.startedAt) / 1000).toFixed(1)}s`;
}

function StatusDot({ status }: { status: AgentStatus }) {
  if (status === 'working') {
    return (
      <span className="relative flex h-3 w-3 shrink-0" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full bg-teal" />
        <span className="relative inline-flex h-3 w-3 rounded-full bg-teal" />
      </span>
    );
  }
  if (status === 'done') {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal text-ink-deep" aria-hidden="true">
        <Check size={12} strokeWidth={3} />
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-danger text-white" aria-hidden="true">
        <X size={12} strokeWidth={3} />
      </span>
    );
  }
  return (
    <span className="h-3 w-3 shrink-0 rounded-full border-2 border-fog/50" aria-hidden="true" />
  );
}

export interface AgentTrailProps {
  events: AgentEvent[];
  /** Compact rows (Compare / side panels). */
  compact?: boolean;
}

export default function AgentTrail({ events, compact = false }: AgentTrailProps) {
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
    <section
      className="overflow-hidden rounded-xl bg-ink-deep text-on-dark ring-1 ring-white/10"
      aria-label="Agents at work"
    >
      <p role="status" aria-atomic="true" className="sr-only">
        {statusText}
      </p>
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
        <p className="font-mono text-xs font-semibold tracking-[0.18em] text-fog uppercase">
          Agents at work
        </p>
        {anyWorking ? (
          <span className="flex items-center gap-1.5 rounded-full bg-teal/15 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-widest text-teal uppercase">
            <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-teal" aria-hidden="true" />
            Live
          </span>
        ) : allDone ? (
          <span className="rounded-full bg-teal/15 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-widest text-teal uppercase">
            Done
          </span>
        ) : (
          <span className="rounded-full bg-surface/10 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-widest text-fog uppercase">
            Queued
          </span>
        )}
      </div>

      <ul className="divide-y divide-white/10">
        {events.map((event) => {
          const Icon = iconFor(event.id);
          const working = event.status === 'working';
          return (
            <li
              key={event.id}
              className={`flex gap-3 px-4 py-3 sm:px-5 ${working ? 'bg-teal/10' : ''}`}
            >
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center">
                <StatusDot status={event.status} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <p className="flex items-center gap-1.5 font-semibold text-on-dark">
                    <Icon size={15} className="text-teal" aria-hidden="true" />
                    {event.name}
                  </p>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold tracking-widest uppercase ${
                      event.kind === 'agent' ? 'bg-teal/15 text-teal' : 'bg-surface/10 text-fog'
                    }`}
                  >
                    {event.kind === 'agent' ? 'Agent' : 'Rules · no AI'}
                  </span>
                  {working && (
                    <span className="flex items-center gap-1 font-mono text-[11px] font-semibold tracking-widest text-teal uppercase">
                      <Loader2 size={12} className="animate-spin" aria-hidden="true" />
                      Working
                    </span>
                  )}
                </div>
                {!compact && (
                  <p className="mt-0.5 text-xs text-fog">{event.detail}</p>
                )}
                <p className="mt-1 font-mono text-xs leading-relaxed break-words text-on-dark/85 [overflow-wrap:anywhere]">
                  {working ? event.activity : (event.result ?? event.activity)}
                </p>
              </div>
              <span className="shrink-0 font-mono text-xs text-fog tabular-nums">
                {formatElapsed(event, now)}
              </span>
            </li>
          );
        })}
      </ul>

      <p className="border-t border-white/10 px-4 py-2.5 font-mono text-[11px] leading-relaxed text-fog sm:px-5">
        Every fact is checked against the letter’s exact words before it is shown.
      </p>
    </section>
  );
}
