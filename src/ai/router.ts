/**
 * Step 2 — the routing logic. Pure decision code, written before any
 * prompt: for every Analyse press, where should extraction run?
 *
 * Controlled hybrid routing (teammate review, 26 Nov): prefer_on_device
 * is official but NEVER used for letter-bearing calls — its cloud
 * fallback fires automatically, breaking the promise that the letter
 * never leaves the device without explicit consent. The rule is
 * absolute: Nano available -> only_on_device; unavailable -> ask;
 * agree -> only_in_cloud; decline -> sent nowhere.
 */

export type NanoAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'unknown';

export type RouteMode = 'only_on_device' | 'only_in_cloud' | 'ask' | 'none';

export interface RouteDecision {
  mode: RouteMode;
  /** One-line reason the UI can show. */
  reason: string;
  /** Short label for the routing receipt (e.g. "On device"). */
  label: string;
}

/** On-device window must hold prompt + letter + JSON answer. */
export const ON_DEVICE_CHAR_LIMIT = 12000;

export interface RouteInput {
  availability: NanoAvailability;
  letterLength: number;
  online: boolean;
  cloudConsented: boolean;
  /** The user explicitly chose the cloud instead of a local run
      ("Use cloud instead"). Ask-first still applies: the consent
      panel must confirm before anything is sent. */
  cloudRequested?: boolean;
}

export function decideRoute(input: RouteInput): RouteDecision {
  const { availability, letterLength, online, cloudConsented, cloudRequested } = input;
  const chunked = letterLength > ON_DEVICE_CHAR_LIMIT;

  if (!online && availability !== 'available') {
    return {
      mode: 'none',
      reason: 'You are offline and on-device AI is not ready — analysis needs Nano or a connection. Nothing was sent anywhere.',
      label: 'Not run',
    };
  }

  // The user explicitly chose the cloud instead of a local run: ask
  // first (the consent panel), never silently run local, never send
  // without confirmation. Offline + cloud requested = honest stop.
  if (cloudRequested) {
    if (!online) {
      return {
        mode: 'none',
        reason: 'You chose the cloud, but you are offline — the cloud needs a connection. Nothing was sent anywhere.',
        label: 'Not run',
      };
    }
    if (availability === 'available' || availability === 'downloadable' || availability === 'downloading') {
      return {
        mode: 'ask',
        reason: 'You chose the cloud instead of on-device AI. Nothing leaves this device until you say so.',
        label: 'Needs your choice',
      };
    }
  }

  if (availability === 'available') {
    return {
      mode: 'only_on_device',
      reason: chunked
        ? 'On-device AI is ready. This letter is longer than the on-device limit, so it will be split into chunks first.'
        : 'On-device AI is ready. The letter stays on this device.',
      label: 'On device',
    };
  }

  if (availability === 'downloadable' || availability === 'downloading') {
    return {
      mode: 'only_on_device',
      reason: 'Preparing on-device AI — first run only. The download starts from your Analyse press.',
      label: 'On device',
    };
  }

  if (availability === 'unavailable' || availability === 'unknown') {
    if (cloudConsented) {
      return {
        mode: 'only_in_cloud',
        reason: 'On-device AI is not available on this browser, and you agreed to the cloud. The result will be labelled Cloud.',
        label: 'Cloud',
      };
    }
    return {
      mode: 'ask',
      reason: 'On-device AI is not available on this browser. Nothing leaves this device until you say so.',
      label: 'Needs your choice',
    };
  }

  return { mode: 'ask', reason: 'Could not check on-device AI. Nothing leaves this device until you say so.', label: 'Needs your choice' };
}

interface LanguageModelApi {
  availability: () => Promise<string>;
}

/**
 * Chrome Prompt API availability probe (Step 0/2). States:
 * unavailable / downloadable / downloading / available.
 * Returns 'unavailable' when the API does not exist on this browser.
 */
export async function probeNanoAvailability(): Promise<NanoAvailability> {
  const api = (globalThis as unknown as { LanguageModel?: LanguageModelApi }).LanguageModel;
  if (!api || typeof api.availability !== 'function') return 'unavailable';
  try {
    const state = await api.availability();
    if (state === 'available' || state === 'downloadable' || state === 'downloading' || state === 'unavailable') {
      return state;
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
}
