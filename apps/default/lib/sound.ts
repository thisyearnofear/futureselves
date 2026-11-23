/**
 * sound.ts — the three sounds, and nothing else.
 *
 * Rule (`docs/design.md` § Sound): three cues, no more.
 *
 *  - `arrival` — a soft tone under the letter's cascade. The letter landing is
 *    the product's one magic moment; a single warm partial pair says "this is
 *    for you" without becoming a notification chime.
 *  - `commit` — a low thud when a move is recorded. Weight, not reward: the pitch
 *    falls, which is what makes a thud read as a body rather than a beep.
 *  - `unlock` — one note, held, when a voice opens. A bell, not a fanfare.
 *
 * The guardrail: *if a sound can be heard in a screen recording without being
 * noticed, it is right; if a viewer asks "what was that noise?", it is wrong.*
 * Hence the low peaks (≤ −12 dBFS) and the long attacks.
 *
 * Why synthesised in JS instead of committed as `.wav` files: the whole mix is
 * then data you can read, tune and review in a diff — and the repo stays free of
 * binaries. The bytes are produced once per session into the cache directory
 * (native) or a data URI (web) and reused.
 *
 * Platform notes:
 *  - **Web** cannot play audio before a user gesture. `unlockOnFirstGesture`
 *    arms the engine on the first pointer/key event; before that `play` is a
 *    silent no-op rather than a rejected promise.
 *  - **Native** has no such restriction, and writes each cue to
 *    `<cache>/ritual-cues/<cue>.wav` the first time it is played.
 */

import { useEffect, useState } from "react";
import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as SecureStore from "expo-secure-store";
import { createAudioPlayer } from "expo-audio";
import type { AudioPlayer } from "expo-audio";
import { renderCueWav } from "@/lib/sound-cues";
import type { RitualCue } from "@/lib/sound-cues";

export type { RitualCue } from "@/lib/sound-cues";
export { renderCueWav } from "@/lib/sound-cues";

const PREFERENCES_KEY = "futureself.sound";
const CUE_DIR = `${FileSystem.cacheDirectory ?? ""}ritual-cues/`;

// ─── Preference (module store, so settings and the ritual share one truth) ───

type Listener = (enabled: boolean) => void;

let enabled = true;
let preferenceLoaded = false;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((listener) => listener(enabled));
}

async function loadPreference() {
  if (preferenceLoaded) return;
  preferenceLoaded = true;
  if (Platform.OS === "web") return;
  try {
    const stored = await SecureStore.getItemAsync(PREFERENCES_KEY);
    if (stored === "off") {
      enabled = false;
      emit();
    }
  } catch {
    // Default stays on; a preference we cannot read is not a reason to be silent.
  }
}

export function setSoundEnabled(next: boolean) {
  enabled = next;
  emit();
  if (Platform.OS === "web") return;
  void SecureStore.setItemAsync(PREFERENCES_KEY, next ? "on" : "off").catch(() => {});
}

// ─── Playback ────────────────────────────────────────────────────────────────

const players = new Map<RitualCue, AudioPlayer>();
const dataUris = new Map<RitualCue, string>();
const filePaths = new Map<RitualCue, string>();

let webGestureSeen = Platform.OS !== "web";

function bytesToBase64(bytes: Uint8Array): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = i + 1 < bytes.length ? (bytes[i + 1] ?? 0) : 0;
    const b2 = i + 2 < bytes.length ? (bytes[i + 2] ?? 0) : 0;
    out += chars[(b0 >> 2) & 0x3f];
    out += chars[((b0 & 0x03) << 4) | ((b1 >> 4) & 0x0f)];
    out += i + 1 < bytes.length ? chars[((b1 & 0x0f) << 2) | ((b2 >> 6) & 0x03)] : "=";
    out += i + 2 < bytes.length ? chars[b2 & 0x3f] : "=";
  }
  return out;
}

async function sourceFor(cue: RitualCue): Promise<string | null> {
  if (Platform.OS === "web") {
    const cached = dataUris.get(cue);
    if (cached) return cached;
    const uri = `data:audio/wav;base64,${bytesToBase64(renderCueWav(cue))}`;
    dataUris.set(cue, uri);
    return uri;
  }

  const cached = filePaths.get(cue);
  if (cached) return cached;
  try {
    const info = await FileSystem.getInfoAsync(CUE_DIR);
    if (!info.exists) {
      await FileSystem.makeDirectoryAsync(CUE_DIR, { intermediates: true });
    }
    const path = `${CUE_DIR}${cue}.wav`;
    const existing = await FileSystem.getInfoAsync(path);
    if (!existing.exists) {
      await FileSystem.writeAsStringAsync(path, bytesToBase64(renderCueWav(cue)), {
        encoding: FileSystem.EncodingType.Base64,
      });
    }
    filePaths.set(cue, path);
    return path;
  } catch {
    return null;
  }
}

/**
 * Play one cue. Fire-and-forget by design: sound is never load-bearing, so every
 * failure (no gesture yet on web, no audio session, a locked device) is silent
 * rather than something the ritual has to handle.
 */
export function playCue(cue: RitualCue): void {
  if (!enabled || !webGestureSeen) return;
  void (async () => {
    try {
      const source = await sourceFor(cue);
      if (!source) return;
      let player = players.get(cue);
      if (!player) {
        player = createAudioPlayer(source);
        players.set(cue, player);
      }
      // Rewind rather than replace: replaying the same cue must feel identical.
      player.seekTo(0);
      player.play();
    } catch {
      // Silent by design.
    }
  })();
}

let gestureArmInstalled = false;

/**
 * Web-only: arm playback on the first real interaction. Called once by
 * `useRitualSound`; harmless to call repeatedly.
 */
export function armOnFirstGesture(): void {
  if (Platform.OS !== "web" || webGestureSeen || gestureArmInstalled) return;
  gestureArmInstalled = true;
  const arm = () => {
    webGestureSeen = true;
    globalThis.document?.removeEventListener?.("pointerdown", arm, true);
    globalThis.document?.removeEventListener?.("keydown", arm, true);
  };
  globalThis.document?.addEventListener?.("pointerdown", arm, true);
  globalThis.document?.addEventListener?.("keydown", arm, true);
}

/** Whether the engine can actually make a sound right now (for settings copy). */
export function isSoundArmed(): boolean {
  return webGestureSeen;
}

export function useRitualSound() {
  const [soundEnabled, setEnabledState] = useState(enabled);

  useEffect(() => {
    void loadPreference();
    armOnFirstGesture();
    const listener: Listener = (next) => setEnabledState(next);
    listeners.add(listener);
    setEnabledState(enabled);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return {
    enabled: soundEnabled,
    setEnabled: setSoundEnabled,
    play: playCue,
  };
}
