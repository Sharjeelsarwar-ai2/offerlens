import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { Check, Cpu, FileText, Loader2, Lock, Save, ShieldCheck } from 'lucide-react';
import { decideRoute, probeNanoAvailability, ON_DEVICE_CHAR_LIMIT, type NanoAvailability, type RouteDecision } from '../ai/router';
import { runAnalysis, type AnalysisResult, type PipelineProgress } from '../ai/pipeline';
import type { ExtractionMode } from '../ai/extract';
import { saveAnalysis } from '../db/analyses';
import { useAuth } from '../auth/AuthProvider';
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

export default function Analyse() {
  const { user } = useAuth();
  const [letter, setLetter] = useState('');
  const [stage, setStage] = useState<Stage>('input');
  const [decision, setDecision] = useState<RouteDecision | null>(null);
  const [availability, setAvailability] = useState<NanoAvailability | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [questions, setQuestions] = useState<string[]>([]);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);

  const empty = letter.trim().length === 0;
  const overLimit = letter.length > ON_DEVICE_CHAR_LIMIT;

  async function runPipeline(mode: ExtractionMode) {
    setStage('running');
    setError(null);
    setResult(null);
    setSavedId(null);
    setSaveState('idle');
    try {
      setProgress('Extracting facts…');
      const analysis = await runAnalysis(letter, mode, (p: PipelineProgress) => setProgress(p.message));
      setQuestions(analysis.questions);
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
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Decode your offer letter</h1>
      <p className="mt-3 max-w-xl text-lg leading-relaxed text-ink-soft">
        Paste an offer or internship letter and get a plain fact sheet, the risky clauses quoted
        word-for-word, and questions to ask HR — before you sign.
      </p>

      <div className="mt-8">
        <label htmlFor="letter" className="mb-2 flex items-center gap-2 text-sm font-medium">
          <FileText size={16} aria-hidden="true" />
          Your offer letter
        </label>
        <textarea
          id="letter"
          value={letter}
          onChange={(e) => setLetter(e.target.value)}
          rows={12}
          placeholder="Paste the full text of your offer or internship letter here…"
          className="w-full rounded-lg border border-line bg-white p-4 text-base leading-relaxed placeholder:text-muted focus:border-teal-dark"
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
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void handleAnalyse()}
          disabled={empty || stage === 'routing' || stage === 'running'}
          className="rounded-lg bg-teal px-5 py-3 font-medium text-white hover:bg-teal-dark disabled:cursor-not-allowed disabled:opacity-50"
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
            }}
            className="rounded-lg border border-line bg-white px-3 py-2 text-sm hover:border-teal-dark"
          >
            {sample.label}
          </button>
        ))}
      </div>

      {empty && (
        <p className="mt-4 text-sm text-muted">Paste a letter, or load a sample, to begin.</p>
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
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Cpu size={18} aria-hidden="true" />
            Routing receipt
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
                className="rounded-lg bg-teal px-4 py-2 text-sm font-medium text-white hover:bg-teal-dark"
              >
                Yes, use the cloud
              </button>
              <button
                type="button"
                onClick={() => setStage('declined')}
                className="rounded-lg border border-line bg-white px-4 py-2 text-sm hover:border-teal-dark"
              >
                No — keep it on this device
              </button>
            </div>
          </div>
        </motion.section>
      )}

      {stage === 'running' && (
        <div className="mt-8 rounded-lg border border-line bg-white p-5" aria-live="polite">
          <p className="flex items-center gap-2 font-medium">
            <Loader2 size={17} className="animate-spin" aria-hidden="true" />
            {progress || 'Analysing…'}
          </p>
          <p className="mt-1 flex items-start gap-2 text-sm text-muted">
            <ShieldCheck size={15} className="mt-0.5 shrink-0 text-teal-dark" aria-hidden="true" />
            Every fact is checked against the letter's exact words before it is shown.
          </p>
        </div>
      )}

      {stage === 'results' && result && decision && availability && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="mt-8"
        >
          <div className="rounded-lg border border-line bg-white p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Cpu size={18} aria-hidden="true" />
              Routing receipt
            </h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex gap-2">
                <dt className="w-40 shrink-0 text-muted">On-device AI</dt>
                <dd>{AVAILABILITY_LABEL[availability]}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-40 shrink-0 text-muted">Where it ran</dt>
                <dd>
                  <span className="rounded-full bg-teal/10 px-2.5 py-0.5 font-medium text-teal-dark">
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
                        <Check size={16} className="text-teal-dark" aria-hidden="true" />
                        Saved to your history.{' '}
                        <Link to={`/history/${savedId}`} className="text-teal-dark underline underline-offset-2">
                          View it in History
                        </Link>
                      </p>
                    ) : (
                      <button
                        type="button"
                        disabled={saveState === 'saving'}
                        onClick={() => void handleSave()}
                        className="flex items-center gap-1.5 rounded-lg bg-teal px-4 py-2.5 font-medium text-white hover:bg-teal-dark disabled:opacity-50"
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
                    <Link to="/login" className="text-teal-dark underline underline-offset-2">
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
