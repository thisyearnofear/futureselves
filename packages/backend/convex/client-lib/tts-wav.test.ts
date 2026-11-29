/**
 * The double-WAV bug, pinned.
 *
 * `synthesizeGeminiSpeechBytes` used to wrap every audio part in a RIFF
 * header. When `gemini-3.8-flash-tts` answers `audio/wav` — which it now
 * does — the payload already is a WAV file, and the wrap produced a file
 * whose first 44 bytes were a second header: a click, then silence where a
 * voice should be. `inlineAudioToWavBytes` exists so the payload decides.
 */

import { describe, expect, it } from "vitest";
import {
  base64ToBytes,
  bytesToBase64,
  inlineAudioToWavBytes,
  isWavBytes,
  pcmToWavBytes,
} from "@/lib/tts-wav";

const PCM_PAYLOAD = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05, 0x06]);
const WAV_PAYLOAD = pcmToWavBytes(PCM_PAYLOAD, 24000);

describe("isWavBytes", () => {
  it("recognises a RIFF header", () => {
    expect(isWavBytes(WAV_PAYLOAD)).toBe(true);
    expect(isWavBytes(PCM_PAYLOAD)).toBe(false);
    expect(isWavBytes(new Uint8Array([]))).toBe(false);
  });
});

describe("inlineAudioToWavBytes", () => {
  it("passes already-WAV bytes through untouched", () => {
    const out = inlineAudioToWavBytes(
      bytesToBase64(WAV_PAYLOAD),
      "audio/wav",
    );
    expect(out).toEqual(WAV_PAYLOAD);
    // Untouched means exactly one RIFF header, not two.
    expect(out.length).toBe(WAV_PAYLOAD.length);
    expect(isWavBytes(out)).toBe(true);
  });

  it("detects RIFF magic even when the mimeType lies", () => {
    const out = inlineAudioToWavBytes(
      bytesToBase64(WAV_PAYLOAD),
      "audio/L16;rate=24000",
    );
    expect(out).toEqual(WAV_PAYLOAD);
  });

  it("wraps raw PCM in a single 44-byte header at the declared rate", () => {
    const out = inlineAudioToWavBytes(
      bytesToBase64(PCM_PAYLOAD),
      "audio/L16;rate=16000",
    );
    expect(isWavBytes(out)).toBe(true);
    expect(out.length).toBe(44 + PCM_PAYLOAD.length);
    const view = new DataView(out.buffer, out.byteOffset);
    expect(view.getUint32(24, true)).toBe(16000);
    expect(out.slice(44)).toEqual(PCM_PAYLOAD);
  });

  it("defaults to 24000Hz when the mimeType carries no rate", () => {
    const out = inlineAudioToWavBytes(bytesToBase64(PCM_PAYLOAD), "audio/L16");
    const view = new DataView(out.buffer, out.byteOffset);
    expect(view.getUint32(24, true)).toBe(24000);
  });
});

describe("base64 round trip", () => {
  it("bytesToBase64 inverts base64ToBytes", () => {
    const payload = new Uint8Array([0, 1, 127, 128, 200, 255]);
    expect(base64ToBytes(bytesToBase64(payload))).toEqual(payload);
  });
});
