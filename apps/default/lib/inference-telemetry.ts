/**
 * inference-telemetry.ts — Session-scoped record of every Firebase AI Logic
 * request, plus the lane environment needed to interpret it.
 *
 * Why this exists: the hybrid split is the product, but `PREFER_ON_DEVICE`
 * falls back to the cloud *silently* by design. Without a record of what each
 * request actually did, "it ran on your device" is a claim in a README —
 * and a demo where the fallback fired looks identical to one where it
 * didn't. The transmission pill reports the persisted lane of one
 * transmission; this module reports the live lane of every request, which is
 * the difference between a screenshot and evidence.
 *
 * Deliberately minimal:
 * - In memory only. Nothing is persisted and nothing is sent anywhere — this
 *   is diagnostics, not analytics, which keeps the privacy claim honest.
 * - Bounded ring buffer, newest first, so a long session cannot grow it.
 * - Prompt/response content is never recorded; only shape, timing and lane.
 */

import { useSyncExternalStore } from "react";
import { Platform } from "react-native";
import { getAIProvider } from "@/lib/ai";
import { FIREBASE_APPCHECK_SITE_KEY } from "@/lib/firebase-config";

/** Which feature made the call. */
export type InferenceSurface =
  | "transmission"
  | "synthesis"
  | "acknowledgement"
  | "confession"
  | "tts"
  | "image";

/** Which side of the split served it — mirrors `InferenceSource`. */
export type InferenceLane = "on_device" | "in_cloud";

export interface InferenceRecord {
  /** Monotonic per-session id, newest highest. */
  id: number;
  /** Epoch ms at completion. */
  at: number;
  surface: InferenceSurface;
  tier: "free" | "awakened";
  /** The mode we asked for, e.g. "prefer_on_device". */
  requested: string;
  /** The lane that actually served it, when the SDK reported one. */
  lane?: InferenceLane;
  /** Cloud model id, when a cloud-hosted model was involved. */
  model?: string;
  latencyMs: number;
  ok: boolean;
  /** Short operator note — parse fallback, error message. Never content. */
  detail?: string;
}

const MAX_RECORDS = 25;

let records: InferenceRecord[] = [];
let sequence = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

/**
 * Record one request. Safe to call from anywhere — never throws, and a
 * telemetry failure must never affect the request it is describing.
 */
export function recordInference(
  input: Omit<InferenceRecord, "id" | "at">,
): void {
  try {
    const record: InferenceRecord = {
      ...input,
      id: ++sequence,
      at: Date.now(),
      latencyMs: Math.max(0, Math.round(input.latencyMs)),
      detail: input.detail ? input.detail.slice(0, 160) : undefined,
    };
    records = [record, ...records].slice(0, MAX_RECORDS);
    emit();
  } catch {
    // Diagnostics are never load-bearing.
  }
}

export function getInferenceRecords(): InferenceRecord[] {
  return records;
}

export function clearInferenceRecords(): void {
  records = [];
  emit();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Live records, newest first. Re-renders the panel as requests complete. */
export function useInferenceRecords(): InferenceRecord[] {
  return useSyncExternalStore(subscribe, getInferenceRecords, getInferenceRecords);
}

/** The newest record for one surface, or null when it has not run yet. */
export function getLatestRecordForSurface(
  surface: InferenceSurface,
): InferenceRecord | null {
  return records.find((record) => record.surface === surface) ?? null;
}

/**
 * The record behind the settled letter's receipt: the newest transmission
 * request this session. Reactive, so the receipt updates the moment the
 * request that wrote today's letter completes.
 */
export function useLatestTransmissionRecord(): InferenceRecord | null {
  const record = useInferenceRecords().find(
    (r) => r.surface === "transmission",
  );
  return record ?? null;
}

// ─── Panel visibility ─────────────────────────────────────────────────────────
//
// The trigger (the inference pill) lives deep inside the transmission player,
// and the panel is mounted once at the root. Rather than thread a modal
// callback through several layers, both read this one signal.

let panelOpen = false;
const panelListeners = new Set<() => void>();

function emitPanel() {
  for (const listener of panelListeners) listener();
}

export function openInferencePanel(): void {
  panelOpen = true;
  emitPanel();
}

export function closeInferencePanel(): void {
  panelOpen = false;
  emitPanel();
}

function subscribePanel(listener: () => void): () => void {
  panelListeners.add(listener);
  return () => {
    panelListeners.delete(listener);
  };
}

function getPanelOpen(): boolean {
  return panelOpen;
}

export function useInferencePanelOpen(): boolean {
  return useSyncExternalStore(subscribePanel, getPanelOpen, getPanelOpen);
}

// ─── Lane environment ─────────────────────────────────────────────────────────
//
// The three things that decide whether on-device can fire at all. All of them
// fail silently in production, so the panel reports them explicitly: a build
// with no App Check credential, or a Chrome without the Prompt API, behaves
// exactly like a healthy one right up until it never runs on-device.

export interface LaneEnvironment {
  provider: string;
  appCheck: "debug-token" | "recaptcha" | "missing";
  /** Whether Chrome's Prompt API global exists in this document. */
  promptAPI: "present" | "absent";
  /** `LanguageModel.availability()` result, when it exists. */
  availability?: string;
  /** Whether an Origin-Trial meta tag is present (required off localhost). */
  originTrial: "present" | "absent" | "not-web";
  platform: string;
}

/** Minimal shape of the Prompt API global — not in TS's lib.dom yet. */
interface LanguageModelGlobal {
  availability?: () => Promise<string>;
}

export async function readLaneEnvironment(): Promise<LaneEnvironment> {
  const hasDebugToken = Boolean(
    process.env.EXPO_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN,
  );
  // The production key is committed (see `firebase-config.ts`) precisely
  // because a key that only lives in a hosting dashboard silently disappears
  // from deployed builds; an env override still wins.
  const hasSiteKey = Boolean(
    FIREBASE_APPCHECK_SITE_KEY ||
      process.env.EXPO_PUBLIC_FIREBASE_APPCHECK_SITE_KEY,
  );

  let promptAPI: LaneEnvironment["promptAPI"] = "absent";
  let availability: string | undefined;
  let originTrial: LaneEnvironment["originTrial"] = "not-web";

  if (Platform.OS === "web" && typeof document !== "undefined") {
    originTrial = document.querySelector('meta[http-equiv="origin-trial"]')
      ? "present"
      : "absent";

    const languageModel = (
      globalThis as { LanguageModel?: LanguageModelGlobal }
    ).LanguageModel;
    if (languageModel && typeof languageModel.availability === "function") {
      promptAPI = "present";
      try {
        availability = await languageModel.availability();
      } catch {
        availability = "probe-failed";
      }
    }
  }

  return {
    provider: getAIProvider(),
    appCheck: hasDebugToken
      ? "debug-token"
      : hasSiteKey
        ? "recaptcha"
        : "missing",
    promptAPI,
    availability,
    originTrial,
    platform: Platform.OS,
  };
}
