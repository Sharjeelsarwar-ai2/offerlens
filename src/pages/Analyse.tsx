import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { Check, Cpu, FileText, Loader2, Lock, Save, Sparkles, Upload } from 'lucide-react';
import { decideRoute, probeNanoAvailability, ON_DEVICE_CHAR_LIMIT, type NanoAvailability, type RouteDecision } from '../ai/router';
import { ACCEPT, ACCEPT_LABEL, extractTextFromFile } from '../ai/upload';
import { runAnalysis, type AnalysisResult, type ExtractionReady } from '../ai/pipeline';
import { progressHint } from '../ui/progressHint';
import type { ExtractionMode } from '../ai/extract';
import { EmptyExtractionError } from '../ai/extract';
import { saveAnalysis } from '../db/analyses';
import { useAuth } from '../auth/AuthProvider';
import { useAgentActivity } from '../ui/AgentActivityContext';
import PipelineStepper from '../ui/PipelineStepper';
import ExtractionFailed from '../ui/ExtractionFailed';
import { SAMPLE_LETTERS } from '../data/samples';
import ResultView from '../ui/ResultView';
import QaPanel from '../ui/QaPanel';

type Stage = 'input' | 'routing' | 'consent' | 'running' | 'results' | 'declined' | 'error' | 'extraction_failed';

const AVAILABILITY_LABEL: Record<NanoAvailability, string> = {
  available: 'Available',
  downloadable: 'Downloadable',
  downloading: 'Downloading',
  unavailable: 'Not available on this browser',
  unknown: 'Could not be checked',
};

/**
 * The routing receipt as one compact strip (28 Nov 2026): the
 * where + why in a single line of chips, not a definition table —
 * the same facts, less vertical space, used by both the progressive
 * sheet and the final result.
 */
function RoutingReceipt({
  availability,
  ranWhere,
  reason,
}: {
  availability: NanoAvailability;
  ranWhere: 'on-device' | 'cloud';
  reason: string;
}) {
  return (
    <div className="rounded-lg border border-line bg-surface px-4 py-3">
      <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
        Routing receipt
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
        <span>
          <span className="text-muted">On-device AI: </span>
          {AVAILABILITY_LABEL[availability]}
        </span>
        <span aria-hidden="true" className="text-muted">·</span>
        <span className="rounded-full bg-accent/10 px-2.5 py-0.5 font-medium text-accent-text">
          {ranWhere === 'on-device' ? 'On device' : 'Cloud'}
        </span>
        <span aria-hidden="true" className="text-muted">·</span>
        <span className="text-ink-soft">{reason}</span>
      </p>
    </div>
  );
}

/**
 * The workspace, restructured (28 Nov 2026, professional redesign;
 * reordered 28 Nov 2026 on Hasnain's feedback; consent moved under
 * the composer + sample button in the toolbar 29 Nov 2026, also
 * Hasnain's feedback): compact header with one line of intro →
 * the composer (big input, pill Analyse inside it, upload and a
 * sample button in its toolbar) → the routing receipt / cloud
 * consent, right below the composer so it is visible the moment
 * Analyse is clicked → the pipeline stepper, always visible (the
 * agents before anything runs) → privacy line → Try one, compact,
 * two across. The agent team lives in the right rail
 * (always visible, idle before any run); results land in this same
 * column, and when a run completes the page scrolls to them. The
 * run's agent activity is published to the shell's activity
 * context, so the rail shows the live trail; this page no longer
 * renders its own AgentTrail.
 */
