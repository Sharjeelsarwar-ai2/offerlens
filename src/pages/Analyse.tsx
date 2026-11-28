import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { Check, Cpu, FileText, Loader2, Lock, Save, Upload } from 'lucide-react';
import { decideRoute, probeNanoAvailability, ON_DEVICE_CHAR_LIMIT, type NanoAvailability, type RouteDecision } from '../ai/router';
import { ACCEPT, ACCEPT_LABEL, extractTextFromFile } from '../ai/upload';
import { runAnalysis, type AnalysisResult } from '../ai/pipeline';
import type { ExtractionMode } from '../ai/extract';
import { saveAnalysis } from '../db/analyses';
import { useAuth } from '../auth/AuthProvider';
import { useAgentActivity } from '../ui/AgentActivityContext';
import { SAMPLE_LETTERS } from '../data/samples';
import ResultView from '../ui/ResultView';
import QaPanel from '../ui/QaPanel';

type Stage = 'input' | 'routing' | 'consent' | 'running' | 'results' | 'declined' | 'error';

const AVAILABILITY_LABEL: Record<NanoAvailability, string> = {
  available: 'Available',
  downloadable: 'Downloadable',
  downloading: 'Downloading',
  unavailable: 'Not available on this browser',
  unknown: 'Could not be checked',
};

