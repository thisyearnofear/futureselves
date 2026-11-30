/**
 * use-ondevice-readiness.ts
 *
 * Provider-agnostic replacement for `use-qvac-prewarm.ts`. Surfaces the
 * readiness of the on-device inference lane so cold starts are announced
 * (per `docs/edge-ai-qvac.md` §3.5 #6 — a long cold start is fine if
 * shown, fatal if hidden).
 *
 * Backends by provider mode:
 * - `local` (QVAC, dormant) → delegates to `useQVACPrewarm`.
 * - `firebase` + native → `expo-ai`: `getAvailabilityAsync()` checks
 *   AICore/Gemini Nano on Android / Apple Foundation Models on iOS;
 *   `prepareAsync({allowDownload: true})` auto-triggers the Android
 *   download with progress (Apple manages its own model delivery).
 *   TTS/STT are OS-level → always "ready".
 * - `firebase` + web → Chrome's Prompt API. `LanguageModel.availability()`
 *   reports whether Gemini Nano is already on the machine; if it is only
 *   `downloadable` we start the download and report progress. This is a
 *   large one-time download, and a hidden one looks like a hang — which is
 *   exactly the failure mode this module exists to prevent.
 *   No Prompt API (Safari, Firefox, older Chrome) → "ready", because those
 *   requests are served by the cloud lane and there is no download to wait for.
 * - other modes → nothing to pre-warm → all "ready".
 *
 * Returns the same `{llm, tts, stt, isReady}` shape as `useQVACPrewarm`
 * so `OnDeviceReadinessProvider` / `ColdStartProgress` work unchanged.
 */

import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { isFirebaseMode, isLocalMode } from "@/lib/ai";
import type { QVACModelState } from "@/lib/qvac";
import { useQVACPrewarm } from "@/hooks/use-qvac-prewarm";

export interface UseOnDeviceReadinessOptions {
  personaId: string | null;
  disabled?: boolean;
}

const READY: QVACModelState = Object.freeze({ status: "ready" });

/**
 * Native on-device readiness → QVACModelState-compatible lane.
 * `prepareAsync` runs in the foreground (ML Kit requirement) and reports
 * progress as a 0–1 fraction or null. On iOS Apple manages model
 * preparation itself — `getAvailabilityAsync` is the check.
 */
function useExpoAIReadiness(enabled: boolean): QVACModelState {
  const [state, setState] = useState<QVACModelState>({ status: "idle" });
  const startedRef = useRef(false);

  useEffect(() => {
    if (!enabled || startedRef.current) return;
    startedRef.current = true;
    void (async () => {
      try {
        setState({ status: "loading" });
        const { getAvailabilityAsync, prepareAsync } = await import("expo-ai");
        const availability = await getAvailabilityAsync();
        if (availability.status === "available") {
          setState({ status: "ready" });
          return;
        }
        if (availability.status === "unavailable") {
          setState({
            status: "error",
            error: availability.reason ?? "On-device model unavailable",
          });
          return;
        }
        // downloadable | downloading | not-ready → prepare (downloads)
        const prepared = await prepareAsync({
          allowDownload: true,
          onProgress: (progress) => {
            setState((s) => ({
              ...s,
              status: "loading",
              progress:
                progress == null
                  ? undefined
                  : { percentage: Math.round(progress * 100) },
            }));
          },
        });
        setState(
          prepared.status === "available"
            ? { status: "ready" }
            : { status: "error", error: `Model ${prepared.status}` },
        );
      } catch (e) {
        setState({
          status: "error",
          error: e instanceof Error ? e.message : String(e),
        });
      }
    })();
  }, [enabled]);

  return state;
}

/**
 * Chrome's built-in Prompt API (Gemini Nano). The global is not in TS's
 * lib.dom yet. On current desktop Chrome (148+) the base API is exposed on
 * the open web with no origin-trial token; availability still depends on
 * hardware, free disk, network, enterprise policy, and Chrome's On-device AI
 * setting. Typed narrowly here so the rest of the file stays honest about
 * what we actually call.
 */
