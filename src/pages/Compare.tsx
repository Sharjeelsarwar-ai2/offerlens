import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Cpu, FileText, GitCompareArrows, Loader2, Upload } from 'lucide-react';
import { decideRoute, probeNanoAvailability, type NanoAvailability, type RouteDecision } from '../ai/router';
import { ACCEPT, ACCEPT_LABEL, extractTextFromFile } from '../ai/upload';
import { runAnalysis, type AnalysisResult } from '../ai/pipeline';
import { AgentTrail, comparisonStep, type AgentEvent } from '../ai/activity';
import AgentTrailPanel from '../ui/AgentTrail';
import ComparisonReport from '../ui/ComparisonReport';
import { compareOffers, explainRanking, type ComparisonResult } from '../agents/compare';

const AVAILABILITY_LABEL: Record<NanoAvailability, string> = {
  available: 'Available',
  downloadable: 'Downloadable',
  downloading: 'Downloading',
  unavailable: 'Not available on this browser',
  unknown: 'Could not be checked',
};

/**
 * Step 15 — Compare screen. Each side runs the full existing
 * pipeline independently (routing, extraction, verification, rubric).
 * Alignment and ranking are computed in code with traceable reasons;
 * the model only words the explanation, and only if you ask.
 * Each side's run shows its own agent trail; the explanation runs
 * the Comparison agent, shown as its own activity row.
 */