/**
 * The workspace: the letter work comes first, above the fold — a
 * compact header, the textarea + upload, the Analyse button, and
 * the two samples as "Try one" cards. The agent team lives in the
 * right rail (always visible, idle before any run); the old hero
 * and agent-team cards are gone, so the input is no longer pushed
 * below the fold. Results land in this same column.
 *
 * The run's agent activity is published to the shell's activity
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
  const [questions, setQuestions] = useState<string[]>([]);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [uploadInfo, setUploadInfo] = useState<{ fileName: string; chars: number; note?: string } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const deepLinkHandled = useRef(false);

  const empty = letter.trim().length === 0;
  const overLimit = letter.length > ON_DEVICE_CHAR_LIMIT;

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
      setError(null);
      setQuestions([]);
      setUploadInfo(null);
      setUploadError(null);
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    setError(null);
    setUploadInfo(null);
    setUploadError(null);
  }

  async function runPipeline(mode: ExtractionMode) {
    setStage('running');
    setError(null);
    setResult(null);
    setSavedId(null);
    setSaveState('idle');
    try {
      const analysis = await runAnalysis(letter, mode, undefined, {
        onEvent: (snapshot) => {
          publish(snapshot);
        },
      });
      setQuestions(analysis.questions);
      publish(analysis.trail);
      setResult(analysis);
      setStage('results');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStage('error');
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
      {/* Compact workspace header — the work starts immediately. */}
      <p className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-accent-text uppercase">
        <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden="true" />
        New analysis
      </p>
      <h1 className="mt-2 font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">
        Know what you&rsquo;re signing.
      </h1>
      <p className="mt-3 max-w-xl text-lg leading-relaxed text-ink-soft">
        Paste an offer or internship letter. OfferLens pulls the facts, checks each one against
        the letter&rsquo;s exact words, and flags the clauses worth asking HR about — before you sign.
      </p>

      {/* How it works — one box, everything in it. No instructions
          scattered at the bottom of the page. */}
      <div className="mt-6 rounded-lg border border-line bg-surface p-5">
        <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
          How it works
        </p>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-relaxed text-ink-soft">
          <li>Paste the letter below, upload it as a PDF, DOCX or TXT file — or load a sample.</li>
          <li>
            Press <span className="font-medium text-ink">Analyse</span> — the agents pull the
            facts, check each one against the letter&rsquo;s exact words, and flag the risky clauses.
          </li>
          <li>Read the verified fact sheet, then ask HR the questions it lists.</li>
        </ol>
        <p className="mt-3 border-t border-line pt-3 text-sm leading-relaxed text-muted">
          OfferLens explains letters; it is not legal advice. It never invents a clause — if a
          field is not in the letter, it says Not stated.
        </p>
      </div>

      {/* Try one — the samples, as cards. */}
      <div className="mt-6">
        <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
          Try one
        </p>
        <div className="mt-2 space-y-2">
          {SAMPLE_LETTERS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => loadSample(sample.id)}
              className="block w-full rounded-full border border-line bg-surface px-4 py-3 text-left hover:border-accent-text"
            >
              <span className="block text-sm font-medium">{sample.label}</span>
              <span className="mt-0.5 block text-xs text-muted">
                {sample.id === 'clean'
                  ? 'See what a clean letter looks like — no flags.'
                  : 'See the flags on a risky letter — deposit, unpaid, bond.'}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8">
        <label htmlFor="letter" className="flex items-center gap-2 text-sm font-medium">
          <FileText size={16} aria-hidden="true" />
          Your offer letter
        </label>
        <textarea
          id="letter"
          value={letter}
          onChange={(e) => setLetter(e.target.value)}
          rows={10}
          placeholder="Paste the full text of your offer or internship letter here, or upload the file below…"
          className="mt-2 w-full rounded-lg border border-line bg-surface p-4 text-base leading-relaxed placeholder:text-muted focus:border-accent-text"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <span>
            {letter.length.toLocaleString()} characters
            {overLimit ? ` — over the ${ON_DEVICE_CHAR_LIMIT.toLocaleString()}-character on-device limit; it would be split into chunks` : ''}
          </span>
          <span className="flex items-center gap-1.5">
            <Lock size={14} aria-hidden="true" />
            Your letter is read on this device. Nothing is sent anywhere unless you ask for the cloud deep-dive.
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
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
            className="flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5 text-sm hover:border-accent-text disabled:opacity-50"
          >
            {uploadBusy ? (
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            ) : (
              <Upload size={16} aria-hidden="true" />
            )}
            {uploadBusy ? 'Reading file…' : 'Upload a file'}
          </button>
          <p className="text-sm text-muted">
            {ACCEPT_LABEL} — the text is pulled out on this device, so you can check it in the box
            above before analysing. The file itself is never sent anywhere and never saved.
          </p>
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
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void handleAnalyse()}
          disabled={empty || stage === 'routing' || stage === 'running'}
          className="rounded-full bg-action px-5 py-3 font-medium text-white hover:bg-action-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {stage === 'routing' || stage === 'running' ? (
            <span className="flex items-center gap-2">
              <Loader2 size={17} className="animate-spin" aria-hidden="true" />
              {stage === 'routing' ? 'Checking on-device AI…' : 'Analysing…'}
            </span>
          ) : (
            'Analyse on my device'
          )}
        </button>
        {stage === 'running' && (
          <span className="text-sm text-muted">Watch the agents work in the rail on the right.</span>
        )}
      </div>

      {empty && stage === 'input' && (
        <p className="mt-4 text-sm text-muted">Paste a letter, upload a file, or load a sample, to begin.</p>
      )}

      {stage === 'error' && error && (
        <div className="mt-6 rounded-lg border border-amber/60 bg-amber/10 p-4">
          <p className="font-medium">Could not analyse this letter.</p>
          <p className="mt-1 text-sm text-ink-soft">{error}</p>
          <p className="mt-1 text-sm text-muted">Your letter was not saved. Try again, or load a sample letter.</p>
        </div>
      )}

      {stage === 'declined' && (
        <div className="mt-6 rounded-lg border border-line bg-surface p-5">
          <p className="font-medium">Nothing was sent anywhere.</p>
          <p className="mt-1 text-sm text-ink-soft">
            You declined the cloud, and on-device AI is not available on this browser — so the
            letter stayed on your device. Load a sample letter to see how OfferLens works, or
            paste the letter again on a Chrome desktop with on-device AI ready.
          </p>
        </div>
      )}

      {stage === 'consent' && decision && availability && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="mt-8 rounded-lg border border-line bg-surface p-5"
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
                className="rounded-full bg-action px-4 py-2.5 text-sm font-medium text-white hover:bg-action-hover"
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

      {stage === 'results' && result && decision && availability && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="mt-8"
        >
          <div className="rounded-lg border border-line bg-surface p-5">
            <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
              Routing receipt
            </p>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex gap-2">
                <dt className="w-40 shrink-0 text-muted">On-device AI</dt>
                <dd>{AVAILABILITY_LABEL[availability]}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-40 shrink-0 text-muted">Where it ran</dt>
                <dd>
                  <span className="rounded-full bg-accent/10 px-2.5 py-0.5 font-medium text-accent-text">
                    {result.inferenceSource === 'ON_DEVICE' ? 'On device' : 'Cloud'}
                  </span>
                </dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-40 shrink-0 text-muted">Why</dt>
                <dd className="text-ink-soft">{decision.reason}</dd>
              </div>
            </dl>
          </div>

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
                        className="flex items-center gap-1.5 rounded-full bg-action px-4 py-2.5 font-medium text-white hover:bg-action-hover disabled:opacity-50"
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
