import { Link } from 'react-router-dom';
import {
  Check,
  FileSearch,
  GitCompareArrows,
  Loader2,
  MessageCircleQuestion,
  Scale,
  ScanSearch,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { PipelineOverall } from '../ai/activity';
import { derivePipelineStages, pipelineOverallStatus } from '../ai/activity';
import { useAgentActivity } from './AgentActivityContext';

/**
 * The agentic pipeline, made explicit on the Analyse page — a judge
 * sees it WITHOUT running anything. Three stages, in the order they
 * run (Extractor → Verifier → Risk check), each named with what it
 * does, where it runs, and its live status; then the three agents
 * that work after the fact sheet (Comparison, Q&A, Deep-dive), with
 * where they belong. The stage list is derived from the same
 * activity context as the rail, so the stepper and the rail can
 * never disagree: idle shows the plan, a run shows live status and
 * one-line results, a failure shows the honest error.
 *
 * Research patterns behind this (28 Nov 2026): contract-AI tools
 * (Luminance, Kira, Ironclad, Robin AI, Spellbook) all present the
 * same spine — upload → extract → check against a standard → flag
 * deviations → summary with next actions, every finding traceable
 * to its source clause; document-processing UIs (Alset) use a
 * three-panel spine (input → extraction preview → actions) with a
 * named step list (ingest → classify → extract → validate) and
 * per-step status; the AIDEX case study's one grammar is
 * Configure → Processing (animated step-by-step status) → Results
 * with confidence and citations. This stepper is OfferLens's own
 * version of that spine, in its teal palette.
 */

const STAGE_ICON = {
  extractor: ScanSearch,
  verifier: ShieldCheck,
  risk: Scale,
} as const;

const OVERALL_LABEL: Record<PipelineOverall, string> = {
  ready: 'Ready',
  running: 'Running',
  done: 'Done',
  failed: 'Failed',
};

/** The agents that work after the fact sheet — where they belong.
    Terse by design: the full detail for each agent lives in the
    rail's idle plan, and repeating it here would push Try one
    below the fold. */
const AFTER = [
  {
    id: 'comparison',
    Icon: GitCompareArrows,
    name: 'Comparison agent',
    where: 'Same run as the analysis',
    to: '/compare' as const,
    linkLabel: 'Open Compare',
  },
  {
    id: 'qa',
    Icon: MessageCircleQuestion,
    name: 'Q&A agent',
    where: 'Below the results · Cloud, or on-device lookup',
    to: null,
    linkLabel: null,
  },
  {
    id: 'deepdive',
    Icon: FileSearch,
    name: 'Deep-dive agent',
    where: 'On a flag · Cloud',
    to: null,
    linkLabel: null,
  },
];

export default function PipelineStepper() {
  const { events } = useAgentActivity();
  const stages = derivePipelineStages(events);
  const overall = pipelineOverallStatus(stages);
  const doneCount = stages.filter((s) => s.status === 'done').length;

  return (
    <section
      aria-label="The analysis pipeline"
      className="rounded-lg border border-line bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
          The pipeline — what runs, and where
        </p>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
            overall === 'failed'
              ? 'bg-danger/10 text-danger'
              : overall === 'done'
                ? 'bg-accent/10 text-accent-text'
                : overall === 'running'
                  ? 'bg-accent/10 text-accent-text'
                  : 'border border-line text-muted'
          }`}
        >
          {overall === 'running' && (
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal" aria-hidden="true" />
          )}
          {OVERALL_LABEL[overall]}
          {overall === 'done' ? ` — ${doneCount} of ${stages.length}` : ''}
        </span>
      </div>

      {/* Progress track: how many stages are done. */}
      <div
        className="mt-2 h-1 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuenow={doneCount}
        aria-valuemin={0}
        aria-valuemax={stages.length}
        aria-label="Pipeline progress"
      >
        <div
          className="h-full rounded-full bg-action transition-[width] duration-500 ease-in-out motion-reduce:transition-none"
          style={{ width: `${(doneCount / stages.length) * 100}%` }}
        />
      </div>

      <ol className="mt-3 grid gap-3 sm:grid-cols-3">
        {stages.map((stage) => {
          const Icon = STAGE_ICON[stage.id as keyof typeof STAGE_ICON] ?? ScanSearch;
          return (
            <li
              key={stage.id}
              className="rounded-lg border border-line bg-bg p-3"
              aria-current={stage.status === 'working' ? 'step' : undefined}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                    stage.status === 'done'
                      ? 'bg-action text-white'
                      : stage.status === 'working'
                        ? 'bg-action text-white'
                        : stage.status === 'failed'
                          ? 'bg-danger text-white'
                          : 'border border-line text-muted'
                  }`}
                  aria-hidden="true"
                >
                  {stage.status === 'done' ? (
                    <Check size={15} />
                  ) : stage.status === 'working' ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : stage.status === 'failed' ? (
                    <X size={15} />
                  ) : (
                    stage.index
                  )}
                </span>
                <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium">
                  <Icon size={15} className="shrink-0 text-accent-text" aria-hidden="true" />
                  <span className="truncate">{stage.name}</span>
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted">{stage.detail}</p>
              <p className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[10px] tracking-wide text-muted uppercase">
                  {stage.where}
                </span>
                {stage.isCheck && (
                  <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[10px] tracking-wide text-muted uppercase">
                    No AI
                  </span>
                )}
              </p>
              {/* Live status or result — nothing while queued: the
                  overall "Ready" pill already says so, and the card
                  stays compact. */}
              {stage.status !== 'queued' && (
                <p
                  className={`mt-2 line-clamp-2 text-xs leading-relaxed ${
                    stage.status === 'failed'
                      ? 'text-danger'
                      : stage.status === 'done'
                        ? 'text-accent-text'
                        : 'text-ink'
                  }`}
                >
                  {stage.line ?? ''}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-3 border-t border-line pt-3">
        <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
          After the fact sheet
        </p>
        {/* Terse: name + where it belongs. The full detail for each
            agent lives in the rail's idle plan — repeating it here
            would push Try one below the fold. */}
        <ul className="mt-2 grid gap-2 sm:grid-cols-3">
          {AFTER.map(({ id, Icon, name, where, to, linkLabel }) => (
            <li key={id} className="flex gap-2">
              <Icon size={15} className="mt-0.5 shrink-0 text-accent-text" aria-hidden="true" />
              <p className="min-w-0 text-xs leading-relaxed">
                <span className="text-sm font-medium">{name}</span>
                <span className="text-muted"> — {where}</span>
                {to && linkLabel ? (
                  <>
                    {' · '}
                    <Link to={to} className="font-medium text-accent-text underline underline-offset-2">
                      {linkLabel}
                    </Link>
                  </>
                ) : null}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
