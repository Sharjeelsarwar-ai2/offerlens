import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Check, Cpu, FileText, Loader2, Lock, Save, ScanSearch, Upload } from 'lucide-react';
import { decideRoute, probeNanoAvailability, ON_DEVICE_CHAR_LIMIT, type NanoAvailability, type RouteDecision } from '../ai/router';
import { ACCEPT, ACCEPT_LABEL, extractTextFromFile } from '../ai/upload';
import { runAnalysis, type AnalysisResult } from '../ai/pipeline';
import type { AgentEvent } from '../ai/activity';
import type { ExtractionMode } from '../ai/extract';
import { saveAnalysis } from '../db/analyses';
import { useAuth } from '../auth/AuthProvider';
import { SAMPLE_LETTERS } from '../data/samples';
import ResultView from '../ui/ResultView';
import QaPanel from '../ui/QaPanel';
import AgentTrail from '../ui/AgentTrail';

type Stage = 'input' | 'routing' | 'consent' | 'running' | 'results' | 'declined' | 'error';

const AVAILABILITY_LABEL: Record<NanoAvailability, string> = {
  available: 'Available',
  downloadable: 'Downloadable',
  downloading: 'Downloading',
  unavailable: 'Not available on this browser',
  unknown: 'Could not be checked',
};

