import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Plus } from 'lucide-react';
import { computeAnalytics, listAnalyses, EMPTY_ANALYTICS, type RiskAnalytics, type SavedAnalysis } from '../db/analyses';
import { pluralNoun } from '../ui/fieldValue';
import AnalysisRow from '../ui/AnalysisRow';
import { Kicker } from '../ui/Report';

/**
 * Step 13 — Personal Dashboard, redesigned as a report (28 Nov
 * 2026). The summary is one "Analysis overview" bar chart (29 Nov
 * 2026, from the Figma redesign frame 05): six vertical bars, one
 * per metric, heights proportional to the count, the serif numeral
 * above each bar and the small uppercase label below it. Still one
 * honest chart computed from the real rows — never the old six
 * empty boxes. A user with nothing saved sees a designed, honest
 * empty state — never a wall of zeros.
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
  // The six chart bars, in the Figma order: offers first (teal),
  // then the two flag counts (danger red, amber), then the three
  // neutral counts (ink — flips light in dark mode, so the bars
  // stay readable on the dark raised surface).
  const chartStats = [
    { singular: 'offer saved', plural: 'offers saved', value: analytics.totalOffers, numeral: 'text-accent-text', bar: 'bg-accent' },
    { singular: 'high-risk flag', plural: 'high-risk flags', value: analytics.highRiskFlags, numeral: 'text-danger', bar: 'bg-danger' },
    { singular: 'medium-risk flag', plural: 'medium-risk flags', value: analytics.mediumRiskFlags, numeral: 'text-amber-ink', bar: 'bg-amber' },
    { singular: 'salary missing', plural: 'salary missing', value: analytics.salaryMissing, numeral: '', bar: 'bg-ink' },
    { singular: 'unpaid internship', plural: 'unpaid internships', value: analytics.unpaidInternships, numeral: '', bar: 'bg-ink' },
    { singular: 'certificate missing', plural: 'certificate missing', value: analytics.certificateMissing, numeral: '', bar: 'bg-ink' },
  ];
  // Bar heights are proportional to the tallest count (the 4-flag
  // bar is full height, a 1-count bar a quarter of it), computed
  // in px so the numeral can sit directly on its own bar. A zero
  // count gets a 2px hairline stub so the baseline still reads.
  const maxChartValue = Math.max(...chartStats.map((stat) => stat.value), 1);
  const barHeightPx = (value: number) =>
    value === 0 ? 2 : Math.max(6, Math.round((value / maxChartValue) * 64));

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
          {/* "Analysis overview" — the real numbers as a bar chart:
              each numeral rides its own bar's top (the "4" sits
              high, the "1"s sit low, just above their short bars),
              a small uppercase label below. Same data and labels
              as the strip it replaces. */}
          <section
            aria-label="Analysis overview"
            className="mt-8 rounded-xl border border-line bg-surface-raised px-4 py-5 shadow-lift sm:px-6 sm:py-6"
          >
            <h2 className="font-display text-lg font-bold tracking-tight">Analysis overview</h2>
            <ul className="mt-5 flex items-stretch gap-1">
              {chartStats.map((stat) => (
                <li key={stat.singular} className="flex min-w-0 flex-1 flex-col items-center">
                  {/* Numeral + bar are one bottom-aligned group in a
                      fixed-height area, so the numeral's height
                      follows its bar's top. */}
                  <span className="flex h-24 w-full flex-col items-center justify-end">
                    <span
                      className={`font-display text-xl leading-none font-bold tracking-tight sm:text-2xl ${stat.numeral}`}
                    >
                      {stat.value}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`mt-2 block w-7 rounded-t-sm sm:w-12 ${stat.value === 0 ? 'bg-line' : stat.bar}`}
                      style={{ height: `${barHeightPx(stat.value)}px` }}
                    />
                  </span>
                  <span className="mt-2 text-center font-mono text-[8px] leading-snug font-semibold tracking-[0.02em] text-muted uppercase sm:text-[10px]">
                    {pluralNoun(stat.value, stat.singular, stat.plural)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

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
