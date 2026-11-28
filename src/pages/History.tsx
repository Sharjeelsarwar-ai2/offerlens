import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { listAnalyses, type SavedAnalysis } from '../db/analyses';
import AnalysisRow from '../ui/AnalysisRow';
import { Kicker } from '../ui/Report';

/**
 * Step 12 — Analysis History. List, newest first, as report rows
 * (28 Nov 2026): serif company + role, date, one honest flag line.
 * The empty state matches the Dashboard's — an invitation, not a
 * blank list. `initialRows` is a seam for screenshots and tests.
 */
export default function History({ initialRows }: { initialRows?: SavedAnalysis[] | null }) {
  const [rows, setRows] = useState<SavedAnalysis[] | null>(initialRows ?? null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialRows !== undefined) return;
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
  }, [initialRows]);

  return (
    <div>
      <Kicker>Yours alone</Kicker>
      <h1 className="mt-1 font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">
        Analysis history
      </h1>
      <p className="mt-3 max-w-xl leading-relaxed text-ink-soft">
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
        <div className="mt-8 rounded-xl border border-line bg-surface p-8 text-center shadow-sm sm:p-10">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/10 text-accent-text">
            <FileText size={22} aria-hidden="true" />
          </span>
          <h2 className="mt-4 font-display text-2xl font-bold tracking-tight">No saved analyses yet</h2>
          <p className="mx-auto mt-2 max-w-md leading-relaxed text-ink-soft">
            Run an analysis, then save it — it will wait for you here, with its facts, flags and
            questions.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-full bg-action px-4 py-2.5 font-medium text-white hover:bg-action-hover"
          >
            Analyse a letter
          </Link>
        </div>
      )}

      {rows !== null && rows.length > 0 && (
        <ul className="mt-8 space-y-2.5">
          {rows.map((row) => (
            <AnalysisRow key={row.id} row={row} />
          ))}
        </ul>
      )}
    </div>
  );
}
