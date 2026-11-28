import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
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

/**
 * App Check (Step 0, enforced from 2 Nov 2026). Fraud Defense —
 * reCAPTCHA Enterprise — site key from the environment. reCAPTCHA
 * Classic (v3) is deprecated and is NOT used. Initialised once, before
 * the first AI call, so the SDK attaches a valid App Check token to
 * every Firebase AI Logic request. If the site key is missing, App
 * Check is skipped (calls may still work while enforcement is off)
 * and the app reports it honestly instead of failing silently.
 */
export function isAppCheckConfigured(): boolean {
  return Boolean(import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY);
}

function ensureAppCheck(app: FirebaseApp): void {
  if (appCheckReady) return;
  const siteKey = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_KEY as string | undefined;
  if (!siteKey) return;
  try {
    initializeAppCheck(app, {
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

/** One single-turn text call. Returns the model's raw text. */
export async function generateModelText(model: GenerativeModel, prompt: string): Promise<string> {
  const result = await model.generateContent(prompt);
  return result.response.text();
}
