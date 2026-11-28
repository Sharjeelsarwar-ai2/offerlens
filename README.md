# OfferLens — #BuildHybridAI 2026

Decode an offer or internship letter into a plain fact sheet, flag risky clauses with the
exact quoted wording, and give you questions to ask HR — the letter itself never leaving
your device by default.

**Deadline:** submission closes 1 Dec 2026, 03:00 PKT. **Target:** Best Web / Chrome ($3,000).

## Status — full-app redesign live, Phase 2 verified (28 Nov 2026, night)

OfferLens is **live at https://offerlensai.vercel.app** — teal-forward identity (deep teal #00695C primary, bright teal #00B8A9, amber secondary only) in its own app shell: a foldable sidebar (collapses to a compact rounded dark strip, smooth 300ms animation), an always-visible "Agents at work" rail, a dark/light mode toggle (choice remembered), and a **visible pipeline stepper on the Analyse page** — Extractor → Verifier → Risk check, each with what it does, where it runs, and its live status/result, plus the Comparison / Q&A / Deep-dive agents after the fact sheet. The Analyse page is restructured as compact header → composer card (big input, pill Analyse inside it, upload in the toolbar) → pipeline stepper → Try one, all fully visible at 1440×900; when a run completes the page scrolls to the results, and when Nano is available the composer offers a "Use cloud instead" choice (default stays local, cloud only via the ask-first consent panel); the workspace has a faint dot-grid background in both modes. Phase 2 is **verified end to end against the real Firebase + Supabase projects**: build clean, **101/101 pure tests pass** (`./node_modules/.bin/jiti test/phase2.test.ts`), cloud extraction + verification + save + history + dashboard all pass live, the two-account RLS test passes 5/5. **29 Nov 2026:** ownership is now enforced twice — the RLS policies plus an explicit owner filter on every read/delete in `src/db/analyses.ts` and `src/db/qa.ts`, so the app never asks for another user's rows even if RLS were ever misconfigured. A same-analysis-in-both-accounts report investigated the same day was found to be no leak: the BrightPath row is owned by sharjeelsarwa12 (saved 28 Nov during Phase 2 verification) and each account sees only its own rows — verified as A via PostgREST (BrightPath only) and as B in the live browser (SwiftHire only). **Full-app redesign (28 Nov 2026, night):** one report language across every page (`src/ui/Report.tsx` — header strip with dots/kicker/serif title/date, meta line, export row, sections with a coloured left border). The Compare result is a **Comparison Report** document — ranking + each offer's verdict + the facts side by side with the exact letter sentences, and working exports (Download Markdown + Copy, both from one pure builder in `src/ui/comparisonReport.ts`, 10/10 tests; Print / Save as PDF via a print stylesheet that hides the shell chrome and forces light paper). The Dashboard is a report, not a stat grid: one summary strip with the real numbers, recent analyses as report rows, and a designed empty state instead of a wall of zeros. History, History detail, ResultView (fact sheet opens as a document; high flags carry an amber spine), Privacy (one section per promise) and the auth screens share the same language; the routing receipt on Analyse is one compact strip. Comparison rows now format pay as "Rs 120,000" and hours as "40 hours" (`src/agents/compare.ts`). Verified with screenshots read by hand (desktop light + dark, mobile 390px, print emulation) and zero console/page errors; the export buttons were clicked in a real browser (Markdown downloads, Copy flips to "Copied"). **Progressive results (28 Nov 2026, night):** the extracted sheet reaches the screen the moment extraction finishes (the `onExtracted` event in `src/ai/pipeline.ts`), shown in a "checking…" state — no flags, no questions, no Save button — until the verified result replaces it, and the page scrolls to it on arrival; an honest time hint runs during the run ("a few minutes" on-device, "under a minute" on cloud). The intermediate state is verified at the component level (real `ResultView` + real CSS) and the cloud time hint was seen live in a real run; a live end-to-end intermediate run is still blocked in the sandbox by the App Check 401, so the auto-scroll on the intermediate event awaits a real browser. **Prompt v3 (28 Nov 2026, evening):** Rules 12–16 (complete dates with year; fixed-term internships never get a probation/ongoing tag; duration arithmetic; explicit negatives vs missing; field purity) plus a strengthened null rule for `is_unpaid`/`notice_period` and a location rule that prefers the stated work location (closing block only as fallback) — all in `src/ai/extract.ts`, mirrored in `gate-runner.html` (Prompt v3), with deterministic guards in `src/ai/evidence.ts`. The teammate's Prompt v3 rerun scored **51/52 PASS** (98.08%, near-perfect); the Prompt v2 rerun scored 43/52. **Prompt v4 (29 Nov 2026):** Rule 17 — derive the duration from the start and end dates when the letter states both but never states a duration (the cloud check on Letter 2 found the model leaving it "Not specified"); the verifier accepts a derived duration when both dates appear in the letter (`src/agents/verify.ts`). The sandbox cloud letter checks were blocked by an App Check 401 on every attempt (sandbox-only — the live site's App Check is proven working on real browsers); the three letters were then verified in Sharjeel's own Chrome on 29 Nov 2026 — 12/13 v3-targeted fields, the one miss being Letter 2's duration, which Rule 17 now covers. **App Check — FIXED on the live site (28 Nov 2026 ~19:07 PKT):** the reCAPTCHA Enterprise key's domain allowlist was missing `offerlensai.vercel.app` (only `localhost` was listed); the domain was added in the Google Cloud Console and live sample analyses have succeeded since (45s, 83s, 100s runs). The Day-1 gate passed 46/52 on the teammate's machine; the demo video and the final Devpost submission (due 1 Dec 2026, 03:00 PKT) are still to do.

