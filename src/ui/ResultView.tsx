import { useState, type ReactNode } from 'react';
import { Check, Copy, Printer } from 'lucide-react';
import { FIELD_NAMES, type ExtractedFacts, type FieldName, type FieldStatus } from '../ai/extract';
import { explainFlag } from '../agents/deepdive';
import { deepDiveStep, AgentTrail } from '../ai/activity';
import type { AgentEvent } from '../ai/activity';
import AgentTrailPanel from './AgentTrail';
import type { RiskFlag } from '../core/rubric';
import type { VerificationSummary } from '../agents/verify';

/**
 * Step 6 — the results screen, shared by the live Analyse page and
 * the saved History detail. Three stacked sections, in reading
 * order: (1) fact sheet — value (or "Not specified"), exact evidence
 * quote underneath, status stamp; (2) flags — grouped by severity,
 * quote under each, cloud button on High flags only; (3) questions
 * to ask — with a Copy button, plus the fixed disclaimer.
 * Only verified / corrected facts are shown as facts; unverified and
 * needs_review rows appear under "Check this" with the reason.
 */

export const FIELD_LABELS: Record<FieldName, string> = {
  role: 'Role',
  company: 'Company',
  type: 'Offer type',
  pay_amount: 'Pay',
  pay_period: 'Pay period',
  is_unpaid: 'Unpaid',
  start_date: 'Start date',
  duration: 'Duration',
  hours_per_week: 'Hours per week',
  location: 'Location',
  certificate_promised: 'Certificate',
  fee_or_deposit_mentioned: 'Fee or deposit',
  notice_period: 'Notice period',
  termination_clause: 'Termination',
  bond_or_buyout: 'Bond / buyout',
  ip_ownership_clause: 'IP ownership',
  non_compete_clause: 'Non-compete',
};

const STATUS_BADGE: Record<FieldStatus, { label: string; className: string }> = {
  verified: { label: 'Verified', className: 'border border-accent bg-accent/10 text-accent-text' },
  corrected: { label: 'Corrected', className: 'border border-accent bg-accent/10 text-accent-text' },
  unverified: { label: 'Check this', className: 'border border-amber-ink/50 bg-amber/15 text-amber-ink' },
  needs_review: { label: 'Needs review', className: 'border border-amber-ink/50 bg-amber/15 text-amber-ink' },
};

