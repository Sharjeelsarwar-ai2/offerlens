import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Plus } from 'lucide-react';
import { computeAnalytics, listAnalyses, EMPTY_ANALYTICS, type RiskAnalytics, type SavedAnalysis } from '../db/analyses';
import { pluralNoun } from '../ui/fieldValue';
import AnalysisRow from '../ui/AnalysisRow';
import { Kicker } from '../ui/Report';

/**
 * Step 13 — Personal Dashboard, redesigned as a report (28 Nov
 * 2026). No stat-card grid: one elegant summary strip carries the
 * real numbers across the user's own saved rows, and the recent
 * analyses read as report rows. A user with nothing saved sees a
 * designed, honest empty state — never a wall of zeros.
 *
 * `initialRows` is a seam for screenshots and tests: when given,
 * the page renders those rows instead of fetching. Production use
 * passes nothing and the page fetches as before.
 */
export default function Dashboard({ initialRows }: { initialRows?: SavedAnalysis[] | null }) {
  const [rows, setRows] = useState<SavedAnalysis[] | null>(initialRows ?? null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialRows !== undefined) return;
    let cancelled = false;
    listAnalyses(100)
      .then((loaded) => {
        if (!cancelled) setRows(loaded);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [initialRows]);

  const analytics: RiskAnalytics = rows ? computeAnalytics(rows) : EMPTY_ANALYTICS;
  const recent = rows ? rows.slice(0, 5) : [];
  const summaryStats = [
    { singular: 'high-risk flag', plural: 'high-risk flags', value: analytics.highRiskFlags, tone: 'text-danger' },
    { singular: 'medium-risk flag', plural: 'medium-risk flags', value: analytics.mediumRiskFlags, tone: 'text-amber-ink' },
    { singular: 'salary missing', plural: 'salary missing', value: analytics.salaryMissing, tone: '' },
    { singular: 'unpaid internship', plural: 'unpaid internships', value: analytics.unpaidInternships, tone: '' },
    { singular: 'certificate missing', plural: 'certificate missing', value: analytics.certificateMissing, tone: '' },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Kicker>Your saved analyses</Kicker>
          <h1 className="mt-1 font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">
            Your offers at a glance
          </h1>
        </div>
        <Link
          to="/"
          className="flex items-center gap-1.5 rounded-full bg-action px-4 py-2.5 font-medium text-white hover:bg-action-hover"
        >
          <Plus size={17} aria-hidden="true" />
          New analysis
        </Link>
      </div>

      {error && (
        <div className="mt-6 rounded-lg border border-amber/60 bg-amber/10 p-4">
          <p className="font-medium">Could not load your dashboard.</p>
          <p className="mt-1 text-sm text-ink-soft">{error}</p>
        </div>
      )}

      {rows === null && !error && <p className="mt-8 text-muted">Loading your dashboard…</p>}

      {rows !== null && rows.length === 0 && (
        <div className="mt-8 rounded-xl border border-line bg-surface p-6 text-center shadow-sm sm:p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent-text ring-1 ring-accent/30">
            <FileText size={22} aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-2xl font-bold tracking-tight">No analyses saved yet</h2>
          <p className="mx-auto mt-2 max-w-md leading-relaxed text-ink-soft">
            Your dashboard fills up as you save analyses. Paste your first letter and OfferLens
            will pull the facts and flag what to ask HR — the summary and the list live here after
            that.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <Link
              to="/"
              className="rounded-full bg-action px-4 py-2.5 font-medium text-white hover:bg-action-hover"
            >
              Analyse a letter
            </Link>
            <Link
              to="/?sample=clean"
              className="rounded-full border border-line bg-surface px-4 py-2.5 font-medium hover:border-accent-text"
            >
              Try a sample letter
            </Link>
          </div>
        </div>
      )}

      {rows !== null && rows.length > 0 && (
        <>
          {/* One summary strip — the real numbers as designed stat
              cells, not plain text: a large serif numeral over a
              small uppercase label, hairline dividers between cells.
              Still one honest strip computed from the real rows —
              never the old six empty boxes. */}
          <ul className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line shadow-lift sm:grid-cols-3 xl:grid-cols-6">
            <li className="bg-surface-raised px-3 py-5 text-center">
              <span className="block font-display text-4xl leading-none font-bold tracking-tight text-accent-text">
                {analytics.totalOffers}
              </span>
              <span className="mt-2 block font-mono text-[11px] leading-relaxed font-semibold tracking-[0.12em] text-muted uppercase">
                {pluralNoun(analytics.totalOffers, 'offer saved', 'offers saved')}
              </span>
            </li>
            {summaryStats.map((stat) => (
              <li key={stat.singular} className="bg-surface-raised px-3 py-5 text-center">
                <span
                  className={`block font-display text-4xl leading-none font-bold tracking-tight ${stat.tone}`}
                >
                  {stat.value}
                </span>
                <span className="mt-2 block font-mono text-[11px] leading-relaxed font-semibold tracking-[0.12em] text-muted uppercase">
                  {pluralNoun(stat.value, stat.singular, stat.plural)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-10">
            <Kicker>Recent analyses</Kicker>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">Latest first</h2>
            <ul className="mt-3 space-y-2.5">
              {recent.map((row) => (
                <AnalysisRow key={row.id} row={row} />
              ))}
            </ul>
            {rows.length > 5 && (
              <Link
                to="/history"
                className="mt-4 inline-block text-sm text-accent-text underline underline-offset-2"
              >
                View all {rows.length} analyses
              </Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}
