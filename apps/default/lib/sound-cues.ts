/**
 * sound-cues.ts — the mix, as data.
 *
 * Pure: no platform imports, no side effects, no audio API. `lib/sound.ts` owns
 * playback and the user's preference; this file owns the three cues and the WAV
 * encoding, so the mix can be asserted in a unit test
 * (`packages/backend/convex/client-lib/sound-cues.test.ts`) and heard identically
 * on web and native.
 *
 * Guardrail (`docs/design.md` § Sound and weight): *if a sound can be heard in a
 * screen recording without being noticed, it is right; if a viewer asks "what was
 * that noise?", it is wrong.* Hence the low peaks (≤ −11 dBFS) and the attacks.
 */

export type RitualCue = "arrival" | "commit" | "unlock";

const SAMPLE_RATE = 44100;

interface Partial {
  /** Fundamental in Hz. */
  hz: number;
  /** Relative gain of this partial. */
  gain: number;
  /** Exponential decay time constant, seconds. */
  decay: number;
  /**
   * Total pitch change across the cue, as a fraction of `hz`: the tone starts at
   * `hz` and arrives at `hz * (1 + fall)` over ~150ms. Negative is a fall — what
   * makes a thud land as a body instead of pinging like a beep.
   */
  fall?: number;
}

export interface CueSpec {
  partials: Partial[];
  durationMs: number;
  attackMs: number;
  /** Peak amplitude, linear. 0.25 ≈ −12 dBFS. */
  peak: number;
}

export const CUE_SPECS: Record<RitualCue, CueSpec> = {
  // G4 + D5, short. Two partials a fifth apart read as warm rather than tuneful.
  arrival: {
    partials: [
      { hz: 392, gain: 0.62, decay: 0.16 },
      { hz: 587.33, gain: 0.22, decay: 0.11 },
    ],
    durationMs: 340,
    attackMs: 20,
    peak: 0.2,
  },
  // A body, not a click: 108 Hz falling to ~70 Hz, plus one octave.
  commit: {
    partials: [
      { hz: 108, gain: 0.85, decay: 0.09, fall: -0.35 },
      { hz: 216, gain: 0.12, decay: 0.05, fall: -0.2 },
    ],
    durationMs: 260,
    attackMs: 4,
    peak: 0.24,
  },
  // E5 with its octave, held. Deliberately the quietest of the three.
  unlock: {
    partials: [
      { hz: 659.25, gain: 0.5, decay: 0.52 },
      { hz: 1318.5, gain: 0.11, decay: 0.24 },
    ],
    durationMs: 900,
    attackMs: 10,
    peak: 0.13,
  },
};

export const CUE_SAMPLE_RATE = SAMPLE_RATE;

/** 16-bit mono PCM WAV. Same header shape as `firebase-tts.ts:pcmToWavBytes`. */
export function wavFromPcm16(samples: Int16Array): Uint8Array {
  const dataLength = samples.length * 2;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const writeStr = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataLength, true);

  const bytes = new Uint8Array(44 + dataLength);
  bytes.set(new Uint8Array(header));
  bytes.set(new Uint8Array(samples.buffer, samples.byteOffset, dataLength), 44);
  return bytes;
}

/**
 * Render one cue to WAV bytes. Pure — no platform calls — so the mix can be
 * asserted in a unit test and heard identically on web and native.
 */
export function renderCueWav(cue: RitualCue): Uint8Array {
  const spec = CUE_SPECS[cue];
  const total = Math.floor((spec.durationMs / 1000) * SAMPLE_RATE);
  const samples = new Int16Array(total);
  const attackSeconds = spec.attackMs / 1000;

  // One phase accumulator per partial: a falling pitch is integrated, not
  // stepped, so the thud keeps a continuous waveform.
  const phases = spec.partials.map(() => 0);

  for (let i = 0; i < total; i++) {
    const t = i / SAMPLE_RATE;
    let value = 0;
    spec.partials.forEach((partial, index) => {
      // Integrated, not stepped: a falling pitch keeps a continuous waveform.
      const freq =
        partial.fall === undefined
          ? partial.hz
          : partial.hz * (1 + partial.fall * (1 - Math.exp(-t / 0.05)));
      phases[index] = (phases[index] ?? 0) + (2 * Math.PI * freq) / SAMPLE_RATE;
      value += partial.gain * Math.sin(phases[index] ?? 0) * Math.exp(-t / partial.decay);
    });
    const attack = attackSeconds > 0 ? Math.min(1, t / attackSeconds) : 1;
    // A short fade at the end kills the click a truncated sine would leave.
    const release = Math.min(1, (total - i) / (SAMPLE_RATE * 0.02));
    const clamped = Math.max(-1, Math.min(1, value * attack * release * spec.peak));
    samples[i] = Math.round(clamped * 32767);
  }

  return wavFromPcm16(samples);
}