export function formatValue(field: FieldName, value: unknown): string {
  if (value === null || value === undefined) return 'Not specified';
  if (field === 'pay_amount' && typeof value === 'number') return `Rs ${value.toLocaleString('en-US')}`;
  if (field === 'hours_per_week' && typeof value === 'number') return `${value} hours`;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

export interface ResultViewProps {
  facts: ExtractedFacts;
  flags: RiskFlag[];
  questions: string[];
  ranWhere: 'on-device' | 'cloud';
  modelUsed?: string;
  durationMs?: number;
  summary?: VerificationSummary;
  reasons?: Partial<Record<FieldName, string>>;
  dateLabel?: string;
  /** Extra actions rendered under the header (e.g. Save to history). */
  actions?: ReactNode;
}

export default function ResultView({
  facts,
  flags,
  questions,
  ranWhere,
  modelUsed,
  durationMs,
  summary,
  reasons,
  dateLabel,
  actions,
}: ResultViewProps) {
  const [deepDive, setDeepDive] = useState<Record<string, { text?: string; loading?: boolean; error?: string }>>({});
  const [deepDiveEvents, setDeepDiveEvents] = useState<Record<string, AgentEvent[]>>({});
  const [copied, setCopied] = useState(false);

  const highFlags = flags.filter((f) => f.severity === 'high');
  const mediumFlags = flags.filter((f) => f.severity === 'medium');
  const lowFlags = flags.filter((f) => f.severity === 'low');
  const checkThis = FIELD_NAMES.filter(
    (name) => facts[name].status === 'unverified' && facts[name].value !== null,
  );

  async function handleDeepDive(flag: RiskFlag) {
    const trail = new AgentTrail();
    const step = deepDiveStep();
    trail.queue(step);
    trail.start(step.id, 'Explaining this clause in plain words…');
    setDeepDiveEvents((prev) => ({ ...prev, [flag.rule]: trail.snapshot() }));
    setDeepDive((prev) => ({ ...prev, [flag.rule]: { loading: true } }));
    try {
      const text = await explainFlag(flag, facts);
      trail.finish(step.id, 'Explained in plain words — not legal advice.');
      setDeepDiveEvents((prev) => ({ ...prev, [flag.rule]: trail.snapshot() }));
      setDeepDive((prev) => ({ ...prev, [flag.rule]: { text } }));
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      trail.fail(step.id, message);
      setDeepDiveEvents((prev) => ({ ...prev, [flag.rule]: trail.snapshot() }));
      setDeepDive((prev) => ({
        ...prev,
        [flag.rule]: { error: 'Cloud is unavailable right now — the flag and quote above still stand.' },
      }));
    }
  }

  async function copyQuestions() {
    try {
      await navigator.clipboard.writeText(questions.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable — the list is still on screen to copy by hand.
    }
  }

  const flagGroup = (title: string, group: RiskFlag[]) => {
    if (group.length === 0) return null;
    return (
      <div className="mt-5">
        <h3 className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">{title}</h3>
        <ul className="mt-2 space-y-3">
          {group.map((flag) => (
            <li key={flag.rule} className="rounded-lg border border-line bg-surface p-4">
              <p className="font-medium">{flag.rule}</p>
              <p className="mt-1 border-l-2 border-amber/60 pl-3 font-mono text-[13px] leading-relaxed text-ink-soft">
                {flag.quote ? `"${flag.quote}"` : 'Not stated in the letter'}
              </p>
              <p className="mt-2 text-sm text-ink-soft">Ask HR: {flag.question}</p>
              {flag.severity === 'high' && (
                <div className="mt-3">
                  {deepDiveEvents[flag.rule]?.length ? (
                    <div className="mb-3">
                      <AgentTrailPanel events={deepDiveEvents[flag.rule]} compact />
                    </div>
                  ) : null}
                  {deepDive[flag.rule]?.text ? (
                    <div className="rounded-md border border-line bg-bg p-3 text-sm">
                      <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
                        Deep-dive agent — plain-language explanation
                      </p>
                      <p className="mt-2 whitespace-pre-line text-ink-soft">{deepDive[flag.rule]?.text}</p>
                    </div>
                  ) : deepDive[flag.rule]?.error ? (
                    <p className="text-sm text-muted">{deepDive[flag.rule]?.error}</p>
                  ) : (
                    <button
                      type="button"
                      disabled={deepDive[flag.rule]?.loading}
                      onClick={() => void handleDeepDive(flag)}
                      className="rounded-full border border-line bg-surface px-3 py-2.5 text-sm hover:border-accent-text disabled:opacity-50"
                    >
                      {deepDive[flag.rule]?.loading ? 'Deep-dive agent is working…' : 'Ask the Deep-dive agent — sends only this clause and the facts'}
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-accent/10 px-2.5 py-0.5 font-medium text-accent-text">
          {ranWhere === 'on-device' ? 'On device' : 'Cloud'}
        </span>
        {modelUsed && <span className="font-mono text-xs text-muted">{modelUsed}</span>}
        {typeof durationMs === 'number' && <span className="text-muted">· {(durationMs / 1000).toFixed(1)}s</span>}
        {dateLabel && <span className="text-muted">· {dateLabel}</span>}
        {summary?.quoteCheckedOnly && (
          <span className="rounded-full bg-amber/15 px-2.5 py-0.5 font-medium text-amber-ink">Quote-checked only</span>
        )}
      </div>

      {summary && (
        <p className="mt-3 text-sm text-ink-soft">
          Verification: {summary.verified} verified
          {summary.corrected > 0 ? ` · ${summary.corrected} corrected` : ''}
          {summary.notStated > 0 ? ` · ${summary.notStated} not stated` : ''}
          {summary.unverified > 0 ? ` · ${summary.unverified} could not be confirmed` : ''}
          {summary.needsReview > 0 ? ` · ${summary.needsReview} need review` : ''}
          {summary.quoteCheckedOnly ? ' — the second model pass did not run, so these are quote-checked only.' : '.'}
        </p>
      )}

      {actions && <div className="mt-4">{actions}</div>}

      <p className="mt-10 font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
        The fact sheet
      </p>
      <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">What the letter actually says</h2>
      <dl className="mt-4 divide-y divide-line rounded-lg border border-line bg-surface">
        {FIELD_NAMES.map((name) => {
          const field = facts[name];
          const badge = STATUS_BADGE[field.status];
          return (
            <div key={name} className="px-4 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <dt className="text-sm text-muted">{FIELD_LABELS[name]}</dt>
                <dd className="text-right">
                  <span className="text-base font-medium">{formatValue(name, field.value)}</span>{' '}
                  <span className={`ml-1 rounded-sm px-2 py-0.5 font-mono text-[11px] font-bold tracking-wider uppercase ${badge.className}`}>
                    {badge.label}
                  </span>
                </dd>
              </div>
              {field.status === 'needs_review' ? (
                <div className="mt-2 space-y-2">
                  <p className="text-sm text-muted">Conflicting values found — none chosen:</p>
                  {field.candidates.map((c, i) => (
                    <p key={i} className="border-l-2 border-amber/60 pl-3 font-mono text-[13px] leading-relaxed text-ink-soft">
                      <span className="font-medium text-ink">{formatValue(name, c.value)}</span>
                      {c.evidence ? <span> — “{c.evidence}”</span> : null}
                    </p>
                  ))}
                </div>
              ) : field.evidence ? (
                <p className="mt-1 border-l-2 border-line pl-3 font-mono text-[13px] leading-relaxed text-ink-soft">“{field.evidence}”</p>
              ) : null}
              {field.status === 'unverified' && reasons?.[name] && (
                <p className="mt-1 text-sm text-muted">Why: {reasons[name]}</p>
              )}
            </div>
          );
        })}
      </dl>

      {checkThis.length > 0 && (
        <div className="mt-6 rounded-lg border border-amber/60 bg-amber/10 p-4">
          <h3 className="font-medium">Check this</h3>
          <p className="mt-1 text-sm text-ink-soft">
            These values could not be confirmed against the letter, so they are not counted as facts:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">
            {checkThis.map((name) => (
              <li key={name}>
                {FIELD_LABELS[name]}
                {reasons?.[name] ? ` — ${reasons[name]}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-10 font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
        Risk flags {flags.length > 0 ? `(${flags.length})` : ''}
      </p>
      <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">What to watch before you sign</h2>
      {flags.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">No flags — nothing in this letter tripped the rubric.</p>
      ) : (
        <>
          {flagGroup('Check first', highFlags)}
          {flagGroup('Worth asking', mediumFlags)}
          {flagGroup('For your records', lowFlags)}
        </>
      )}

      <p className="mt-10 font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
        Questions to ask HR
      </p>
      <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">Take these to HR</h2>
      {questions.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">No questions — the letter states everything the rubric checks.</p>
      ) : (
        <>
          <ol className="mt-4 list-decimal space-y-2 pl-5">
            {questions.map((q) => (
              <li key={q} className="text-ink-soft">{q}</li>
            ))}
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copyQuestions()}
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-2.5 text-sm hover:border-accent-text"
            >
              {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy questions'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-2.5 text-sm hover:border-accent-text"
            >
              <Printer size={15} aria-hidden="true" />
              Print / Save as PDF
            </button>
          </div>
        </>
      )}

      <p className="mt-8 text-sm text-muted">
        OfferLens explains letters; it is not legal advice.
      </p>
    </div>
  );
}
