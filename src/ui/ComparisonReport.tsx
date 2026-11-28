import { useState } from 'react';
import { Check, Copy, Download, Printer } from 'lucide-react';
import type { ComparedOffer, ComparisonResult } from '../agents/compare';
import type { FieldName } from '../ai/extract';
import { ExportButton, ReportCard, ReportSection, formatReportDate } from './Report';
import {
  buildComparisonMarkdown,
  companyName,
  comparisonReportTitle,
  factDisplay,
  flagSummary,
  rowEvidence,
} from './comparisonReport';

/**
 * The Comparison Report — the result of a comparison as a document,
 * not a dashboard grid (28 Nov 2026). Header strip (kicker,
 * serif title naming the two offers, date), meta line, a working
 * export row, then the ranking and each offer's verdict as report
 * sections, every reason traceable to the exact facts and the
 * letter sentences behind them. Every export button works:
 * Download Markdown and Copy use the same pure builder; Print /
 * Save as PDF uses window.print with the print stylesheet.
 */

const KEY_FACTS: { name: FieldName; label: string }[] = [
  { name: 'pay_amount', label: 'Pay' },
  { name: 'type', label: 'Type' },
  { name: 'duration', label: 'Duration' },
  { name: 'certificate_promised', label: 'Certificate' },
];

export default function ComparisonReport({
  result,
  a,
  b,
}: {
  result: ComparisonResult;
  a: ComparedOffer;
  b: ComparedOffer;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const dateLabel = formatReportDate();
  const title = comparisonReportTitle(a, b);
  const nameA = companyName(a);
  const nameB = companyName(b);
  const winnerName = result.winner === 'tie' ? null : result.winner === 'A' ? nameA : nameB;
  const verdict =
    result.winner === 'tie'
      ? 'No clear winner'
      : result.winner === 'A'
        ? `${a.label} ranks ahead`
        : `${b.label} ranks ahead`;
  const meta =
    `2 offers · ${result.rows.length} facts checked · ranking computed in code · ` +
    `${a.label} ${result.scoreA} — ${b.label} ${result.scoreB}`;

  const markdown = buildComparisonMarkdown(result, a, b, dateLabel);

  function downloadMarkdown() {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'offerlens-comparison-report.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function copyReport() {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError(true);
    }
  }

  const offerSection = (offer: ComparedOffer, side: 'A' | 'B') => {
    const isWinner = result.winner === side;
    const name = side === 'A' ? nameA : nameB;
    return (
      <ReportSection
        key={side}
        title={`${offer.label} — ${name}`}
        accent={isWinner ? 'teal' : 'muted'}
      >
        <p className="flex flex-wrap items-center gap-2 text-sm">
          {isWinner && (
            <span className="rounded-full bg-accent/10 px-2.5 py-0.5 font-medium text-accent-text">
              Ranks ahead
            </span>
          )}
          {result.winner === 'tie' && (
            <span className="rounded-full bg-amber/15 px-2.5 py-0.5 font-medium text-amber-ink">Even</span>
          )}
          <span className="text-ink-soft">{flagSummary(offer.flags)}</span>
        </p>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          {KEY_FACTS.map(({ name: field, label }) => `${label}: ${factDisplay(offer.facts, field)}`).join(' · ')}
        </p>
        {offer.flags.length > 0 && (
          <ul className="mt-3 space-y-2">
            {offer.flags.map((flag) => (
              <li key={flag.rule} className="text-sm">
                <span className="font-medium">{flag.rule}</span>
                {flag.quote && (
                  <span className="mt-0.5 block border-l-2 border-amber/60 pl-3 font-mono text-[13px] leading-relaxed text-ink-soft">
                    “{flag.quote}”
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </ReportSection>
    );
  };

  return (
    <ReportCard
      kicker="Comparison report"
      title={title}
      date={dateLabel}
      meta={meta}
      actions={
        <>
          <ExportButton onClick={downloadMarkdown}>
            <Download size={15} aria-hidden="true" />
            Download Markdown
          </ExportButton>
          <ExportButton onClick={() => void copyReport()}>
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy report'}
          </ExportButton>
          <ExportButton onClick={() => window.print()}>
            <Printer size={15} aria-hidden="true" />
            Print / Save as PDF
          </ExportButton>
        </>
      }
    >
      {copyError && (
        <p className="mb-4 rounded-md border border-amber/60 bg-amber/10 px-3 py-2 text-sm">
          Copy did not work in this browser — Download Markdown saves the same report.
        </p>
      )}

      <div className="space-y-4">
        <ReportSection title="The ranking" accent={result.winner === 'tie' ? 'amber' : 'teal'}>
          <p className="font-display text-xl leading-snug font-bold tracking-tight">
            {verdict}
            <span className="ml-2 text-base font-normal text-muted">
              — {result.scoreA} point{result.scoreA === 1 ? '' : 's'} to {result.scoreB}
            </span>
          </p>
          <ol className="mt-3 list-decimal space-y-2 pl-5">
            {result.reasons.map((reason) => (
              <li key={reason} className="leading-relaxed text-ink-soft">
                {reason}
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-muted">
            Ranking computed in code from five rules — no model decided it.
            {winnerName ? ` ${winnerName} wins on the rules above, not on a feeling.` : ''}
          </p>
        </ReportSection>

        {offerSection(a, 'A')}
        {offerSection(b, 'B')}

        <ReportSection title="The facts, side by side" accent="muted">
          <dl className="divide-y divide-line">
            {result.rows.map((row) => {
              const evA = rowEvidence(a.facts, row.field);
              const evB = rowEvidence(b.facts, row.field);
              return (
                <div key={row.field} className="grid gap-2 py-3 first:pt-0 last:pb-0 sm:grid-cols-[130px_1fr_1fr] sm:gap-4">
                  <dt className="text-sm text-muted">{row.field}</dt>
                  <dd>
                    <p className="text-sm font-medium">
                      <span className="text-xs text-muted">{a.label} · </span>
                      {row.a}
                    </p>
                    {evA && (
                      <p className="mt-1 border-l-2 border-line pl-3 font-mono text-[13px] leading-relaxed text-ink-soft">
                        “{evA}”
                      </p>
                    )}
                  </dd>
                  <dd>
                    <p className="text-sm font-medium">
                      <span className="text-xs text-muted">{b.label} · </span>
                      {row.b}
                    </p>
                    {evB && (
                      <p className="mt-1 border-l-2 border-line pl-3 font-mono text-[13px] leading-relaxed text-ink-soft">
                        “{evB}”
                      </p>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </ReportSection>
      </div>

      <p className="mt-5 text-sm text-muted">
        Facts verified against each letter&rsquo;s exact words. OfferLens explains letters; it is not
        legal advice.
      </p>
    </ReportCard>
  );
}