## The Day-1 gate — PASSED 28 Nov 2026 (46/52 = 88.46%)

Threshold 42/52 (80%) — **no pivot to FieldScribe.** Letter scores: Progree 5/6,
Devixo 5/7 (provisional — certificate value not in the audit record; pass holds even
if it drops a point), Clean 13/14, Risky 11/11, Long 12/14. Six fixable errors are
recorded in `gate-result.md` and **baked into the extraction prompt/rules** in
`src/ai/extract.ts` (Rules 0–6) and the shared evidence check in `src/ai/evidence.ts`:
(1) missing salary → `is_unpaid` null, never guessed; (2) type maps to the enum
job/internship/other, never "Full-time"; (3) role from the real title, never the
greeting; (4) duration is the span, not an end date; (5) notice captures both the
probation and post-probation periods; (6) annual leave ≠ certificate_promised,
termination rights ≠ notice_period. Full report + rerun pack: `gate-result.md`,
`gate-rerun-pack.md`. Gate pack: `~/workspace/goals/ai-web-applications-and-hackathon-projects/files/offerlens-day1-gate-pack.md`.

## Setup — done (28 Nov 2026)

- Firebase project **offerlens-c87f6**, web app **offerlens-web**; App Check registered
  with **Fraud Defense (reCAPTCHA Enterprise)** — site key in `.env`
  (`VITE_RECAPTCHA_ENTERPRISE_KEY`). reCAPTCHA Classic is deprecated — do not use the
  v3 provider.
- Supabase project `https://ewjsbgdxbyiphsfvmzcy.supabase.co` — anon key in `.env`.
  Tables `analyses` + `qa_messages` created; SQL ran clean. **Anon key only — the
  secret key must never go in the app.**
- All values live in `.env` (gitignored). Never commit or log them.
- Firebase console layout changed since the guide: no "Build" section — Firebase AI
  Logic is under **AI services**, App Check under **Security**.
- Model IDs `gemini-3.5-flash` / `gemini-3.5-flash-lite` are confirmed by repeated
  successful cloud calls since 28 Nov 15:37 PKT (extraction + verification live).
  App Check tokens are minted at startup (`initAppCheckEarly()` in `src/main.tsx`)
  and a model call that fails with a 401 App Check error is retried once with a
  force-refreshed token (`src/ai/engine.ts`).

## Team split (27 Nov 2026)

- **Sharjeel — cloud part:** cloud models via Firebase AI Logic (deep-dive, Q&A agent
  model). His laptop is 8 GB RAM, below Nano's 16 GB bar, so he does not run Nano.
- **Teammate — on-device part:** Nano extraction, on-device routing, verification
  agent's Nano pass (16 GB RAM machine).

## Model map

| Job | Model / engine | Where |
|---|---|---|
| Extract facts | Gemini Nano 4 (on-device) or `gemini-3.5-flash` (cloud fallback) | Firebase AI Logic |
| Score risks, build questions | No model — deterministic rubric in code | Browser |
| Plain-language deep-dive | `gemini-3.5-flash-lite` (named explicitly) | Cloud, by consent |
| Verify facts | Code quote-check first, then one-field-per-call model pass (Flash, Flash-Lite fallback) | On-device first / cloud by consent |
| Compare / Q&A wording | `gemini-3.5-flash` (dedicated agent model) | Cloud, by consent |
| Accounts, history, dashboard | Supabase Auth + Postgres — no AI | Supabase cloud |

