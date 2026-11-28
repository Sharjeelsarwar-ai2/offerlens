import { useState, type FormEvent } from 'react';
import { MessageCircleQuestion, Send } from 'lucide-react';
import { askQuestion, type QaAnswer } from '../agents/qa';
import { saveQaMessage, type QaMessage } from '../db/qa';
import type { ExtractedFacts } from '../ai/extract';
import type { RiskFlag } from '../core/rubric';

/**
 * Step 16 — "Ask about this letter" panel. Q&A is a cloud feature,
 * started only when the user opens the panel and agrees (the checkbox
 * below). With the box off, the panel is Fact lookup: the question is
 * matched in code against verified facts and flags. Unanswerable
 * questions get the not-in-the-letter reply and join the Questions
 * list. For a saved analysis, each exchange is saved to qa_messages
 * (question + answer only — never the raw letter).
 */

export interface QaPanelProps {
  facts: ExtractedFacts;
  flags: RiskFlag[];
  /** When set, each exchange is saved to this analysis's thread. */
  savedAnalysisId?: string | null;
  initialMessages?: QaMessage[];
  onUnanswerable?: (question: string) => void;
}

interface ChatMessage extends QaAnswer {
  question: string;
}

function starterQuestions(facts: ExtractedFacts, flags: RiskFlag[]): string[] {
  const starters: string[] = [];
  const topHigh = flags.find((f) => f.severity === 'high');
  if (topHigh) starters.push(`What does "${topHigh.rule}" mean for me?`);
  if ((facts.pay_amount?.value ?? null) === null) {
    starters.push('Does the letter say how much I will be paid?');
  }
  if ((facts.notice_period?.value ?? null) === null) {
    starters.push('What happens if I leave early?');
  }
  if ((facts.certificate_promised?.value ?? null) === null && facts.type?.value === 'internship') {
    starters.push('Do I get a certificate?');
  }
  return starters.slice(0, 3);
}

export default function QaPanel({ facts, flags, savedAnalysisId, initialMessages, onUnanswerable }: QaPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(
    (initialMessages ?? []).map((m) => ({ question: m.question, answer: m.answer, quote: null, notInLetter: false })),
  );
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [cloudOn, setCloudOn] = useState(false);
  const [saveNote, setSaveNote] = useState<string | null>(null);

  const starters = starterQuestions(facts, flags);

  async function ask(question: string) {
    const trimmed = question.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    setInput('');
    try {
      const answer = await askQuestion(trimmed, facts, flags, { cloudConsented: cloudOn });
      setMessages((prev) => [...prev, { ...answer, question: trimmed }]);
      if (answer.notInLetter) onUnanswerable?.(trimmed);
      if (savedAnalysisId) {
        try {
          await saveQaMessage(savedAnalysisId, trimmed, answer.answer);
          setSaveNote(null);
        } catch {
          setSaveNote('This answer was not saved — check your connection and try again.');
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          question: trimmed,
          answer: 'Could not get an answer right now — the result above still stands.',
          quote: null,
          notInLetter: false,
        },
      ]);
    }
    setBusy(false);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(input);
  }

  return (
    <section className="mt-10 rounded-lg border border-line bg-white p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <MessageCircleQuestion size={18} aria-hidden="true" />
        Ask about this letter
      </h2>
      <p className="mt-1 text-sm text-muted">
        Answers come only from the facts and quotes above. If the letter does not say it, the
        answer says so — and the question joins your list for HR.
      </p>

      <label className="mt-3 flex items-start gap-2 text-sm text-ink-soft">
        <input
          type="checkbox"
          checked={cloudOn}
          onChange={(e) => setCloudOn(e.target.checked)}
          className="mt-0.5 accent-teal-700"
        />
        <span>
          Use cloud AI for answers — sends only the facts and quotes, never the letter. Off means
          Fact lookup: your question is matched against the facts on this device.
        </span>
      </label>

      {starters.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {starters.map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy}
              onClick={() => void ask(s)}
              className="rounded-full border border-line bg-paper px-3 py-1.5 text-sm hover:border-teal-dark disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 space-y-3">
        {messages.map((m, i) => (
          <div key={i} className="rounded-md border border-line bg-paper p-3">
            <p className="text-sm font-medium">{m.question}</p>
            <p className="mt-1 text-sm whitespace-pre-line text-ink-soft">{m.answer}</p>
            {m.quote && (
              <p className="mt-1 border-l-2 border-line pl-3 text-sm text-ink-soft italic">“{m.quote}”</p>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about this letter…"
          aria-label="Ask about this letter"
          className="min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-sm placeholder:text-muted focus:border-teal-dark"
        />
        <button
          type="submit"
          disabled={busy || input.trim().length === 0}
          className="flex items-center gap-1.5 rounded-lg bg-teal px-4 py-2 text-sm font-medium text-white hover:bg-teal-dark disabled:opacity-50"
        >
          <Send size={15} aria-hidden="true" />
          Ask
        </button>
      </form>
      {saveNote && <p className="mt-2 text-xs text-muted">{saveNote}</p>}
      {!savedAnalysisId && (
        <p className="mt-2 text-xs text-muted">Save this analysis to keep this chat in your history.</p>
      )}
    </section>
  );
}
