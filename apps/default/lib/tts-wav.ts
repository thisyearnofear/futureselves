/**
 * tts-wav.ts — Pure PCM ↔ WAV byte plumbing for the speech lanes.
 *
 * Kept free of react-native and firebase imports so the byte rules are
 * unit-testable in the vitest edge runtime (see
 * `packages/backend/convex/client-lib/tts-wav.test.ts`).
 *
 * The rule that matters: Gemini TTS can answer `audio/wav` — already RIFF —
 * or raw PCM (`audio/L16;rate=24000`). Wrapping a RIFF payload in a second
 * header produces a file whose first frames are a WAV header played as audio:
 * a click, then silence where a voice should be. So the converter inspects
 * the payload, never assumes.
 */

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

/** "RIFF" as its four byte values. */
const RIFF_MAGIC = [0x52, 0x49, 0x46, 0x46];

/** True when the payload already carries a RIFF/WAVE header. */
export function isWavBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === RIFF_MAGIC[0] &&
    bytes[1] === RIFF_MAGIC[1] &&
    bytes[2] === RIFF_MAGIC[2] &&
    bytes[3] === RIFF_MAGIC[3]
  );
}

/** Wrap raw 16-bit PCM in a 44-byte RIFF/WAVE header (mono). */
export function pcmToWavBytes(pcm: Uint8Array, sampleRate: number): Uint8Array {
  const header = new ArrayBuffer(44);
  const v = new DataView(header);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  v.setUint32(4, 36 + pcm.length, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  v.setUint32(16, 16, true); // fmt chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); // byte rate
  v.setUint16(32, 2, true); // block align
  v.setUint16(34, 16, true); // bits per sample
  writeStr(36, "data");
  v.setUint32(40, pcm.length, true);
  const wav = new Uint8Array(44 + pcm.length);
  wav.set(new Uint8Array(header));
  wav.set(pcm, 44);
  return wav;
}

/**
 * Convert one inline audio part to WAV bytes for the player/cache.
 *
 * `data` is base64; `mimeType` is what the model claimed. The claim wins
 * when it says wav; the magic bytes win when the claim is absent or wrong —
 * the payload is the authority either way.
 */
export function inlineAudioToWavBytes(
  data: string,
  mimeType?: string,
): Uint8Array {
  const rawBytes = base64ToBytes(data);
  if (mimeType?.toLowerCase().includes("wav") || isWavBytes(rawBytes)) {
    return rawBytes;
  }
  const rateMatch = /rate=(\d+)/.exec(mimeType ?? "");
  const rate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
  return pcmToWavBytes(rawBytes, rate);
}