export default function Analyse() {
  const { user } = useAuth();
  const { publish } = useAgentActivity();
  const [searchParams, setSearchParams] = useSearchParams();
  const [letter, setLetter] = useState('');
  const [stage, setStage] = useState<Stage>('input');
  const [decision, setDecision] = useState<RouteDecision | null>(null);
  const [availability, setAvailability] = useState<NanoAvailability | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  /**
   * Progressive results (28 Nov 2026): the extracted sheet, shown
   * the moment extraction finishes and before verification runs —
   * on-device extraction alone takes ~5 min, so the user must see
   * the sheet at the extraction mark, not only at the end. It is
   * replaced by the verified `result` when the run completes, and
   * cleared on any new run or error. While it is set the page shows
   * it in a "checking…" state with no flags, no questions and no
   * Save button.
   */
  const [extracted, setExtracted] = useState<ExtractionReady | null>(null);
  /** The mode the current run is using — drives the honest time hint. */
  const [runMode, setRunMode] = useState<ExtractionMode | null>(null);
  const [questions, setQuestions] = useState<string[]>([]);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [uploadInfo, setUploadInfo] = useState<{ fileName: string; chars: number; note?: string } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const deepLinkHandled = useRef(false);
  const resultsRef = useRef<HTMLDivElement>(null);

  const empty = letter.trim().length === 0;
  const overLimit = letter.length > ON_DEVICE_CHAR_LIMIT;
  // Printing a finished analysis yields just the result: the
  // composer, the stepper and Try one hide on paper.
  const hideForPrint = stage === 'results' || extracted !== null ? 'no-print' : '';

  // The "Use cloud instead" choice: shown whenever a run would go
  // on-device (Nano available, downloadable, or downloading) and
  // there is a letter to run. 'downloadable'/'downloading' count too —
  // the run would still go local (starting a model download), so the
  // user needs the cloud choice there just as much as when Nano is
  // ready. Without this, a browser whose model is still downloading
  // shows no choice and no consent panel at all. It replaces the
  // upload-format label in the toolbar so the row stays on one line
  // at desktop width (otherwise the toolbar wraps and Try one drops
  // ~50px below the 1440x900 budget).
  const showCloudChoice =
    (availability === 'available' ||
      availability === 'downloadable' ||
      availability === 'downloading') &&
    !empty &&
    stage !== 'running' &&
    stage !== 'routing' &&
    stage !== 'consent';

  // Sidebar deep links: ?sample=clean|risky loads a sample into the
  // box; ?new=1 starts a fresh analysis. Handled once, then the
  // param is cleared so a reload does not wipe typed text.
  useEffect(() => {
    if (deepLinkHandled.current) return;
    deepLinkHandled.current = true;
    const sampleId = searchParams.get('sample');
    const fresh = searchParams.get('new');
    if (sampleId) {
      const sample = SAMPLE_LETTERS.find((s) => s.id === sampleId);
      if (sample) {
        setLetter(sample.text);
        setStage('input');
        setDecision(null);
        setResult(null);
        setExtracted(null);
        setError(null);
        setUploadInfo(null);
        setUploadError(null);
      }
      setSearchParams({}, { replace: true });
    } else if (fresh) {
      setLetter('');
      setStage('input');
      setDecision(null);
      setResult(null);
      setExtracted(null);
      setError(null);
      setQuestions([]);
      setUploadInfo(null);
      setUploadError(null);
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Probe Nano availability on mount so the composer can show the
  // "Use cloud instead" choice before the run starts — the choice
  // only makes sense when a local run is what would happen. The
  // shell probes for its own status line; this is the same cheap
  // local call, and handleAnalyse re-probes on every press anyway.
  useEffect(() => {
    let cancelled = false;
    void probeNanoAvailability().then((avail) => {
      if (!cancelled) setAvailability(avail);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // When a run completes, bring the results into view — the fact
  // sheet lands below the fold, and the user should land on it, not
  // have to hunt for it. Only on completion, never mid-run; an
  // instant jump when the user prefers reduced motion.
  useEffect(() => {
    if (stage !== 'results') return;
    const el = resultsRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, [stage]);

  // The intermediate sheet (onExtracted) lands mid-run, while
  // verification is still working — bring it into view the moment
  // it first appears, the same way the final result does. Only on
  // first appearance: the effect keys on `extracted`, which the
  // pipeline sets exactly once per run.
  useEffect(() => {
    if (!extracted) return;
    const el = resultsRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, [extracted]);

  /**
   * File upload: the text is pulled out of the file on this device and
   * placed in the textarea for the user to check and edit. From there it
   * flows through the exact same pipeline as pasted text — same routing,
   * same consent, same Rules 0–11, same verification and rubric. The raw
   * file itself is never sent anywhere and never saved.
   */
  async function handleFile(file: File | undefined) {
    if (!file) return;
    const hadText = letter.trim().length > 0;
    setUploadBusy(true);
    setUploadError(null);
    try {
      const extracted = await extractTextFromFile(file);
      setLetter(extracted.text);
      setUploadInfo({
        fileName: extracted.fileName,
        chars: extracted.text.length,
        note: (hadText ? 'Replaced the text in the box. ' : '') + (extracted.note ?? ''),
      });
      setStage('input');
      setDecision(null);
      setResult(null);
      setExtracted(null);
      setError(null);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : String(e));
      setUploadInfo(null);
    } finally {
      setUploadBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  function loadSample(id: 'clean' | 'risky') {
    const sample = SAMPLE_LETTERS.find((s) => s.id === id);
    if (!sample) return;
    setLetter(sample.text);
    setStage('input');
    setDecision(null);
    setResult(null);
    setExtracted(null);
    setError(null);
    setUploadInfo(null);
    setUploadError(null);
  }

  async function runPipeline(mode: ExtractionMode) {
    setStage('running');
    setError(null);
    setResult(null);
    setExtracted(null);
    setRunMode(mode);
    setSavedId(null);
    setSaveState('idle');
    try {
      const analysis = await runAnalysis(letter, mode, undefined, {
        onEvent: (snapshot) => {
          publish(snapshot);
        },
        // Progressive results: the extracted sheet goes on screen
        // the moment extraction finishes, honestly labelled
        // unverified, instead of waiting out the whole verification
        // pass. The final result replaces it below.
        onExtracted: (ready) => {
          setExtracted(ready);
        },
      });
      setQuestions(analysis.questions);
      publish(analysis.trail);
      setExtracted(null);
      setResult(analysis);
      setStage('results');
    } catch (e) {
      setExtracted(null);
      // An on-device extraction that returned nothing usable is a
      // failed run, not a result (29 Nov 2026): it gets its own
      // failure state with "Try again on this device" / "Use cloud
      // instead", never an empty fact sheet.
      if (e instanceof EmptyExtractionError) {
        setError(null);
        setStage('extraction_failed');
      } else {
        setError(e instanceof Error ? e.message : String(e));
        setStage('error');
      }
    }
  }

  async function handleAnalyse() {
    if (empty) return;
    setStage('routing');
    setDecision(null);
    setError(null);
    try {
      const avail = await probeNanoAvailability();
      setAvailability(avail);
      const route = decideRoute({
        availability: avail,
        letterLength: letter.length,
        online: navigator.onLine,
        cloudConsented: false,
      });
      setDecision(route);
      if (route.mode === 'only_on_device') {
        await runPipeline('only_on_device');
      } else if (route.mode === 'only_in_cloud') {
        await runPipeline('only_in_cloud');
      } else if (route.mode === 'ask') {
        setStage('consent');
      } else {
        setError(route.reason);
        setStage('error');
      }
    } catch {
      setError('Could not check on-device AI. Your letter was not sent anywhere.');
      setStage('error');
    }
  }

  /**
   * "Use cloud instead": the run goes to the cloud, but only through
   * the existing ask-first consent panel — the letter is never sent
   * until the user confirms there. Per-run only; nothing is stored,
   * and the default stays local. The routing switch is unit-tested
   * in test/phase2.test.ts (cloudRequested).
   */
  function handleUseCloudInstead() {
    if (empty || !availability) return;
    const route = decideRoute({
      availability,
      letterLength: letter.length,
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

  async function handleSave() {
    if (!result || !user) return;
    setSaveState('saving');
    setSaveError(null);
    try {
      const company = typeof result.facts.company.value === 'string' ? result.facts.company.value : null;
      const role = typeof result.facts.role.value === 'string' ? result.facts.role.value : null;
      const type = result.facts.type.value;
      const offerType = type === 'job' || type === 'internship' || type === 'other' ? type : 'other';
      const saved = await saveAnalysis({
        company,
        role_title: role,
        offer_type: offerType,
        facts: result.facts,
        flags: result.flags,
        questions,
        ran_where: result.inferenceSource === 'ON_DEVICE' ? 'on-device' : 'cloud',
      });
      setSavedId(saved.id);
      setSaveState('saved');
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
      setSaveState('error');
    }
  }

  function addQuestion(q: string) {
    setQuestions((prev) => (prev.includes(q) ? prev : [...prev, q]));
  }

  return (
    <div>
      {/* Hero — curved container holding the page title and intro. */}
      <section className="analyse-hero mb-5 rounded-[2rem] border border-line bg-surface-raised px-6 py-7 shadow-lift sm:px-10 sm:py-9">
        {/* Compact header — one line of intro, no wall of text. */}
        <p className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-accent-text uppercase">
          <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
          New analysis
        </p>
        <h1 className="mt-2 font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">
          Offer<span className="text-accent-text">Lens</span>
        </h1>
        <p className="mt-2 font-display text-xl leading-snug font-bold tracking-tight text-ink-soft sm:text-2xl">
          Know what you&rsquo;re signing.
        </p>
        <p className="mt-3 text-lg leading-relaxed text-ink-soft">
          Paste an offer letter — OfferLens pulls the facts and flags what to ask HR.
        </p>
      </section>

      {/* Composer — the letter work, first. A big input with the
          pill Analyse button inside it; upload lives in the
          composer's toolbar, not below the fold. */}
      <div className={`rounded-lg border border-line bg-surface-raised shadow-lift focus-within:border-accent-text ${hideForPrint}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-2.5">
          <label htmlFor="letter" className="flex items-center gap-2 text-sm font-medium">
            <FileText size={16} aria-hidden="true" />
            Your offer letter
          </label>
          <span className="text-xs text-muted">
            {letter.length.toLocaleString()} characters
            {overLimit
              ? ` — over the ${ON_DEVICE_CHAR_LIMIT.toLocaleString()}-character on-device limit; it will be split into chunks`
              : ''}
          </span>
        </div>
        <textarea
          id="letter"
          value={letter}
          onChange={(e) => setLetter(e.target.value)}
          rows={5}
          placeholder="Paste the full text of your offer or internship letter here, or upload the file below…"
          className="mt-1 w-full resize-y border-0 bg-surface-muted px-4 py-2 text-base leading-relaxed placeholder:text-muted focus:outline-none"
        />
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            aria-label="Upload an offer letter file"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={uploadBusy}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 rounded-full border border-teal-dark bg-teal-dark px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:opacity-90 disabled:opacity-50"
          >
            {uploadBusy ? (
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <Upload size={16} aria-hidden="true" />
            )}
            {uploadBusy ? 'Reading file…' : 'Upload a file'}
          </button>
          <button
            type="button"
            disabled={stage === 'routing' || stage === 'running'}
            onClick={() => loadSample('clean')}
            className="flex items-center gap-2 rounded-full border border-teal/40 bg-teal/40 px-4 py-2.5 text-sm font-medium text-accent-text shadow-sm hover:bg-teal/50 disabled:opacity-50"
            title="Load a sample letter into the box"
          >
            <Sparkles size={16} aria-hidden="true" />
            Try a sample
          </button>
          {!showCloudChoice && (
            <span className="hidden text-xs text-muted md:block">
              {ACCEPT_LABEL} — text is pulled out on this device.
            </span>
          )}
          {showCloudChoice && availability && (
            <span className="flex items-center gap-1.5 text-xs text-muted">
              Run on this device (Nano {AVAILABILITY_LABEL[availability].toLowerCase()})
              <button
                type="button"
                onClick={handleUseCloudInstead}
                className="rounded-full border border-accent/50 px-2.5 py-1 text-xs font-medium text-accent-text hover:border-accent-text hover:bg-accent/5"
              >
                Use cloud instead
              </button>
            </span>
          )}
          <button
            type="button"
            onClick={() => void handleAnalyse()}
            disabled={empty || stage === 'routing' || stage === 'running'}
            className="ml-auto rounded-full bg-action px-5 py-2.5 font-semibold text-white shadow-md hover:bg-action-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted disabled:shadow-none motion-safe:active:scale-[0.98]"
          >
            {stage === 'routing' || stage === 'running' ? (
              <span className="flex items-center gap-2">
                <Loader2 size={17} className="animate-spin" aria-hidden="true" />
                {stage === 'routing' ? 'Checking on-device AI…' : 'Analysing…'}
              </span>
            ) : (
              'Analyse'
            )}
          </button>
        </div>
      </div>
      {uploadInfo && (
        <p className="mt-2 rounded-md border border-accent/40 bg-accent/5 px-3 py-2.5 text-sm">
          <span className="font-medium">{uploadInfo.fileName}</span> —{' '}
          {uploadInfo.chars.toLocaleString()} characters placed in the box above; edit it before
          analysing. {uploadInfo.note ? ` ${uploadInfo.note}` : ''}
        </p>
      )}
      {uploadError && (
        <p className="mt-2 rounded-md border border-amber/60 bg-amber/10 px-3 py-2.5 text-sm text-ink-soft">
          {uploadError}
        </p>
      )}
      {stage === 'running' && runMode && (
        <p className={`mt-2 text-sm text-muted ${hideForPrint}`}>
          {progressHint(runMode === 'only_on_device' ? 'ON_DEVICE' : 'IN_CLOUD', extracted !== null)}{' '}
          Watch the agents work in the rail on the right.
        </p>
      )}

      {/* The routing receipt / cloud consent — right below the
          composer (29 Nov 2026, Hasnain's feedback): it is needed
          the moment Analyse is clicked, so it must be visible
          without scrolling. */}
      {stage === 'consent' && decision && availability && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="mt-5 rounded-lg border border-line bg-surface p-5"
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
            <p className="font-medium">Send this letter to the cloud instead?</p>
            <p className="mt-1 text-sm text-ink-soft">
              The cloud would receive the letter text for extraction, through Firebase AI Logic.
              The result will be labelled Cloud. The choice is yours — declining sends it nowhere.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void runPipeline('only_in_cloud')}
                className="rounded-full bg-action px-4 py-2.5 text-sm font-medium text-white hover:bg-action-hover motion-safe:active:scale-[0.98]"
              >
                Yes, use the cloud
              </button>
              <button
                type="button"
                onClick={() => setStage('declined')}
                className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm hover:border-accent-text"
              >
                No — keep it on this device
              </button>
            </div>
          </div>
        </motion.section>
      )}

      {/* The pipeline, always visible — a judge sees the agents
          without running anything. Below the composer now (28 Nov
          2026, Hasnain's feedback): the letter-checking part comes
          first, the pipeline sits in its place. */}
      <div className={`mt-5 ${hideForPrint}`}>
        <PipelineStepper />
      </div>
      <p className={`mt-2 flex items-center gap-1.5 text-xs text-muted ${hideForPrint}`}>
        <Lock size={13} aria-hidden="true" />
        Your letter stays on this device unless you ask for the cloud deep-dive. Not legal
        advice — and never invents a clause.
      </p>

      {/* Try one — compact, two across, under the composer. */}
      <div className={`mt-5 ${hideForPrint}`}>
        <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
          Try one
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {SAMPLE_LETTERS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => loadSample(sample.id)}
              className="rounded-xl border border-line bg-surface px-4 py-3 text-left shadow-sm transition-shadow hover:border-accent-text hover:shadow-soft"
            >
              <span className="block text-sm font-semibold">{sample.label}</span>
              <span className="mt-0.5 block text-xs text-muted">
                {sample.id === 'clean'
                  ? 'See what a clean letter looks like — no flags.'
                  : 'See the flags on a risky letter — deposit, unpaid, bond.'}
              </span>
            </button>
          ))}
        </div>
      </div>

      {empty && stage === 'input' && (
        <p className={`mt-4 text-sm text-muted ${hideForPrint}`}>Paste a letter, upload a file, or load a sample, to begin.</p>
      )}

      {stage === 'error' && error && (
        <div className="mt-6 rounded-lg border border-amber/60 bg-amber/10 p-4">
          <p className="font-medium">Could not analyse this letter.</p>
          <p className="mt-1 text-sm text-ink-soft">{error}</p>
          <p className="mt-1 text-sm text-muted">Your letter was not saved. Try again, or load a sample letter.</p>
        </div>
      )}

      {stage === 'extraction_failed' && (
        <ExtractionFailed
          onRetryOnDevice={() => void runPipeline('only_on_device')}
          onUseCloud={handleUseCloudInstead}
        />
      )}

      {stage === 'declined' && (
        <div className="mt-6 rounded-lg border border-line bg-surface p-5">
          <p className="font-medium">Nothing was sent anywhere.</p>
          <p className="mt-1 text-sm text-ink-soft">
            {availability === 'available' || availability === 'downloadable' || availability === 'downloading'
              ? 'You declined the cloud — the letter stayed on your device. Press Analyse to run it on this device instead.'
              : 'You declined the cloud, and on-device AI is not available on this browser — so the letter stayed on your device. Load a sample letter to see how OfferLens works, or paste the letter again on a Chrome desktop with on-device AI ready.'}
          </p>
        </div>
      )}

      {/* Progressive results — the extracted sheet, on screen the
          moment extraction finishes while verification still runs.
          Honestly labelled "checking…": no flags, no questions, no
          Save button until the verified result replaces it below. */}
      {stage === 'running' && extracted && decision && availability && (
        <motion.div
          ref={resultsRef}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="mt-8"
        >
          <RoutingReceipt
            availability={availability}
            ranWhere={extracted.inferenceSource === 'ON_DEVICE' ? 'on-device' : 'cloud'}
            reason={decision.reason}
          />
          {extracted.partial && (
            <p className="mt-3 text-sm text-ink-soft">
              Part of the letter did not parse — the sheet below is partial; verification will
              still check what was pulled.
            </p>
          )}

          <div className="mt-8">
            <ResultView
              facts={extracted.facts}
              flags={[]}
              questions={[]}
              ranWhere={extracted.inferenceSource === 'ON_DEVICE' ? 'on-device' : 'cloud'}
              modelUsed={extracted.modelUsed}
              durationMs={extracted.durationMs}
              checking
            />
          </div>
        </motion.div>
      )}

      {stage === 'results' && result && decision && availability && (
        <motion.div
          ref={resultsRef}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="mt-8"
        >
          <RoutingReceipt
            availability={availability}
            ranWhere={result.inferenceSource === 'ON_DEVICE' ? 'on-device' : 'cloud'}
            reason={decision.reason}
          />

          <div className="mt-8">
            <ResultView
              facts={result.facts}
              flags={result.flags}
              questions={questions}
              ranWhere={result.inferenceSource === 'ON_DEVICE' ? 'on-device' : 'cloud'}
              modelUsed={result.modelUsed}
              durationMs={result.durationMs}
              summary={result.verification.summary}
              reasons={result.verification.reasons}
              actions={
                user ? (
                  <div>
                    {saveState === 'saved' && savedId ? (
                      <p className="flex flex-wrap items-center gap-2 text-sm">
                        <Check size={16} className="text-accent-text" aria-hidden="true" />
                        Saved to your history.{' '}
                        <Link to={`/history/${savedId}`} className="text-accent-text underline underline-offset-2">
                          View it in History
                        </Link>
                      </p>
                    ) : (
                      <button
                        type="button"
                        disabled={saveState === 'saving'}
                        onClick={() => void handleSave()}
                        className="flex items-center gap-1.5 rounded-full bg-action px-4 py-2.5 font-medium text-white hover:bg-action-hover disabled:cursor-not-allowed disabled:bg-line disabled:text-muted motion-safe:active:scale-[0.98]"
                      >
                        <Save size={16} aria-hidden="true" />
                        {saveState === 'saving' ? 'Saving…' : 'Save to my history'}
                      </button>
                    )}
                    <p className="mt-1 text-xs text-muted">
                      History stores what OfferLens found — facts, flags and questions — never the
                      raw letter.
                    </p>
                    {saveState === 'error' && saveError && (
                      <p className="mt-1 text-sm text-danger">
                        Could not save — check your connection and try again. ({saveError})
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-ink-soft">
                    <Link to="/login" className="text-accent-text underline underline-offset-2">
                      Sign in to save this analysis
                    </Link>{' '}
                    to your history.
                  </p>
                )
              }
            />
          </div>

          <QaPanel
            facts={result.facts}
            flags={result.flags}
            savedAnalysisId={savedId}
            onUnanswerable={addQuestion}
          />
        </motion.div>
      )}
    </div>
  );
}