interface PromptAPIAvailabilityResult {
  availability?: () => Promise<string>;
  create?: (options?: {
    monitor?: (monitor: {
      addEventListener: (
        type: "downloadprogress",
        listener: (event: { loaded?: number }) => void,
      ) => void;
    }) => void;
  }) => Promise<unknown>;
}

function getPromptAPI(): PromptAPIAvailabilityResult | null {
  const api = (globalThis as { LanguageModel?: PromptAPIAvailabilityResult })
    .LanguageModel;
  return api && typeof api.availability === "function" ? api : null;
}

/**
 * Web on-device readiness (firebase mode). Never throws and never blocks:
 * any failure resolves to "ready", because the hybrid SDK's cloud lane is a
 * working fallback and a readiness probe must not gate the ritual.
 */
function useWebOnDeviceReadiness(enabled: boolean): QVACModelState {
  const [state, setState] = useState<QVACModelState>({ status: "idle" });
  const startedRef = useRef(false);

  useEffect(() => {
    if (!enabled || startedRef.current) return;
    startedRef.current = true;

    const api = getPromptAPI();
    if (!api) {
      // No Prompt API in this browser → every request goes to the cloud
      // lane. Nothing downloads, so nothing to announce.
      setState({ status: "ready" });
      return;
    }

    void (async () => {
      try {
        const availability = await api.availability!();
        if (availability === "available" || availability === "unavailable") {
          // "unavailable" means Nano cannot run here (unsupported hardware
          // or a disabled feature) — requests fall back to cloud.
          setState({ status: "ready" });
          return;
        }

        // "downloadable" | "downloading" | anything else → kick the model
        // download and surface it. Env escape hatch for users on metered
        // connections: EXPO_PUBLIC_ONDEVICE_AUTODOWNLOAD=0.
        if (process.env.EXPO_PUBLIC_ONDEVICE_AUTODOWNLOAD === "0" || !api.create) {
          setState({ status: "ready" });
          return;
        }

        setState({
          status: "loading",
          modelId: "gemini-nano",
          progress: { percentage: 0 },
        });

        await api.create({
          monitor(monitor) {
            monitor.addEventListener("downloadprogress", (event) => {
              const loaded = typeof event.loaded === "number" ? event.loaded : 0;
              setState((current) => ({
                ...current,
                status: "loading",
                progress: { percentage: Math.round(loaded * 100) },
              }));
            });
          },
        });

        setState({ status: "ready" });
      } catch (error) {
        // A failed download is not an error state for the product — the
        // cloud lane serves the request. Log it for diagnosis only.
        console.warn(
          "[OnDeviceReadiness] Prompt API probe failed:",
          error instanceof Error ? error.message : error,
        );
        setState({ status: "ready" });
      }
    })();
  }, [enabled]);

  return state;
}

export function useOnDeviceReadiness(
  options: UseOnDeviceReadinessOptions = { personaId: null },
) {
  const { personaId, disabled = false } = options;

  // Hooks must be unconditional — the QVAC path is dormant (stubbed).
  const qvac = useQVACPrewarm({ personaId, disabled: disabled || !isLocalMode() });
  const expoAI = useExpoAIReadiness(
    isFirebaseMode() && Platform.OS !== "web" && !disabled,
  );
  const webAI = useWebOnDeviceReadiness(
    isFirebaseMode() && Platform.OS === "web" && !disabled,
  );

  if (isLocalMode()) return qvac;
  if (!isFirebaseMode()) {
    // Non-firebase: nothing to pre-warm.
    return { llm: READY, tts: READY, stt: READY, isReady: true, prewarm: async () => {} };
  }
  if (Platform.OS === "web") {
    // Firebase + web: Nano lives in the browser, so its download is the
    // only cold start worth announcing. TTS/STT are OS-level → ready.
    return {
      llm: webAI,
      tts: READY,
      stt: READY,
      isReady: webAI.status === "ready",
      prewarm: async () => {},
    };
  }
  // Firebase + native: Nano/AFM readiness drives the llm lane;
  // TTS/STT are OS-level capabilities → always ready.
  return {
    llm: expoAI,
    tts: READY,
    stt: READY,
    isReady: expoAI.status === "ready",
    prewarm: async () => {},
  };
}
