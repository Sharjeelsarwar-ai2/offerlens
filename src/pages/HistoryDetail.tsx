import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteAnalysis, getAnalysis, type SavedAnalysis } from '../db/analyses';
import { deleteQaThread, loadQaThread, type QaMessage } from '../db/qa';
import ResultView from '../ui/ResultView';
import QaPanel from '../ui/QaPanel';

/**
 * Step 12 — history detail. Re-renders the saved result in the Step 6
 * layout, with its date and On device / Cloud badge. Delete (with
 * confirm) here also deletes the saved Q&A. Below, the saved Q&A
 * thread (Step 16) with its own Delete thread button.
 */
export default function HistoryDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [row, setRow] = useState<SavedAnalysis | null | undefined>(undefined);
  const [thread, setThread] = useState<QaMessage[]>([]);
  const [threadVersion, setThreadVersion] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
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
  }, [id]);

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

  const dateLabel = new Date(row.created_at).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {row.company ?? 'Not stated'}
          {row.role_title ? ` — ${row.role_title}` : ''}
        </h1>
        <button
          type="button"
          disabled={deleting}
          onClick={() => void handleDelete()}
          className="rounded-full border border-danger/40 px-3 py-2.5 text-sm text-danger hover:bg-danger/5 disabled:opacity-50"
        >
          {deleting ? 'Deleting…' : 'Delete analysis'}
        </button>
      </div>

      <div className="mt-8">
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
