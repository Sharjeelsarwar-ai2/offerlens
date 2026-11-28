# OfferLens — #BuildHybridAI 2026

Decode an offer or internship letter into a plain fact sheet, flag risky clauses with the
exact quoted wording, and give you questions to ask HR — the letter itself never leaving
your device by default.

**Deadline:** submission closes 1 Dec 2026, 03:00 PKT. **Target:** Best Web / Chrome ($3,000).

## Status — app shell + dark mode, Phase 2 verified (28 Nov 2026)

OfferLens is **live at https://offerlensai.vercel.app** in a Nexus-inspired app shell — sidebar with recent analyses, an always-visible "Agents at work" rail, the letter input first above the fold — with its own structure and identity, plus a dark/light mode toggle (choice remembered). Phase 2 is **verified end to end against the real Firebase + Supabase projects**: build clean, **69/69 pure tests pass** (`./node_modules/.bin/jiti test/phase2.test.ts`), cloud extraction + verification + save + history + dashboard all pass live, the two-account RLS test passes 5/5, and the App Check fix is confirmed (token exchange 200, cloud calls 200). The Day-1 gate passed 46/52 on the teammate's machine; the demo video and the final Devpost submission (due 1 Dec 2026, 03:00 PKT) are still to do.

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
- Model IDs `gemini-3.5-flash` / `gemini-3.5-flash-lite` are from Firebase's own docs
  and were NOT yet confirmed in the console — the first successful cloud call is the
  proof (blocked on App Check above, not on the model IDs).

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
                      (ReCaptchaEnterpriseProvider), generateModelText, model getters
  ai/router.ts      - Step 2 decision function (pure, tested)
  ai/extract.ts     - prompts (Rules 0-6), schema, chunking, retry, merge
  ai/evidence.ts    - shared code quote-check (all 6 gate fixes)
  ai/pipeline.ts    - runAnalysis(): extract -> verify -> rubric -> questions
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
  phase2.test.ts        - 45 pure tests (run: ./node_modules/.bin/jiti test/phase2.test.ts)
  live-stage1.mjs       - app load + sign-up probe (done 28 Nov)
  live-stage2.mjs       - login + cloud pipeline + save/history/dashboard (BLOCKED on
                          App Check + email confirmation; re-run after the fix)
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

## Still to do (after the App Check fix)

1. Re-run `live-stage2.mjs` — first real cloud extraction + verification + save
   round-trip + dashboard counts.
2. Two-account RLS test (guide final page).
3. Deploy to Vercel + public repo; demo video <3 min.
4. Teammate's gate rerun (target 52/52, capture Letter 2's certificate value).
5. Stretch agents S1–S3 only if P0 is done.