export default function Compare() {
  const [offerA, setOfferA] = useState('');
  const [offerB, setOfferB] = useState('');
  const [stage, setStage] = useState<'input' | 'consent' | 'running' | 'results' | 'error' | 'declined'>('input');
  const [decision, setDecision] = useState<RouteDecision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [eventsA, setEventsA] = useState<AgentEvent[]>([]);
  const [eventsB, setEventsB] = useState<AgentEvent[]>([]);
  const [availability, setAvailability] = useState<NanoAvailability | null>(null);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [analyses, setAnalyses] = useState<{ a: AnalysisResult; b: AnalysisResult } | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);
  const [explainEvents, setExplainEvents] = useState<AgentEvent[]>([]);
  const [uploadInfo, setUploadInfo] = useState<{ a?: string; b?: string }>({});
  const [uploadError, setUploadError] = useState<{ a?: string; b?: string }>({});
  const [uploadBusy, setUploadBusy] = useState<{ a?: boolean; b?: boolean }>({});
  const fileInputRefA = useRef<HTMLInputElement>(null);
  const fileInputRefB = useRef<HTMLInputElement>(null);

  const empty = offerA.trim().length === 0 || offerB.trim().length === 0;
  // Printing a finished comparison yields just the report: the two
  // input cards, the button and the live trails hide on paper.
  const hideForPrint = stage === 'results' ? 'no-print' : '';

  // Probe Nano availability on mount so the "Use cloud instead"
  // choice can show before the run starts — the choice only makes
  // sense when a local run is what would happen. Same cheap local
  // call as Analyse; handleCompare re-probes on every press anyway.
  useEffect(() => {
    let cancelled = false;
    void probeNanoAvailability().then((avail) => {
      if (!cancelled) setAvailability(avail);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // The "Use cloud instead" choice: shown whenever a run would go
  // on-device (Nano available, downloadable, or downloading) and both
  // letters are in. 'downloadable'/'downloading' count too — the run
  // would still go local (starting a model download), so the user
  // needs the cloud choice there just as much as when Nano is ready.
  // Without this, a browser whose model is still downloading shows
  // no choice and no consent panel at all. Same rule as Analyse's
  // toolbar — the default stays local; the cloud is always an
  // explicit choice, never silent.
  const showCloudChoice =
    (availability === 'available' ||
      availability === 'downloadable' ||
      availability === 'downloading') &&
    !empty &&
    stage !== 'running' &&
    stage !== 'consent';

  /**
   * Upload for one side: the text is pulled out of the file on this
   * device and placed in that side's box for checking and editing —
   * the same on-device extraction as Analyse. The raw file is never
   * sent anywhere and never saved.
   */
  async function handleFile(side: 'a' | 'b', file: File | undefined) {
    if (!file) return;
    setUploadBusy((prev) => ({ ...prev, [side]: true }));
    setUploadError((prev) => ({ ...prev, [side]: undefined }));
    try {
      const extracted = await extractTextFromFile(file);
      if (side === 'a') setOfferA(extracted.text);
      else setOfferB(extracted.text);
      setUploadInfo((prev) => ({
        ...prev,
        [side]: `${extracted.fileName} — ${extracted.text.length.toLocaleString()} characters placed in the box above; edit it before comparing.`,
      }));
      setStage('input');
      setDecision(null);
      setError(null);
      setResult(null);
    } catch (e) {
      setUploadInfo((prev) => ({ ...prev, [side]: undefined }));
      setUploadError((prev) => ({ ...prev, [side]: e instanceof Error ? e.message : String(e) }));
    } finally {
      setUploadBusy((prev) => ({ ...prev, [side]: false }));
      const ref = side === 'a' ? fileInputRefA : fileInputRefB;
      if (ref.current) ref.current.value = '';
    }
  }

  async function runBoth(mode: 'only_on_device' | 'only_in_cloud') {
    setStage('running');
    setError(null);
    setExplanation(null);
    setEventsA([]);
    setEventsB([]);
    try {
      const a = await runAnalysis(offerA, mode, undefined, {
        label: 'Offer A',
        key: 'a',
        onEvent: (snapshot) => setEventsA(snapshot),
      });
      const b = await runAnalysis(offerB, mode, undefined, {
        label: 'Offer B',
        key: 'b',
        onEvent: (snapshot) => setEventsB(snapshot),
      });
      const compared = compareOffers(
        { label: 'Offer A', facts: a.facts, flags: a.flags },
        { label: 'Offer B', facts: b.facts, flags: b.flags },
      );
      setAnalyses({ a, b });
      setEventsA(a.trail);
      setEventsB(b.trail);
      setResult(compared);
      setStage('results');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStage('error');
    }
  }

  async function handleCompare() {
    if (empty) return;
    setError(null);
    try {
      const avail = await probeNanoAvailability();
      setAvailability(avail);
      const route = decideRoute({
        availability: avail,
        letterLength: Math.max(offerA.length, offerB.length),
        online: navigator.onLine,
        cloudConsented: false,
      });
      setDecision(route);
      if (route.mode === 'only_on_device') {
        await runBoth('only_on_device');
      } else if (route.mode === 'only_in_cloud') {
        await runBoth('only_in_cloud');
      } else if (route.mode === 'ask') {
        setStage('consent');
      } else {
        setError(route.reason);
        setStage('error');
      }
    } catch {
      setError('Could not check on-device AI. Nothing was sent anywhere.');
      setStage('error');
    }
  }

  /**
   * "Use cloud instead": both letters go to the cloud, but only
   * through the existing ask-first consent panel — nothing is sent
   * until the user confirms there. Per-run only; nothing is stored,
   * and the default stays local. Same flow as Analyse.
   */
  function handleUseCloudInstead() {
    if (empty || !availability) return;
    const route = decideRoute({
      availability,
      letterLength: Math.max(offerA.length, offerB.length),
      online: navigator.onLine,
      cloudConsented: false,
      cloudRequested: true,
    });
    setDecision(route);
    if (route.mode === 'ask') {
      setStage('consent');
    } else {
      setError(route.reason);
      setStage('error');
    }
  }

  async function handleExplain() {
    if (!result || !analyses) return;
    setExplaining(true);
    setExplainError(null);
    const trail = new AgentTrail();
    const step = comparisonStep();
    trail.queue(step);
    trail.start(step.id, 'Writing the ranking in plain words…');
    setExplainEvents(trail.snapshot());
    try {
      const text = await explainRanking(
        result,
        { label: 'Offer A', facts: analyses.a.facts, flags: analyses.a.flags },
        { label: 'Offer B', facts: analyses.b.facts, flags: analyses.b.flags },
      );
      trail.finish(step.id, `Ranking explained — ${result.reasons.length} reason${result.reasons.length === 1 ? '' : 's'}`);
      setExplainEvents(trail.snapshot());
      setExplanation(text);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      trail.fail(step.id, message);
      setExplainEvents(trail.snapshot());
      setExplainError(message);
    }
    setExplaining(false);
  }

  return (
    <div>
      <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
        Two letters, one ranking
      </p>
      <h1 className="mt-2 font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">
        Compare two offers
      </h1>
      <p className="mt-3 max-w-xl text-lg leading-relaxed text-ink-soft">
        Two letters, one ranking — with reasons you can trace back to the facts. The ranking is
        computed in code; a model only words the explanation, and only if you ask.
      </p>

      {/* The two letters — each in its own card, header + box +
          upload in one place, so the page reads as two documents
          going in, not two bare textareas. */}
      <div className={`mt-8 grid gap-6 sm:grid-cols-2 ${hideForPrint}`}>
        <div className="rounded-lg border border-line bg-surface-raised shadow-sm focus-within:border-accent-text">
          <div className="flex items-center justify-between gap-2 px-4 pt-3">
            <label htmlFor="offer-a" className="flex items-center gap-2 text-sm font-medium">
              <FileText size={16} aria-hidden="true" />
              Offer A
            </label>
            <span className="text-xs text-muted">{offerA.length.toLocaleString()} characters</span>
          </div>
          <textarea
            id="offer-a"
            value={offerA}
            onChange={(e) => setOfferA(e.target.value)}
            rows={10}
            placeholder="Paste the first offer letter…"
            className="mt-1 w-full resize-y border-0 bg-bg px-4 py-2 text-base leading-relaxed placeholder:text-muted focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-2.5">
            <input
              ref={fileInputRefA}
              type="file"
              accept={ACCEPT}
              className="hidden"
              aria-label="Upload the first offer letter file"
              onChange={(e) => void handleFile('a', e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={uploadBusy.a}
              onClick={() => fileInputRefA.current?.click()}
              className="flex items-center gap-2 rounded-full border border-accent/60 bg-surface px-4 py-2 text-sm font-medium shadow-sm hover:border-accent-text hover:bg-accent/5 disabled:opacity-50"
            >
              {uploadBusy.a ? (
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <Upload size={16} aria-hidden="true" />
              )}
              {uploadBusy.a ? 'Reading file…' : 'Upload a file'}
            </button>
            <p className="text-xs text-muted">{ACCEPT_LABEL} — pulled out on this device.</p>
          </div>
          {uploadInfo.a && (
            <p className="mx-4 mb-3 rounded-md border border-line bg-bg px-3 py-2 text-sm">{uploadInfo.a}</p>
          )}
          {uploadError.a && (
            <p className="mx-4 mb-3 rounded-md border border-amber/60 bg-amber/10 px-3 py-2 text-sm text-ink-soft">
              {uploadError.a}
            </p>
          )}
        </div>
        <div className="rounded-lg border border-line bg-surface-raised shadow-sm focus-within:border-accent-text">
          <div className="flex items-center justify-between gap-2 px-4 pt-3">
            <label htmlFor="offer-b" className="flex items-center gap-2 text-sm font-medium">
              <FileText size={16} aria-hidden="true" />
              Offer B
            </label>
            <span className="text-xs text-muted">{offerB.length.toLocaleString()} characters</span>
          </div>
          <textarea
            id="offer-b"
            value={offerB}
            onChange={(e) => setOfferB(e.target.value)}
            rows={10}
            placeholder="Paste the second offer letter…"
            className="mt-1 w-full resize-y border-0 bg-bg px-4 py-2 text-base leading-relaxed placeholder:text-muted focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-2.5">
            <input
              ref={fileInputRefB}
              type="file"
              accept={ACCEPT}
              className="hidden"
              aria-label="Upload the second offer letter file"
              onChange={(e) => void handleFile('b', e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={uploadBusy.b}
              onClick={() => fileInputRefB.current?.click()}
              className="flex items-center gap-2 rounded-full border border-accent/60 bg-surface px-4 py-2 text-sm font-medium shadow-sm hover:border-accent-text hover:bg-accent/5 disabled:opacity-50"
            >
              {uploadBusy.b ? (
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <Upload size={16} aria-hidden="true" />
              )}
              {uploadBusy.b ? 'Reading file…' : 'Upload a file'}
            </button>
            <p className="text-xs text-muted">{ACCEPT_LABEL} — pulled out on this device.</p>
          </div>
          {uploadInfo.b && (
            <p className="mx-4 mb-3 rounded-md border border-line bg-bg px-3 py-2 text-sm">{uploadInfo.b}</p>
          )}
          {uploadError.b && (
            <p className="mx-4 mb-3 rounded-md border border-amber/60 bg-amber/10 px-3 py-2 text-sm text-ink-soft">
              {uploadError.b}
            </p>
          )}
        </div>
      </div>

      <div className={`mt-6 ${hideForPrint}`}>
        <button
          type="button"
          onClick={() => void handleCompare()}
          disabled={empty || stage === 'running'}
          className="flex items-center gap-2 rounded-full bg-action px-5 py-3 font-medium text-white shadow-md hover:bg-action-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted disabled:shadow-none motion-safe:active:scale-[0.98]"
        >
          {stage === 'running' ? (
            <>
              <Loader2 size={17} className="animate-spin" aria-hidden="true" />
              Analysing…
            </>
          ) : (
            <>
              <GitCompareArrows size={17} aria-hidden="true" />
              Compare offers
            </>
          )}
        </button>
        <p className="mt-2 text-sm text-muted">
          Each side runs the full pipeline — extraction, verification, rubric — then the ranking
          is computed in code.
        </p>
        {showCloudChoice && availability && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
            Run on this device (Nano {AVAILABILITY_LABEL[availability].toLowerCase()})
            <button
              type="button"
              onClick={handleUseCloudInstead}
              className="rounded-full border border-accent/50 px-2.5 py-1 text-xs font-medium text-accent-text hover:border-accent-text hover:bg-accent/5"
            >
              Use cloud instead
            </button>
          </p>
        )}
      </div>

      {(stage === 'running' || stage === 'results') && (eventsA.length > 0 || eventsB.length > 0) && (
        <div className={`mt-8 space-y-4 ${hideForPrint}`}>
          {eventsA.length > 0 && <AgentTrailPanel events={eventsA} compact />}
          {eventsB.length > 0 && <AgentTrailPanel events={eventsB} compact />}
        </div>
      )}

      {stage === 'error' && error && (
        <div className="mt-6 rounded-lg border border-amber/60 bg-amber/10 p-4">
          <p className="font-medium">Could not compare these offers.</p>
          <p className="mt-1 text-sm text-ink-soft">{error}</p>
        </div>
      )}

      {stage === 'consent' && decision && availability && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="mt-6 rounded-lg border border-line bg-surface p-5"
          aria-live="polite"
        >
          <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
            Routing receipt
          </p>
          <h2 className="mt-2 flex items-center gap-2 text-lg font-semibold">
            <Cpu size={18} aria-hidden="true" />
            Where should this run?
          </h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex gap-2">
              <dt className="w-40 shrink-0 text-muted">On-device AI</dt>
              <dd>{AVAILABILITY_LABEL[availability]}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-40 shrink-0 text-muted">Why</dt>
              <dd className="text-ink-soft">{decision.reason}</dd>
            </div>
          </dl>
          <div className="mt-4 rounded-md border border-line bg-bg p-4">
            <p className="font-medium">Send both letters to the cloud instead?</p>
            <p className="mt-1 text-sm text-ink-soft">
              The cloud would receive both letter texts for extraction, through Firebase AI Logic.
              The results will be labelled Cloud. The choice is yours — declining sends them
              nowhere.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void runBoth('only_in_cloud')}
                className="rounded-full bg-action px-4 py-2.5 text-sm font-medium text-white hover:bg-action-hover motion-safe:active:scale-[0.98]"
              >
                Yes, use the cloud
              </button>
              <button
                type="button"
                onClick={() => setStage('declined')}
                className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm hover:border-accent-text"
              >
                No — keep them on this device
              </button>
            </div>
          </div>
        </motion.section>
      )}

      {stage === 'declined' && (
        <div className="mt-6 rounded-lg border border-line bg-surface p-5">
          <p className="font-medium">Nothing was sent anywhere.</p>
          <p className="mt-1 text-sm text-ink-soft">
            {availability === 'available' || availability === 'downloadable' || availability === 'downloading'
              ? 'You declined the cloud — both letters stayed on your device. Press Compare offers to run them on this device instead.'
              : 'You declined the cloud, and on-device AI is not available on this browser — so both letters stayed on your device.'}
          </p>
        </div>
      )}

      {stage === 'results' && result && analyses && (
        <div className="mt-10">
          <ComparisonReport
            result={result}
            a={{ label: 'Offer A', facts: analyses.a.facts, flags: analyses.a.flags }}
            b={{ label: 'Offer B', facts: analyses.b.facts, flags: analyses.b.flags }}
          />

          {/* The Comparison agent's plain-words explanation — optional,
              below the report, never inside the ranking. */}
          <div className="mt-6">
            {explainEvents.length > 0 && (
              <div className="mb-4">
                <AgentTrailPanel events={explainEvents} compact />
              </div>
            )}
            {explanation ? (
              <div className="rounded-lg border border-line bg-surface p-4 text-sm">
                <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
                  Comparison agent — ranking explained
                </p>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-ink-soft">{explanation}</p>
              </div>
            ) : (
              <button
                type="button"
                disabled={explaining}
                onClick={() => void handleExplain()}
                className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm hover:border-accent-text disabled:opacity-50"
              >
                {explaining ? 'Asking the Comparison agent…' : 'Explain this ranking — sends only the two fact sheets'}
              </button>
            )}
            {explainError && (
              <p className="mt-2 text-sm text-muted">
                Could not explain the ranking right now — the ranking above still stands. ({explainError})
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
