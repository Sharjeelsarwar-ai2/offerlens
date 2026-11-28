# OfferLens — #BuildHybridAI 2026

Decode an offer or internship letter into a plain fact sheet, flag risky clauses with the
exact quoted wording, and give you questions to ask HR — the letter itself never leaving
your device by default.

**Deadline:** submission closes 1 Dec 2026, 03:00 PKT. **Target:** Best Web / Chrome ($3,000).

## Status — Phase 2 built, live verification PARTLY BLOCKED (28 Nov 2026)

Phase 2 is **implemented and builds clean** (`npm run build` passes). Pure-function
tests: **45/45 pass** (`./node_modules/.bin/jiti test/phase2.test.ts` — router, one test
per rubric rule, all 6 gate-fix evidence checks, chunk-merge conflicts, save sanitising,
analytics, compare ranking, Q&A Fact lookup).

**Live verification so far (against the real Firebase + Supabase projects, 28 Nov):**

| Check | Result |
|---|---|
| App loads, no console errors, no failed requests | ✅ PASS |
| Sign-up (sharjeelsarwa12@gmail.com) | ✅ PASS — account created, confirmation email arrived 28 Nov 15:00:12 PKT |
| Login | ⏳ BLOCKED — email confirmation is ON; sign-in returns "Email not confirmed" (verified in 24s via the Supabase client). Confirm via the link in Gmail (message id `1a2219922740d4e6`), then login works. Test-account password is held by the parent agent, not stored in any file — change it after confirming. |
| Cloud extraction (clean sample, gate Letter 3) | ❌ **BLOCKED — App Check** (see below). No extraction has run live yet. |
| Decline path (user says NO to the cloud) | ✅ PASS — "Nothing was sent anywhere." shown; **zero** requests to Firebase AI / reCAPTCHA / App Check after declining. |
| Nano availability detection + ask-first fallback | ✅ PASS (code path) — Firefox has no Nano → decision `ask` → consent panel shown. Live Nano extraction was NOT run here (no Nano in this sandbox); the gate already passed 46/52 on the teammate's machine. |

### ⛔ Blocker: App Check token exchange fails (28 Nov, exact errors)

Cloud calls return:

```
[401 Unauthorized] Firebase App Check token is invalid. (AI/fetch-error)
  https://firebasevertexai.googleapis.com/v1beta/projects/offerlens-c87f6/models/gemini-3.5-flash-lite:generateContent
```

The root cause is one step earlier — the token exchange itself fails:

```
400 FAILED_PRECONDITION — content-firebaseappcheck.googleapis.com
  ".../exchangeRecaptchaEnterpriseToken"
  "Unable to call the reCAPTCHA Enterprise CreateAssessment method;
   ensure that the reCAPTCHA Enterprise API is enabled and that the
   site key is from the same project as the one containing this app."
```

What this rules out: **the model IDs are fine** — the requests reach the model
endpoints (a bad model ID would be 404, not 401). The reCAPTCHA script loads (200),
`grecaptcha` is present, but no App Check token is ever minted (IndexedDB has no
token). Both models fail identically (Flash first, then Flash-Lite fallback).

**Fix (in the Google Cloud / Firebase console, with project `offerlens-c87f6` selected):**

1. Enable the **reCAPTCHA Enterprise API** (Cloud Console → APIs & Services →
   Library → "reCAPTCHA Enterprise API" → Enable).
2. Check the Fraud Defense site key was created **in the offerlens-c87f6 project** —
   if it was created while a different project was selected, create a new Website
   key in offerlens-c87f6 and update both the Firebase App Check registration
   (App Check → Apps → offerlens-web → Fraud Defense) and `VITE_RECAPTCHA_ENTERPRISE_KEY`
   in `.env`.

After the fix, re-run the live test: `xvfb-run -a node test/live-stage2.mjs`
(it probes login, runs the cloud pipeline on the clean sample, then save → history
→ dashboard; results in `/tmp/offerlens-stage2.json`). Do NOT work around this with
a different provider or a non-Firebase model — the task forbids it.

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
