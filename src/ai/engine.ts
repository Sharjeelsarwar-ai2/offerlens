import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  getToken,
  type AppCheck,
} from 'firebase/app-check';
import { getAI, getGenerativeModel, GoogleAIBackend, type GenerativeModel } from 'firebase/ai';

/**
 * The ONLY file that imports Firebase AI Logic (guide appendix).
 * ALL AI inference goes through Firebase AI Logic — no direct Gemini
 * calls, no other AI SDK, no key in code. If a feature cannot go
 * through it, it does not ship.
 *
 * Model IDs (guide, verified against official docs 26 Nov 2026):
 * re-confirm both in the Firebase console at Step 0 — models retire.
 * First live proof of both IDs is the Phase 2 test run (28 Nov 2026):
 * see README for the exact result.
 */
export const AGENT_MODEL_ID = 'gemini-3.5-flash';
export const DEEP_DIVE_MODEL_ID = 'gemini-3.5-flash-lite';

export type InferenceSource = 'ON_DEVICE' | 'IN_CLOUD';

export class FirebaseNotConfiguredError extends Error {
  constructor() {
    super('Firebase is not connected yet — the Firebase project still needs to be created.');
    this.name = 'FirebaseNotConfiguredError';
  }
}

export function isFirebaseConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_FIREBASE_API_KEY &&
      import.meta.env.VITE_FIREBASE_PROJECT_ID &&
      import.meta.env.VITE_FIREBASE_APP_ID,
  );
}

function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) return null;
  if (getApps().length > 0) return getApps()[0] as FirebaseApp;
  return initializeApp({
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string,
    appId: import.meta.env.VITE_FIREBASE_APP_ID as string,
  });
}

let appCheckReady = false;
// initializeAppCheck returns the AppCheck instance — this SDK
// version has no getAppCheck() getter, so the instance is kept
// here for the force-refresh in refreshAppCheckToken().
let appCheckInstance: AppCheck | null = null;

/**
 * App Check (Step 0, enforced from 2 Nov 2026). Fraud Defense —
 * reCAPTCHA Enterprise — site key from the environment. reCAPTCHA
 * Classic (v3) is deprecated and is NOT used. Initialised once, before
 * the first AI call, so the SDK attaches a valid App Check token to
 * every Firebase AI Logic request. If the site key is missing, App
 * Check is skipped (calls may still work while enforcement is off)
 * and the app reports it honestly instead of failing silently.
 *
 * 28 Nov 2026 — first-call 401s ("Firebase App Check token is
 * invalid") hit the live site intermittently: the token minted at
 * first use can be stale by the time the model call reaches Vertex
 * AI. Two defences: (a) the app now initialises App Check at
 * startup (see initAppCheckEarly, called from main.tsx) so the
 * reCAPTCHA widget is ready before any run; (b) generateModelText
 * retries a 401 once with a force-refreshed token (see below).
 * Neither changes the site key, the project, or any model ID.
 */
export function isAppCheckConfigured(): boolean {
  return Boolean(import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY);
}

export function ensureAppCheck(app: FirebaseApp): void {
  if (appCheckReady) return;
  const siteKey = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY as string | undefined;
  if (!siteKey) return;
  try {
    appCheckInstance = initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
    appCheckReady = true;
  } catch {
    // App Check already initialised elsewhere, or the provider
    // rejected the key — do not block the AI call; the error will
    // surface from the call itself if enforcement is on.
    appCheckReady = true;
  }
}

/**
 * Initialise App Check at app startup (called once from main.tsx),
 * and warm one token in the background so the first AI call does
 * not have to wait on the reCAPTCHA widget. Fire-and-forget: a
 * warm-up failure is ignored — the call itself mints on demand.
 */
export function initAppCheckEarly(): void {
  try {
    const app = getFirebaseApp();
    if (!app || !isAppCheckConfigured()) return;
    ensureAppCheck(app);
    if (appCheckInstance) void getToken(appCheckInstance).catch(() => undefined);
  } catch {
    // Never block startup on App Check.
  }
}

/** Force a fresh App Check token (new reCAPTCHA token + exchange). */
export async function refreshAppCheckToken(): Promise<boolean> {
  try {
    const app = getFirebaseApp();
    if (!app || !isAppCheckConfigured()) return false;
    ensureAppCheck(app);
    if (!appCheckInstance) return false;
    await getToken(appCheckInstance, true);
    return true;
  } catch {
    return false;
  }
}

/** True when an error is a 401 from an invalid App Check token. */
export function isAppCheckTokenError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /401/.test(message) && /app check/i.test(message);
}

function requireAI() {
  const app = getFirebaseApp();
  if (!app) throw new FirebaseNotConfiguredError();
  ensureAppCheck(app);
  return getAI(app, { backend: new GoogleAIBackend() });
}

/**
 * Extraction — device first. Controlled routing (Step 2):
 * only_on_device when Nano is available. Never prefer_on_device
 * for letter-bearing calls — its cloud fallback fires automatically.
 */
export function getNanoModel(): GenerativeModel {
  const ai = requireAI();
  return getGenerativeModel(ai, { mode: 'only_on_device' });
}

/** Agent features (Steps 15–16, S1) — cloud only, by consent. */
export function getAgentModel(): GenerativeModel {
  const ai = requireAI();
  return getGenerativeModel(ai, { mode: 'only_in_cloud', model: AGENT_MODEL_ID });
}

/** Cloud deep-dive (Step 5) — called ONLY after the user presses the button. */
export function getDeepDiveModel(): GenerativeModel {
  const ai = requireAI();
  return getGenerativeModel(ai, { mode: 'only_in_cloud', model: DEEP_DIVE_MODEL_ID });
}

/**
 * Cloud extraction (Step 2, consent path). The guide names no cloud
 * extraction model: extraction is Nano's job on-device. When the user
 * explicitly agrees to the cloud instead, the dedicated agent model
 * (Gemini 3.5 Flash) runs it — it is the strongest model the guide
 * names, and the fallback chain below keeps the agent rule
 * (Flash → Flash-Lite → no-model mode). The letter is sent only after
 * the consent moment in the router; this getter never decides that.
 */
export function getCloudExtractionModel(): GenerativeModel {
  return getAgentModel();
}

/** Cloud extraction fallback: Flash-Lite, then no-model mode. */
export function getCloudExtractionFallbackModel(): GenerativeModel {
  return getDeepDiveModel();
}

/**
 * One single-turn text call. Returns the model's raw text.
 *
 * 401 retry: if the call fails with an invalid App Check token,
 * force a fresh token and try the exact same call once more. A
 * stale first token is the known intermittent failure (28 Nov
 * 2026); a second 401 means the fresh token was rejected too, and
 * the error is thrown as-is — retrying further would only repeat
 * the same rejection. On-device (Nano) calls never carry an App
 * Check token, so this path cannot trigger for them.
 */
export async function generateModelText(model: GenerativeModel, prompt: string): Promise<string> {
  try {
    const result = await model.generateContent(prompt);
    return result.response.text();
  } catch (error) {
    if (!isAppCheckTokenError(error)) throw error;
    const refreshed = await refreshAppCheckToken();
    if (!refreshed) throw error;
    const result = await model.generateContent(prompt);
    return result.response.text();
  }
}
