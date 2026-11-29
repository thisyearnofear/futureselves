/**
 * firebase-tts.ts — Speech synthesis for the Firebase AI Logic build.
 *
 * The tier split mirrors the LLM lane:
 * - Free → OS speech synthesis (Web Speech API on web, expo-speech on
 *   native). Not a network AI call — keeps the free ritual at ~zero cost
 *   and keeps the "on-device" claim literal.
 * - Awakened → Gemini TTS through Firebase AI Logic (`speechConfig` +
 *   `responseModalities: ["AUDIO"]`). Real voiced quality as the
 *   premium differentiator — and inference stays inside AI Logic.
 *
 * Output is a `data:` URI so the existing `new Audio(uri)` web player
 * and expo-audio players consume it unchanged.
 */

import { Platform } from "react-native";
import {
  getGenerativeModel,
  InferenceMode,
  ResponseModality,
} from "firebase/ai";
import { getFirebaseAI } from "@/lib/firebase";
import { recordInference } from "@/lib/inference-telemetry";
import { bytesToBase64, inlineAudioToWavBytes } from "@/lib/tts-wav";
import type { CastMember } from "@/lib/futureself";

/**
 * `gemini-3.8-flash-tts` is the current stable TTS model in AI Logic and
 * needs no billing. Do NOT fall back to `gemini-2.5-flash-preview-tts`:
 * that preview is retired (no longer listed in the model catalogue), and
 * AI Logic blocks new usage of a model in the weeks before shutdown — so
 * a stale id fails silently into the OS-speech path and the premium voice
 * quietly stops being premium.
 */
const TTS_MODEL =
  process.env.EXPO_PUBLIC_FIREBASE_TTS_MODEL ?? "gemini-3.8-flash-tts";

/** Gemini prebuilt voices, roughly mapped onto the cast's registers. */
const CAST_VOICES: Partial<Record<CastMember, string>> = {
  future_self: "Leda",
  future_partner: "Callirrhoe",
  future_mentor: "Orus",
  shadow: "Charon",
  alternate_self: "Vindemiatrix",
  future_best_friend: "Aoede",
  the_ghost: "Fenrir",
  the_flatlined: "Iapetus",
  the_ceiling: "Gacrux",
  the_dissolver: "Algenib",
};
const DEFAULT_VOICE = "Leda";

export interface SpeechResult {
  /** data: URI ready for `new Audio(uri)` / expo-audio. */
  audioUri: string;
  /** "ai_logic" (Gemini cloud) or "unavailable". */
  source: "ai_logic" | "unavailable";
}

// ─── Gemini TTS via AI Logic ──────────────────────────────────────────────────
// The byte rules (already-WAV passthrough vs PCM wrapping) live in the pure
// `lib/tts-wav.ts` so they are unit-testable.

/**
 * Synthesize speech through Firebase AI Logic (premium path), returning
 * WAV bytes — the shape `use-transmission-audio` + `audio-cache` store on
 * disk. Returns null on failure — caller falls back to OS TTS.
 */
export async function synthesizeGeminiSpeechBytes(
  text: string,
  castMember?: CastMember,
): Promise<Uint8Array | null> {
  const startedAt = Date.now();
  try {
    const model = getGenerativeModel(getFirebaseAI(), {
      mode: InferenceMode.ONLY_IN_CLOUD,
      inCloudParams: {
        model: TTS_MODEL,
        generationConfig: {
          responseModalities: [ResponseModality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: (castMember && CAST_VOICES[castMember]) ?? DEFAULT_VOICE,
              },
            },
          },
        },
      } as never, // speechConfig is beta-typed; cast keeps forward compat
    });
    const result = await model.generateContent(
      `Read this as an intimate voice message, spoken warmly and unhurried:\n\n${text}`,
    );
    const part = result.response.candidates?.[0]?.content?.parts?.find(
      (p) => p.type === "inlineData" && p.inlineData.mimeType?.startsWith("audio/"),
    );
    const inline = part?.type === "inlineData" ? part.inlineData : undefined;
    if (!inline?.data) return null;
    recordInference({
      surface: "tts",
      tier: "awakened",
      requested: InferenceMode.ONLY_IN_CLOUD,
      lane: "in_cloud",
      model: TTS_MODEL,
      latencyMs: Date.now() - startedAt,
      ok: true,
    });
    return inlineAudioToWavBytes(inline.data, inline.mimeType);
  } catch (e) {
    console.warn("[FirebaseTTS] Gemini TTS failed:", e);
    recordInference({
      surface: "tts",
      tier: "awakened",
      requested: InferenceMode.ONLY_IN_CLOUD,
      model: TTS_MODEL,
      latencyMs: Date.now() - startedAt,
      ok: false,
      detail: e instanceof Error ? e.message : String(e),
    });
    return null;
  }
}

/**
 * Data-URI variant for `<audio>` players (web) — wraps the bytes form.
 */
export async function synthesizeGeminiSpeech(
  text: string,
  castMember?: CastMember,
): Promise<string | null> {
  const wav = await synthesizeGeminiSpeechBytes(text, castMember);
  return wav ? `data:audio/wav;base64,${bytesToBase64(wav)}` : null;
}

// ─── OS speech synthesis (free path) ─────────────────────────────────────────

export function isOSSpeechAvailable(): boolean {
  if (Platform.OS === "web") {
    return typeof window !== "undefined" && "speechSynthesis" in window;
  }
  return true; // expo-speech is bundled on native
}

/** Speak via the OS (free path). Returns a cancel handle. */
export function speakWithOS(
  text: string,
  opts?: { rate?: number; pitch?: number; onEnd?: () => void },
): { cancel: () => void } | null {
  if (!isOSSpeechAvailable()) return null;
  if (Platform.OS !== "web") {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Speech = require("expo-speech") as typeof import("expo-speech");
    Speech.stop();
    Speech.speak(text, {
      rate: opts?.rate ?? 0.95,
      pitch: opts?.pitch ?? 1.0,
      onDone: opts?.onEnd,
      onStopped: opts?.onEnd,
      onError: opts?.onEnd,
    });
    return { cancel: () => Speech.stop() };
  }
  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = opts?.rate ?? 0.95;
  utter.pitch = opts?.pitch ?? 1.0;
  if (opts?.onEnd) {
    utter.onend = opts.onEnd;
    utter.onerror = opts.onEnd;
  }
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utter);
  return { cancel: () => window.speechSynthesis.cancel() };
}
