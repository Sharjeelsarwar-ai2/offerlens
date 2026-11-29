import type { RiskFlag } from '../core/rubric';

/**
 * The deep-dive answer (29 Nov 2026): its own clearly-separated
 * panel UNDER the flag card — never cramped inside the flag card.
 * The heading names the flag it explains, then the plain-words
 * explanation, then the clause quote it was checked against, so
 * the answer is explicit and the evidence is visible next to it.
 * The teal spine sets it apart from the flag card's amber spine.
 */
export default function DeepDivePanel({ flag, text }: { flag: RiskFlag; text: string }) {
  return (
    <section
      aria-label={`Deep-dive explanation for ${flag.rule}`}
      className="rounded-lg border border-line border-l-4 border-l-teal bg-surface-raised p-4 shadow-soft sm:p-5"
    >
      <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
        Deep-dive agent — plain-language explanation
      </p>
      <h3 className="mt-1 font-display text-xl font-bold tracking-tight">Deep-dive: {flag.rule}</h3>
      <p className="mt-3 whitespace-pre-line text-ink-soft">{text}</p>
      <div className="mt-4">
        <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
          Checked against this clause
        </p>
        <p className="mt-1 border-l-2 border-teal/60 pl-3 font-mono text-[13px] leading-relaxed text-ink-soft">
          {flag.quote ? `"${flag.quote}"` : 'Not stated in the letter'}
        </p>
      </div>
      <p className="mt-3 text-xs text-muted">Explained in plain words — not legal advice.</p>
    </section>
  );
}
