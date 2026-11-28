import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteAnalysis, getAnalysis, type SavedAnalysis } from '../db/analyses';
import { deleteQaThread, loadQaThread, type QaMessage } from '../db/qa';
import ResultView from '../ui/ResultView';
import QaPanel from '../ui/QaPanel';
import { flagLine, formatRowDate } from '../ui/AnalysisRow';

/**
 * Step 12 — history detail. Re-renders the saved result in the Step 6
 * layout, with its date and On device / Cloud badge. Delete (with
 * confirm) here also deletes the saved Q&A. Below, the saved Q&A
 * thread (Step 16) with its own Delete thread button.
 *
 * 28 Nov 2026: the header is a report header — kicker, serif
 * company + role, one meta line (date · where it ran · flag count).
 * `initialRow` is a seam for screenshots and tests.
 */
export default function HistoryDetail({ initialRow }: { initialRow?: SavedAnalysis | null }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [row, setRow] = useState<SavedAnalysis | null | undefined>(initialRow ?? undefined);
  const [thread, setThread] = useState<QaMessage[]>([]);
  const [threadVersion, setThreadVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (initialRow !== undefined) return;
    if (!id) return;
    let cancelled = false;
    getAnalysis(id)
      .then((loaded) => {
        if (!cancelled) setRow(loaded);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });
    loadQaThread(id)
      .then((messages) => {
        if (!cancelled) setThread(messages);
      })
      .catch(() => {
        // A missing thread is not fatal — the result still renders.
      });
    return () => {
      cancelled = true;
    };
  }, [id, initialRow]);

  async function handleDelete() {
    if (!id || deleting) return;
    if (!window.confirm('Delete this saved analysis and its Q&A thread?')) return;
    setDeleting(true);
    try {
      await deleteAnalysis(id);
      navigate('/history');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setDeleting(false);
    }
  }

  async function handleDeleteThread() {
    if (!id) return;
    if (!window.confirm('Delete this Q&A thread?')) return;
    try {
      await deleteQaThread(id);
      setThread([]);
      setThreadVersion((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (row === undefined) {
    return (
      <div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Saved analysis</h1>
        <p className="mt-8 text-muted">Loading…</p>
      </div>
    );
  }

  if (row === null || error) {
    return (
      <div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Saved analysis</h1>
        <div className="mt-8 rounded-lg border border-line bg-surface p-6 text-center">
          <p className="text-ink-soft">
            Analysis <span className="font-mono text-sm">{id}</span> is not available
            {error ? ` — ${error}` : ' — it may have been deleted, or it belongs to another account.'}
          </p>
          <Link
            to="/history"
            className="mt-3 inline-block rounded-full bg-action px-4 py-2.5 font-medium text-white hover:bg-action-hover"
          >
            Back to history
          </Link>
        </div>
      </div>
    );
  }

  const dateLabel = formatRowDate(row.created_at);

  return (
    <div>
      <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
        Saved analysis
      </p>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
            {row.company ?? 'Not stated'}
            {row.role_title ? (
              <span className="font-sans text-2xl font-medium text-ink-soft sm:text-3xl"> — {row.role_title}</span>
            ) : null}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {dateLabel}
            {' · '}
            {row.ran_where === 'cloud' ? 'Cloud' : 'On device'}
            {' · '}
            {flagLine(row)}
          </p>
        </div>
        <button
          type="button"
          disabled={deleting}
          onClick={() => void handleDelete()}
          className="shrink-0 rounded-full border border-danger/40 px-3 py-2.5 text-sm text-danger hover:bg-danger/5 disabled:opacity-50"
        >
          {deleting ? 'Deleting…' : 'Delete analysis'}
        </button>
      </div>

      <div className="mt-6">
        <ResultView
          facts={row.facts}
          flags={row.flags}
          questions={row.questions}
          ranWhere={row.ran_where === 'cloud' ? 'cloud' : 'on-device'}
          dateLabel={dateLabel}
        />
      </div>

      <QaPanel
        key={threadVersion}
        facts={row.facts}
        flags={row.flags}
        savedAnalysisId={row.id}
        initialMessages={thread}
      />
      {thread.length > 0 && (
        <button
          type="button"
          onClick={() => void handleDeleteThread()}
          className="mt-3 rounded-full border border-line bg-surface px-3 py-2.5 text-sm hover:border-accent-text"
        >
          Delete Q&A thread
        </button>
      )}
    </div>
  );
}
