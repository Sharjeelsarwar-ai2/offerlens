import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listAnalyses, type SavedAnalysis } from '../db/analyses';

/**
 * Step 12 — Analysis History. List, newest first: company,
 * job / internship, date, flag counts.
 */
export default function History() {
  const [rows, setRows] = useState<SavedAnalysis[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listAnalyses()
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

  return (
    <div>
      <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
        Yours alone
      </p>
      <h1 className="mt-1 font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">Analysis history</h1>
      <p className="mt-3 max-w-xl text-ink-soft">
        Every analysis you save is yours alone. History stores what OfferLens found — facts, flags
        and questions — never the raw letter.
      </p>

      {error && (
        <div className="mt-8 rounded-lg border border-amber/60 bg-amber/10 p-4">
          <p className="font-medium">Could not load your history.</p>
          <p className="mt-1 text-sm text-ink-soft">{error}</p>
        </div>
      )}

      {rows === null && !error && <p className="mt-8 text-muted">Loading your history…</p>}

      {rows !== null && rows.length === 0 && (
        <div className="mt-8 rounded-lg border border-line bg-surface p-6 text-center">
          <p className="text-ink-soft">No saved analyses yet — run your first analysis.</p>
          <Link
            to="/"
            className="mt-3 inline-block rounded-lg bg-action px-4 py-2.5 font-medium text-ink-deep hover:bg-action-hover"
          >
            Analyse a letter
          </Link>
        </div>
      )}

      {rows !== null && rows.length > 0 && (
        <ul className="mt-8 space-y-3">
          {rows.map((row) => {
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
                    {row.offer_type === 'job' ? 'Job' : row.offer_type === 'internship' ? 'Internship' : 'Offer'}
                    {' · '}
                    {high} check first · {medium} worth asking
                    {row.ran_where ? ` · ${row.ran_where === 'on-device' ? 'On device' : 'Cloud'}` : ''}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
