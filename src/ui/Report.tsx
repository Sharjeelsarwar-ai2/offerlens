import type { ReactNode } from 'react';

/**
 * The report language — one coherent document grammar shared by the
 * Comparison Report, the Dashboard, History and Privacy (28 Nov
 * 2026, full-app redesign). A report is a document, not a dashboard
 * grid: a card with a quiet header strip (traffic-light dots, mono
 * kicker, serif title, date), a meta line, an export row, then
 * sections as cards with a coloured left border and serif headings.
 * Calm serif+sans type, generous whitespace, teal-forward palette.
 * Related to the research agent's report idea, not a copy of it:
 * OfferLens's own proportions, its own teal, no sidebar clone.
 */

export function formatReportDate(date: Date = new Date()): string {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** The three document dots in a report header strip — a quiet nod
    to a document window, never a gimmick. */
export function DocDots() {
  return (
    <span className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
      <span className="h-2.5 w-2.5 rounded-full bg-danger/60" />
      <span className="h-2.5 w-2.5 rounded-full bg-amber/70" />
      <span className="h-2.5 w-2.5 rounded-full bg-teal/70" />
    </span>
  );
}

export function Kicker({ children }: { children: ReactNode }) {
  return (
    <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">{children}</p>
  );
}

/**
 * The report card: header strip (dots + kicker + serif title +
 * date), meta line, optional export row, then the body. The header
 * strip is tinted teal at 5% — the paper stays paper.
 */
export function ReportCard({
  kicker,
  title,
  date,
  meta,
  actions,
  children,
}: {
  kicker: string;
  title: string;
  date?: string;
  meta?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <article className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
      <header className="border-b border-line bg-accent/5 px-5 py-4 sm:px-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <DocDots />
              <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-accent-text uppercase">
                {kicker}
              </p>
            </div>
            <h2 className="mt-2 font-display text-2xl leading-tight font-bold tracking-tight sm:text-3xl">
              {title}
            </h2>
          </div>
          {date && <p className="shrink-0 pt-1 text-sm text-muted">{date}</p>}
        </div>
        {meta && <p className="mt-2 text-sm text-muted">{meta}</p>}
        {actions && <div className="no-print mt-3 flex flex-wrap gap-2">{actions}</div>}
      </header>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </article>
  );
}

export type SectionAccent = 'teal' | 'amber' | 'danger' | 'muted';

const SECTION_BORDER: Record<SectionAccent, string> = {
  teal: 'border-l-accent',
  amber: 'border-l-amber',
  danger: 'border-l-danger',
  muted: 'border-l-line',
};

/**
 * One section of a report: a card with a coloured left border, a
 * serif heading, and prose underneath. The border colour carries
 * the meaning (teal = the answer, amber = check this, danger =
 * the risk) so the heading never needs a coloured badge to shout.
 */
export function ReportSection({
  title,
  accent = 'teal',
  children,
}: {
  title: string;
  accent?: SectionAccent;
  children: ReactNode;
}) {
  return (
    <section className={`rounded-lg border border-line border-l-4 bg-surface p-5 ${SECTION_BORDER[accent]}`}>
      <h3 className="font-display text-xl font-bold tracking-tight">{title}</h3>
      <div className="mt-2">{children}</div>
    </section>
  );
}

/** A quiet pill export button — every export on this row works. */
export function ExportButton({
  onClick,
  children,
  disabled,
}: {
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-2 text-sm font-medium hover:border-accent-text disabled:opacity-50"
    >
      {children}
    </button>
  );
}
