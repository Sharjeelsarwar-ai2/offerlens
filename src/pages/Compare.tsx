import { useState } from 'react';
import { GitCompareArrows, Loader2 } from 'lucide-react';
import { decideRoute, probeNanoAvailability, type NanoAvailability } from '../ai/router';
import { runAnalysis, type AnalysisResult } from '../ai/pipeline';
import { compareOffers, explainRanking, type ComparisonResult } from '../agents/compare';

/**
 * Step 15 — Compare screen. Each side runs the full existing
 * pipeline independently (routing, extraction, verification, rubric).
 * Alignment and ranking are computed in code with traceable reasons;
 * the model only words the explanation, and only if you ask.
 */
export default function Compare() {
  const [offerA, setOfferA] = useState('');
  const [offerB, setOfferB] = useState('');
  const [stage, setStage] = useState<'input' | 'consent' | 'running' | 'results' | 'error' | 'declined'>('input');
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState('');
  const [availability, setAvailability] = useState<NanoAvailability | null>(null);
  const [result, setResult] = useState<ComparisonResult | null>(null);
  const [analyses, setAnalyses] = useState<{ a: AnalysisResult; b: AnalysisResult } | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);

  const empty = offerA.trim().length === 0 || offerB.trim().length === 0;

  async function runBoth(mode: 'only_on_device' | 'only_in_cloud') {
    setStage('running');
    setError(null);
    setExplanation(null);
    try {
      setProgress('Analysing Offer A…');
      const a = await runAnalysis(offerA, mode, (p) => setProgress(`Offer A — ${p.message}`));
      setProgress('Analysing Offer B…');
      const b = await runAnalysis(offerB, mode, (p) => setProgress(`Offer B — ${p.message}`));
      const compared = compareOffers(
        { label: 'Offer A', facts: a.facts, flags: a.flags },
        { label: 'Offer B', facts: b.facts, flags: b.flags },
      );
      setAnalyses({ a, b });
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

  async function handleExplain() {
    if (!result || !analyses) return;
    setExplaining(true);
    setExplainError(null);
    try {
      const text = await explainRanking(
        result,
        { label: 'Offer A', facts: analyses.a.facts, flags: analyses.a.flags },
        { label: 'Offer B', facts: analyses.b.facts, flags: analyses.b.flags },
      );
      setExplanation(text);
    } catch (e) {
      setExplainError(e instanceof Error ? e.message : String(e));
    }
    setExplaining(false);
  }

  const verdict =
    result === null
      ? ''
      : result.winner === 'tie'
        ? 'No clear winner'
        : result.winner === 'A'
          ? 'Offer A ranks ahead'
          : 'Offer B ranks ahead';

  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Compare two offers</h1>
      <p className="mt-3 max-w-xl text-lg leading-relaxed text-ink-soft">
        Two letters, one ranking — with reasons you can trace back to the facts. The ranking is
        computed in code; a model only words the explanation, and only if you ask.
      </p>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="offer-a" className="mb-2 block text-sm font-medium">
            Offer A
          </label>
          <textarea
            id="offer-a"
            value={offerA}
            onChange={(e) => setOfferA(e.target.value)}
            rows={10}
            placeholder="Paste the first offer letter…"
            className="w-full rounded-lg border border-line bg-white p-4 text-base leading-relaxed placeholder:text-muted focus:border-teal-dark"
          />
        </div>
        <div>
          <label htmlFor="offer-b" className="mb-2 block text-sm font-medium">
            Offer B
          </label>
          <textarea
            id="offer-b"
            value={offerB}
            onChange={(e) => setOfferB(e.target.value)}
            rows={10}
            placeholder="Paste the second offer letter…"
            className="w-full rounded-lg border border-line bg-white p-4 text-base leading-relaxed placeholder:text-muted focus:border-teal-dark"
          />
        </div>
      </div>

      <div className="mt-6">
        <button
          type="button"
          onClick={() => void handleCompare()}
          disabled={empty || stage === 'running'}
          className="flex items-center gap-2 rounded-lg bg-teal px-5 py-3 font-medium text-white hover:bg-teal-dark disabled:opacity-50"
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
      </div>

      {stage === 'running' && (
        <p className="mt-6 flex items-center gap-2 text-sm text-ink-soft" aria-live="polite">
          <Loader2 size={15} className="animate-spin" aria-hidden="true" />
          {progress || 'Analysing…'}
        </p>
      )}

      {stage === 'error' && error && (
        <div className="mt-6 rounded-lg border border-amber/60 bg-amber/10 p-4">
          <p className="font-medium">Could not compare these offers.</p>
          <p className="mt-1 text-sm text-ink-soft">{error}</p>
        </div>
      )}

      {stage === 'consent' && (
        <div className="mt-6 rounded-lg border border-line bg-white p-5">
          <p className="font-medium">Send both letters to the cloud instead?</p>
          <p className="mt-1 text-sm text-ink-soft">
            On-device AI is {availability === 'unavailable' ? 'not available' : 'not ready'} on this
            browser. The cloud would receive both letter texts for extraction, through Firebase AI
            Logic. Declining sends them nowhere.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void runBoth('only_in_cloud')}
              className="rounded-lg bg-teal px-4 py-2 text-sm font-medium text-white hover:bg-teal-dark"
            >
              Yes, use the cloud
            </button>
            <button
              type="button"
              onClick={() => setStage('declined')}
              className="rounded-lg border border-line bg-white px-4 py-2 text-sm hover:border-teal-dark"
            >
              No — keep them on this device
            </button>
          </div>
        </div>
      )}

      {stage === 'declined' && (
        <div className="mt-6 rounded-lg border border-line bg-white p-5">
          <p className="font-medium">Nothing was sent anywhere.</p>
          <p className="mt-1 text-sm text-ink-soft">
            You declined the cloud, and on-device AI is not available on this browser.
          </p>
        </div>
      )}

      {stage === 'results' && result && analyses && (
        <div className="mt-8">
          <h2 className="text-xl font-semibold">{verdict}</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-ink-soft">
            {result.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>

          <h3 className="mt-8 text-lg font-semibold">Side by side</h3>
          <div className="mt-3 overflow-x-auto rounded-lg border border-line bg-white">
            <table className="w-full min-w-96 text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="px-4 py-2 font-medium text-muted">Field</th>
                  <th className="px-4 py-2 font-medium">Offer A</th>
                  <th className="px-4 py-2 font-medium">Offer B</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((row) => (
                  <tr key={row.field} className="border-b border-line last:border-0">
                    <td className="px-4 py-2 text-muted">{row.field}</td>
                    <td className="px-4 py-2">{row.a}</td>
                    <td className="px-4 py-2">{row.b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-6">
            {explanation ? (
              <div className="rounded-md border border-line bg-paper p-4 text-sm">
                <p className="text-xs font-semibold tracking-wide text-muted uppercase">Cloud AI — ranking explained</p>
                <p className="mt-1 whitespace-pre-line text-ink-soft">{explanation}</p>
              </div>
            ) : (
              <button
                type="button"
                disabled={explaining}
                onClick={() => void handleExplain()}
                className="rounded-lg border border-line bg-white px-4 py-2.5 text-sm hover:border-teal-dark disabled:opacity-50"
              >
                {explaining ? 'Asking cloud AI…' : 'Explain this ranking — sends only the two fact sheets'}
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