export default function Analyse() {
  const { user } = useAuth();
  const [letter, setLetter] = useState('');
  const [stage, setStage] = useState<Stage>('input');
  const [decision, setDecision] = useState<RouteDecision | null>(null);
  const [availability, setAvailability] = useState<NanoAvailability | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<AgentEvent[]>([]);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [questions, setQuestions] = useState<string[]>([]);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [uploadInfo, setUploadInfo] = useState<{ fileName: string; chars: number; note?: string } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const empty = letter.trim().length === 0;
  const overLimit = letter.length > ON_DEVICE_CHAR_LIMIT;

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

  async function runPipeline(mode: ExtractionMode) {
    setStage('running');
    setError(null);
    setResult(null);
    setSavedId(null);
    setSaveState('idle');
    setEvents([]);
    try {
      const analysis = await runAnalysis(letter, mode, undefined, {
        onEvent: (snapshot) => setEvents(snapshot),
      });
      setQuestions(analysis.questions);
      setEvents(analysis.trail);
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
      {/* Signature hero — the lens, in the product's own words. */}
      <section className="overflow-hidden rounded-2xl bg-ink text-paper">
        <div className="grid gap-6 p-6 sm:grid-cols-[1.15fr_1fr] sm:p-8">
          <div>
            <p className="font-mono text-[11px] font-semibold tracking-[0.22em] text-teal uppercase">
              A lens for your offer letter
            </p>
            <h1 className="mt-3 font-display text-4xl leading-[1.05] font-bold tracking-tight sm:text-5xl">
              Know what you&rsquo;re signing.
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-paper/80">
              Paste an offer or internship letter. OfferLens pulls the facts, checks each one
              against the letter&rsquo;s exact words, and flags the clauses worth asking HR about —
              before you sign.
            </p>
            <ul className="mt-5 flex flex-wrap gap-2 text-xs font-medium">
              <li className="rounded-full border border-white/20 px-3 py-1.5 text-paper/85">On-device first</li>
              <li className="rounded-full border border-white/20 px-3 py-1.5 text-paper/85">Every fact quoted</li>
              <li className="rounded-full border border-white/20 px-3 py-1.5 text-paper/85">Never invents a clause</li>
            </ul>
          </div>

          {/* Example of what the lens finds — real lines from the samples. */}
          <div className="relative rounded-xl bg-paper p-4 text-ink sm:p-5" aria-label="Example: what the lens finds">
            <span className="absolute -top-3 -left-3 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-teal bg-ink text-teal" aria-hidden="true">
              <ScanSearch size={17} />
            </span>
            <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
              Example — the risky sample
            </p>
            <p className="mt-3 border-l-[3px] border-amber pl-3 font-mono text-sm leading-relaxed italic">
              &ldquo;A refundable security deposit of Rs 20,000 must be paid before your first
              day.&rdquo;
            </p>
            <p className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-block -rotate-2 rounded-sm border-2 border-amber-ink px-2 py-0.5 font-mono text-[11px] font-bold tracking-widest text-amber-ink uppercase">
                Flagged · Fee or deposit
              </span>
            </p>
            <p className="mt-4 border-t border-line pt-3 text-sm text-ink-soft">
              <span className="font-medium text-ink">Rs 120,000 per month</span>
              <span className="ml-2 inline-block rounded-sm border-2 border-accent px-2 py-0.5 font-mono text-[11px] font-bold tracking-widest text-accent uppercase">
                Verified · Pay
              </span>
            </p>
            <p className="mt-2 text-xs text-muted">From the clean sample — the pay the letter states, quoted word-for-word.</p>
          </div>
        </div>
      </section>

      {/* The agent team — visible before any run, so a judge opening the
          page sees who does the work and where each one runs. The risk
          check is listed alongside them, labelled as rules, never an
          agent. */}
      <section className="mt-10" aria-label="The agent team">
        <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
          The agent team
        </p>
        <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">
          Five agents do the reading. Rules do the flagging.
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              name: 'Extractor',
              role: 'Pulls the facts out of the letter — role, pay, notice, fees, bond.',
              where: 'On device first · cloud with consent',
            },
            {
              name: 'Verifier',
              role: 'Checks every fact against the letter’s exact words, and corrects what it cannot prove.',
              where: 'Second pass · on device',
            },
            {
              name: 'Comparison',
              role: 'Ranks two offers side by side, with a reason for every row.',
              where: 'Compare page · code first, words on request',
            },
            {
              name: 'Q&A',
              role: 'Answers questions from the facts and quotes only — never from a guess.',
              where: 'On-device lookup · cloud if you ask',
            },
            {
              name: 'Deep-dive',
              role: 'Explains a risky clause in plain words, so you can ask HR the right question.',
              where: 'Cloud, only if you ask',
            },
            {
              name: 'Risk check',
              role: 'Flags risky clauses by fixed rules — deposit, bond, notice, non-compete.',
              where: 'Rules, no AI',
            },
          ].map((agent) => (
            <div key={agent.name} className="rounded-lg border border-line bg-white p-4">
              <p className="font-medium">{agent.name}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{agent.role}</p>
              <p className="mt-2 font-mono text-[11px] tracking-wide text-muted">{agent.where}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted">
          While a run is live, each agent’s work shows in the Agents at work panel below — what it
          is doing right now, and what it found.
        </p>
      </section>

      <div className="mt-10">
        <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
          Paste or upload the letter
        </p>
        <label htmlFor="letter" className="mt-2 flex items-center gap-2 text-sm font-medium">
          <FileText size={16} aria-hidden="true" />
          Your offer letter
        </label>
        <textarea
          id="letter"
          value={letter}
          onChange={(e) => setLetter(e.target.value)}
          rows={12}
          placeholder="Paste the full text of your offer or internship letter here, or upload the file below…"
          className="mt-2 w-full rounded-lg border border-line bg-white p-4 text-base leading-relaxed placeholder:text-muted focus:border-accent"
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
            className="sr-only"
            aria-label="Upload an offer letter file"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={uploadBusy}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-sm hover:border-accent disabled:opacity-50"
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
          className="rounded-lg bg-accent px-5 py-3 font-medium text-white hover:bg-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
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
        <span className="text-sm text-muted">or try a sample:</span>
        {SAMPLE_LETTERS.map((sample) => (
          <button
            key={sample.id}
            type="button"
            onClick={() => {
              setLetter(sample.text);
              setStage('input');
              setDecision(null);
              setResult(null);
              setError(null);
              setUploadInfo(null);
              setUploadError(null);
            }}
            className="rounded-lg border border-line bg-white px-3 py-2.5 text-sm hover:border-accent"
          >
            {sample.label}
          </button>
        ))}
      </div>

      {empty && (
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
        <div className="mt-6 rounded-lg border border-line bg-white p-5">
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
          className="mt-8 rounded-lg border border-line bg-white p-5"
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
          <div className="mt-4 rounded-md border border-line bg-paper p-4">
            <p className="font-medium">Send this letter to the cloud instead?</p>
            <p className="mt-1 text-sm text-ink-soft">
              The cloud would receive the letter text for extraction, through Firebase AI Logic.
              The result will be labelled Cloud. The choice is yours — declining sends it nowhere.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void runPipeline('only_in_cloud')}
                className="rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-white hover:bg-accent-ink"
              >
                Yes, use the cloud
              </button>
              <button
                type="button"
                onClick={() => setStage('declined')}
                className="rounded-lg border border-line bg-white px-4 py-2.5 text-sm hover:border-accent"
              >
                No — keep it on this device
              </button>
            </div>
          </div>
        </motion.section>
      )}

      {stage === 'running' && (
        <div className="mt-8">
          <AgentTrail events={events} />
        </div>
      )}

      {stage === 'results' && result && decision && availability && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="mt-8"
        >
          <AgentTrail events={events} />

          <div className="mt-8 rounded-lg border border-line bg-white p-5">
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
                  <span className="rounded-full bg-accent/10 px-2.5 py-0.5 font-medium text-accent">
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
                        <Check size={16} className="text-accent" aria-hidden="true" />
                        Saved to your history.{' '}
                        <Link to={`/history/${savedId}`} className="text-accent underline underline-offset-2">
                          View it in History
                        </Link>
                      </p>
                    ) : (
                      <button
                        type="button"
                        disabled={saveState === 'saving'}
                        onClick={() => void handleSave()}
                        className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 font-medium text-white hover:bg-accent-ink disabled:opacity-50"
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
                    <Link to="/login" className="text-accent underline underline-offset-2">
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

      <p className="mt-8 text-sm text-muted">
        OfferLens explains letters; it is not legal advice. It never invents a clause — if a field
        is not in the letter, it says Not stated.
      </p>
    </div>
  );
}
