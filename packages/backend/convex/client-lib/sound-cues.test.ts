/**
 * The mix, asserted as numbers.
 *
 * `docs/design.md` § Sound and weight gives three cues and one guardrail: *if a
 * sound can be heard in a screen recording without being noticed, it is right.*
 * "Mixed low" and "a thud, not a beep" are measurable, so they are measured here
 * rather than trusted to review — a later tuning pass that quietly turns a cue
 * into a notification chime fails this file.
 */

import { describe, expect, it } from "vitest";
import { CUE_SPECS, CUE_SAMPLE_RATE, renderCueWav } from "@/lib/sound-cues";
import type { RitualCue } from "@/lib/sound-cues";

const CUES: RitualCue[] = ["arrival", "commit", "unlock"];

function pcmOf(cue: RitualCue): Int16Array {
  const wav = renderCueWav(cue);
  // 44-byte canonical RIFF header, then 16-bit mono samples.
  const view = new DataView(wav.buffer, wav.byteOffset + 44, wav.byteLength - 44);
  const samples = new Int16Array(view.byteLength / 2);
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true);
  return samples;
}

/** Peak absolute amplitude, normalised to 0–1. */
function peakOf(samples: Int16Array): number {
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample) / 32767);
  return peak;
}

/** Zero-crossing rate over a window, as an estimate of frequency in Hz. */
function zeroCrossHz(samples: Int16Array, fromMs: number, toMs: number): number {
  const from = Math.floor((fromMs / 1000) * CUE_SAMPLE_RATE);
  const to = Math.min(samples.length, Math.floor((toMs / 1000) * CUE_SAMPLE_RATE));
  let crossings = 0;
  for (let i = from + 1; i < to; i++) {
    const previous = samples[i - 1] ?? 0;
    const current = samples[i] ?? 0;
    if ((previous < 0 && current >= 0) || (previous >= 0 && current < 0)) crossings++;
  }
  const seconds = (to - from) / CUE_SAMPLE_RATE;
  return seconds > 0 ? crossings / (2 * seconds) : 0;
}

describe("ritual cues", () => {
  it("encodes a canonical 44.1 kHz mono WAV for every cue", () => {
    for (const cue of CUES) {
      const wav = renderCueWav(cue);
      const header = new DataView(wav.buffer, wav.byteOffset, 44);
      const magic = String.fromCharCode(
        header.getUint8(0),
        header.getUint8(1),
        header.getUint8(2),
        header.getUint8(3),
      );
      expect(magic).toBe("RIFF");
      expect(header.getUint16(20, true)).toBe(1); // PCM
      expect(header.getUint16(22, true)).toBe(1); // mono
      expect(header.getUint32(24, true)).toBe(CUE_SAMPLE_RATE);
      expect(header.getUint16(34, true)).toBe(16); // bits per sample
      const expectedSamples = Math.floor((CUE_SPECS[cue].durationMs / 1000) * CUE_SAMPLE_RATE);
      expect(wav.byteLength).toBe(44 + expectedSamples * 2);
    }
  });

  it("stays under −11 dBFS so no cue is noticed before it is felt", () => {
    for (const cue of CUES) {
      const peak = peakOf(pcmOf(cue));
      expect(peak).toBeGreaterThan(0.05); // audible at all
      expect(peak).toBeLessThanOrEqual(0.26);
      expect(peak).toBeLessThanOrEqual(CUE_SPECS[cue].peak + 0.01);
    }
  });

  it("makes the commit a fall, not a beep", () => {
    const samples = pcmOf("commit");
    // The pitch falls to ~65% of where it started: the first 30ms must be
    // measurably higher than the last 30ms of the tone.
    const start = zeroCrossHz(samples, 2, 32);
    const end = zeroCrossHz(samples, 150, 180);
    expect(start).toBeGreaterThan(end * 1.25);
  });

  it("keeps the arrival a steady warm pair, and the unlock the quietest cue", () => {
    const arrival = pcmOf("arrival");
    const steadyStart = zeroCrossHz(arrival, 5, 55);
    const steadyEnd = zeroCrossHz(arrival, 200, 250);
    // An arrival must not sweep (that would read as a notification sound).
    expect(steadyStart / steadyEnd).toBeGreaterThan(0.6);
    expect(steadyStart / steadyEnd).toBeLessThan(1.6);

    expect(peakOf(pcmOf("unlock"))).toBeLessThan(peakOf(pcmOf("arrival")));
    expect(peakOf(pcmOf("unlock"))).toBeLessThan(peakOf(pcmOf("commit")));
  });

  it("folds the three cues into one low peak budget", () => {
    // Three cues laid over each other (they never do, but the budget is the
    // claim): still no clipping and still quiet.
    const total = CUES.reduce((sum, cue) => sum + peakOf(pcmOf(cue)), 0);
    expect(total).toBeLessThan(0.7);
  });
});
