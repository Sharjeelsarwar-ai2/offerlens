# OfferLens

Decode an offer or internship letter into a plain fact sheet, flag risky clauses with the exact quoted wording, and give you questions to ask HR — the letter itself never leaving your device by default.

**Live:** https://offerlensai.vercel.app
**Built for:** #BuildHybridAI 2026 — Web track (Chrome + Gemini Nano 4)

## The problem

Offer and internship letters are written to be signed, not understood. Pay, hours, probation, notice period, bonds and certificates hide in dense paragraphs, and the risky parts rarely announce themselves. Most people sign first and discover the terms later.

OfferLens reads the letter for you and hands back the facts in plain language — what is promised, what is missing, and what to ask HR before signing.

## What it does

- **Fact sheet, not a summary.** Role, company, pay, hours, start and end dates, duration, probation, notice period, leave, bond, certificate and more — each with the exact sentence from the letter as evidence. Anything the letter does not state is marked "Not stated", never guessed.
- **Risk flags with receipts.** A deterministic rubric flags risky clauses — unpaid work, long probation, one-sided notice, bonds, missing certificates — each flag quoting the exact clause it comes from.
- **Questions to ask HR.** Every flag turns into a concrete question you can ask before signing.
- **Compare two offers.** Side-by-side fact sheets with a ranking and a verdict for each offer.
- **Ask follow-ups.** A Q&A agent answers questions about the letter, grounded in its text.
- **Plain-language deep-dives.** Any flag can be explained in plain words, checked against the clause it came from.
- **History and dashboard.** Signed-in users can save analyses, revisit them, and see their offers at a glance. Export any result as Markdown, copy it, or print / save as PDF.

## How it works

1. **Paste or upload.** Paste the letter text, or upload a PDF, DOCX or TXT file. Files are read in the browser; the text lands in the composer for review before anything runs.
2. **Extract.** Gemini Nano 4 reads the letter on-device and extracts the facts, guided by an explicit rule set — complete dates with year, duration derived from start and end dates, explicit negatives kept distinct from missing fields, each field kept to its own meaning.
3. **Verify.** Every extracted fact is checked against the letter — first by a code quote-check, then by a model pass. If the evidence is paraphrased, the app finds the sentence in the letter itself; facts that cannot be evidenced are kept as unverified, never silently dropped or invented. Conflicting values are kept as "needs review".
4. **Flag and ask.** The deterministic rubric scores the risks and builds the HR questions. No model scores risk; the rules are code.
5. **Results, progressively.** The extracted sheet appears the moment extraction finishes, in a "checking…" state, and is replaced by the verified result when verification completes.

### On-device first, cloud only with consent

- If Gemini Nano is available in the browser, the letter is analysed entirely on-device and never leaves the machine.
- If Nano is unavailable, the app asks first. Agree, and the analysis runs in the cloud through Firebase AI Logic; decline, and nothing is sent anywhere.
- Cloud models run only through Firebase AI Logic — no direct Gemini calls, no other AI SDK, no key in code. The deep-dive and Q&A agents use `gemini-3.5-flash-lite` and `gemini-3.5-flash` respectively, only after consent.

## Tech stack

| Layer | Technology |
|---|---|
| App | React 19 + Vite + TypeScript, Tailwind CSS v4 |
| On-device AI | Gemini Nano 4 via Firebase AI Logic |
| Cloud AI | `gemini-3.5-flash` / `gemini-3.5-flash-lite` via Firebase AI Logic |
| Auth & data | Supabase Auth + Postgres |
| Abuse protection | App Check with reCAPTCHA Enterprise (Fraud Defense) |
| Hosting | Vercel |

## Getting started

```bash
npm install
npm run dev      # local dev
npm run build    # production build (tsc + vite)
```

Create a `.env` file with:

```
VITE_FIREBASE_API_KEY
VITE_FIREBASE_AUTH_DOMAIN
VITE_FIREBASE_PROJECT_ID
VITE_FIREBASE_APP_ID
VITE_RECAPTCHA_ENTERPRISE_KEY
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
```

Backend: Firebase project `offerlens-c87f6` (App Check registered with reCAPTCHA Enterprise) and Supabase project `https://ewjsbgdxbyiphsfvmzcy.supabase.co` with `analyses` and `qa_messages` tables. Only the anon key is used in the app — the Supabase secret key must never go in the app or the repo.

## Project structure

```
src/
  ai/        - engine (the only Firebase AI Logic import), routing, extraction,
               evidence quote-check, upload (PDF/DOCX/TXT), pipeline
  agents/    - verify, compare, Q&A, deep-dive
  core/      - risk rubric, HR questions
  ui/        - app shell, agent rail, report components, theme
  pages/     - Analyse, Compare, Dashboard, History, Login
  auth/      - session state
  db/        - Supabase client, analyses, Q&A messages
test/        - unit tests (jiti) and live verification scripts
gate-runner.html - on-device extraction check in the browser
```

## Privacy & security

- The letter never leaves the device by default. Cloud analysis happens only after explicit consent, per run.
- The raw letter is never saved — only the extracted facts, flags and questions.
- Each user sees only their own saved analyses: row-level security plus an explicit owner filter on every read and delete.
- App Check is required for model calls; tokens are minted at startup and refreshed on failure.

## Team

Built by Muhammad Sharjeel Sarwar and Hasnain Ahmad for #BuildHybridAI 2026.
