import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { computeAnalytics, listAnalyses, EMPTY_ANALYTICS, type RiskAnalytics, type SavedAnalysis } from '../db/analyses';

/**
 * Step 13 — Personal Dashboard. Quick access first ("New analysis"),
 * then the six analytics counts over the user's own saved rows, then
 * the latest 5 saved rows. A user with nothing saved sees zeros and
 * the empty-state prompt, never sample numbers.
 */
export default function Dashboard() {
  const [rows, setRows] = useState<SavedAnalysis[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
  }, []);

  const analytics: RiskAnalytics = rows ? computeAnalytics(rows) : EMPTY_ANALYTICS;
  const tiles = [
    { label: 'Total offers analysed', value: analytics.totalOffers },
    { label: 'High-risk flags', value: analytics.highRiskFlags },
    { label: 'Medium-risk flags', value: analytics.mediumRiskFlags },
    { label: 'Salary missing', value: analytics.salaryMissing },
    { label: 'Unpaid internships', value: analytics.unpaidInternships },
    { label: 'Certificate missing', value: analytics.certificateMissing },
  ];
  const recent = rows ? rows.slice(0, 5) : [];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
            Your saved analyses
          </p>
          <h1 className="mt-1 font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">Your dashboard</h1>
        </div>
        <Link
          to="/"
          className="flex items-center gap-1.5 rounded-lg bg-action px-4 py-2.5 font-medium text-ink-deep hover:bg-action-hover"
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

      <p className="mt-8 font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
        Risk summary — across your saved analyses
      </p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-lg border border-line bg-surface p-4">
            <p className="font-display text-4xl font-bold tracking-tight">{rows === null ? '—' : tile.value}</p>
            <p className="mt-1 text-sm text-muted">{tile.label}</p>
          </div>
        ))}
      </div>

      <p className="mt-10 font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
        Recent analyses
      </p>
      <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">Latest first</h2>
      {rows === null && !error && <p className="mt-3 text-muted">Loading…</p>}
      {rows !== null && rows.length === 0 && (
        <div className="mt-3 rounded-lg border border-line bg-surface p-6 text-center">
          <p className="text-ink-soft">No saved analyses yet — run your first analysis.</p>
          <Link
            to="/"
            className="mt-3 inline-block rounded-lg bg-action px-4 py-2.5 font-medium text-ink-deep hover:bg-action-hover"
          >
            Analyse a letter
          </Link>
        </div>
      )}
      {recent.length > 0 && (
        <ul className="mt-3 space-y-3">
          {recent.map((row) => {
            const high = row.flags.filter((f) => f.severity === 'high').length;
            const medium = row.flags.filter((f) => f.severity === 'medium').length;
            const date = new Date(row.created_at).toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
            return (
              <li key={row.id} className="rounded-lg border border-line bg-surface">
                <Link to={`/history/${row.id}`} className="block p-4 hover:bg-bg">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-medium">
                      {row.company ?? 'Not stated'}
                      {row.role_title ? ` — ${row.role_title}` : ''}
                    </p>
                    <p className="text-sm text-muted">{date}</p>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {high} check first · {medium} worth asking
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {rows !== null && rows.length > 5 && (
        <Link to="/history" className="mt-4 inline-block text-sm text-accent-text underline underline-offset-2">
          View all
        </Link>
      )}
    </div>
  );
}
