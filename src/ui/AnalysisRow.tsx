import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { SavedAnalysis } from '../db/analyses';

/**
 * One saved analysis as a report-style row (28 Nov 2026) — the
 * list language shared by the Dashboard and History. Serif company
 * + role, date on the right, and one honest line: how many flags
 * to check first, how many worth asking, where it ran. A row, not
 * a table cell and not a stat card.
 */
export function formatRowDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function flagLine(row: SavedAnalysis): string {
  const high = row.flags.filter((f) => f.severity === 'high').length;
  const medium = row.flags.filter((f) => f.severity === 'medium').length;
  if (row.flags.length === 0) return 'No flags';
  const parts: string[] = [];
  if (high > 0) parts.push(`${high} check first`);
  if (medium > 0) parts.push(`${medium} worth asking`);
  const low = row.flags.length - high - medium;
  if (low > 0) parts.push(`${low} for your records`);
  return parts.join(' · ');
}

export default function AnalysisRow({ row }: { row: SavedAnalysis }) {
  return (
    <li className="rounded-lg border border-line bg-surface transition-all hover:border-accent/50 hover:shadow-soft">
      <Link to={`/history/${row.id}`} className="flex items-center gap-3 px-4 py-3.5">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <span className="font-display text-lg leading-snug font-bold tracking-tight">
              {row.company ?? 'Not stated'}
              {row.role_title ? (
                <span className="font-sans text-base font-medium text-ink-soft"> — {row.role_title}</span>
              ) : null}
            </span>
            <span className="shrink-0 text-sm text-muted">{formatRowDate(row.created_at)}</span>
          </span>
          <span className="mt-0.5 block text-sm text-muted">
            {row.offer_type === 'job' ? 'Job' : row.offer_type === 'internship' ? 'Internship' : 'Offer'}
            {' · '}
            {flagLine(row)}
            {row.ran_where ? ` · ${row.ran_where === 'on-device' ? 'On device' : 'Cloud'}` : ''}
          </span>
        </span>
        <ChevronRight size={17} className="shrink-0 text-muted" aria-hidden="true" />
      </Link>
    </li>
  );
}