**Design decision (recorded):** the guide names no cloud extraction model — cloud
extraction uses the dedicated agent model (`gemini-3.5-flash`), with Flash-Lite as the
fallback, matching the verification agent's routing.

**Hard rules:** ALL AI inference goes through Firebase AI Logic — no direct Gemini calls,
no other AI SDK, no key in code. Controlled hybrid routing only: Nano available →
`only_on_device`; unavailable → ask; agree → `only_in_cloud`; decline → sent nowhere.
`prefer_on_device` is never used for letter-bearing calls. The risk rubric is
deterministic code, never AI scoring. Every field is `{value, evidence, status,
candidates}` with the exact letter sentence as evidence; missing = null, never guessed.
Chunk merging keeps conflicts as `needs_review` (no first-wins). The raw letter is NEVER
saved — facts + flags only. App Check is required.

## File layout

```
src/
  ai/engine.ts      - the ONLY file that imports Firebase AI Logic; App Check init
                      (ReCaptchaEnterpriseProvider), early token warm-up, 401 retry
                      with force-refreshed token, generateModelText, model getters
  ai/router.ts      - Step 2 decision function (pure, tested)
  ai/extract.ts     - prompts (Rules 0-11), schema, chunking, retry, merge
  ai/evidence.ts    - shared code quote-check (all gate fixes + Rules 8-11 guards)
  ai/activity.ts    - AgentTrail: per-step queued/working/done with timestamps
  ai/upload.ts      - on-device PDF/DOCX/TXT text extraction (pdf.js, mammoth)
  ai/pipeline.ts    - runAnalysis(): extract -> verify -> rubric -> questions,
                      emitting structured agent events to the rail
  ui/AppShell.tsx   - foldable sidebar, top bar (auth + theme toggle), agent rail,
                      bottom status line
  ui/AgentRail.tsx  - always-visible "Agents at work" rail (idle plan included)
  ui/AgentTrail.tsx - inline trail for a run (kept after the run)
  ui/theme.ts + ThemeToggle.tsx - dark/light mode, persisted, OS default
  ui/ + pages/      - ResultView, QaPanel, Analyse, Compare, Dashboard,
                      History, HistoryDetail, Login
  core/rubric.ts    - Step 4 rules (pure, one test per rule)
  core/questions.ts - flags -> questions for HR
  agents/           - verify.ts (Step 14), compare.ts (Step 15), qa.ts (Step 16),
                      deepdive.ts (Step 5)
  ui/ + pages/      - ResultView, QaPanel, Analyse, Compare, Dashboard,
                      History, HistoryDetail, Login
  auth/AuthProvider.tsx - session state (Step 11); db/client.ts - ONLY Supabase client
  db/analyses.ts    - save / list / get / delete + analytics counts
  db/qa.ts          - save / load / delete Q&A messages per analysis
test/
  phase2.test.ts        - 71 pure tests (run: ./node_modules/.bin/jiti test/phase2.test.ts)
  live-stage2.mjs       - login + cloud pipeline + save/history/dashboard (done 28 Nov)
  live-stage3.mjs       - login retry (60s) + full cloud error capture (done 28 Nov)
  live-stage4.mjs       - App Check diagnostic: script load, token minting (done 28 Nov)
  live-stage5.mjs       - decline path: nothing sent anywhere (done 28 Nov)
  live-supabase-login.ts - Node-side sign-in timing probe (done 28 Nov)
```

## Commands

```bash
npm install
npm run dev      # local dev
npm run build    # production build (tsc + vite)
```

## Build guide

The full 27-page v5 FINAL guide lives in the goal workspace:
`~/workspace/goals/ai-web-applications-and-hackathon-projects/files/offerlens-build-guide/`

## Still to do

1. Deploy to Vercel (push auto-deploys) + live App Check proof (3 successful sample
   analyses in a row from a fresh load) + demo video <3 min.
2. Teammate's final gate rerun with Prompt v4 (`gate-runner.html` in the repo; target 52/52). The Prompt v2 rerun scored 43/52 PASS; Letter 2's certificate value is settled: Certificate of Completion + Letter of Recommendation.
3. Stretch agents S1–S3 only if P0 is done.
