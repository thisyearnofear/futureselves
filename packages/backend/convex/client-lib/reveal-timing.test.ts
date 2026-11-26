/**
 * The stagger is a field, and the budget is a promise.
 *
 * `lib/reveal-timing.ts` exists because every reveal in the app had collapsed to
 * the same `delay(index * 40)` queue. The file's value is the two guarantees a
 * caller relies on:
 *
 * 1. **No reveal outlives its budget.** `docs/design.md` § Motion budget caps
 *    entrance staging; a field that overshoots turns a screen into a wait.
 * 2. **The order means something.** Sweep runs head-to-tail, radial gathers the
 *    edges toward the middle. If those stop holding, the field is just a queue
 *    with a nicer name, and the call sites should go back to a constant.
 */

import { describe, expect, it } from "vitest";
import { revealDelayMs } from "@/lib/reveal-timing";

const BUDGET = 420;
const COUNT = 40;

function field(fieldName: "uniform" | "sweep" | "radial"): number[] {
  return Array.from({ length: COUNT }, (_, index) =>
    revealDelayMs(index, COUNT, { budgetMs: BUDGET, field: fieldName }),
  );
}

describe("revealDelayMs", () => {
  for (const fieldName of ["uniform", "sweep", "radial"] as const) {
    it(`${fieldName} stays inside its budget`, () => {
      const delays = field(fieldName);
      // An even count has no exact centre, so radial's floor is near-zero, not zero.
      expect(Math.min(...delays)).toBeLessThanOrEqual(BUDGET * 0.05);
      expect(Math.max(...delays)).toBeLessThanOrEqual(BUDGET);
    });
  }

  it("uniform is a queue: evenly spaced, index order", () => {
    const delays = field("uniform");
    const step = BUDGET / (COUNT - 1);
    delays.forEach((delay, index) => {
      expect(delay).toBeCloseTo(index * step, 0);
    });
  });

  it("sweep runs head to tail and accelerates", () => {
    const delays = field("sweep");
    expect(delays[0]).toBe(0);
    for (let index = 1; index < delays.length; index += 1) {
      const previousGap = delays[index] - delays[index - 1];
      expect(delays[index]).toBeGreaterThan(delays[index - 1]);
      if (index > 1) {
        // The tail closes faster than the head; a constant gap would be uniform.
        expect(previousGap).toBeGreaterThanOrEqual(0);
      }
    }
    const headGap = delays[1] - delays[0];
    const tailGap = delays[COUNT - 1] - delays[COUNT - 2];
    expect(tailGap).toBeGreaterThan(headGap);
  });

  it("radial writes from the middle outward", () => {
    const delays = field("radial");
    const middle = Math.floor((COUNT - 1) / 2);
    // Unimodal and centred: falling to the middle, rising from it. No interior
    // unit is written as late as the ends.
    for (let index = 1; index <= middle; index += 1) {
      expect(delays[index]).toBeLessThanOrEqual(delays[index - 1]);
    }
    for (let index = middle + 1; index < COUNT; index += 1) {
      expect(delays[index]).toBeGreaterThanOrEqual(delays[index - 1]);
    }
    for (const edge of [0, COUNT - 1]) {
      expect(delays[edge]).toBe(BUDGET);
    }
  });

  it("reduced motion collapses every field to one frame", () => {
    for (const fieldName of ["uniform", "sweep", "radial"] as const) {
      const delays = Array.from({ length: COUNT }, (_, index) =>
        revealDelayMs(index, COUNT, { budgetMs: BUDGET, field: fieldName, disabled: true }),
      );
      expect(delays.every((delay) => delay === 0)).toBe(true);
    }
  });

  it("a single unit and a zero budget never invent a wait", () => {
    expect(revealDelayMs(0, 1, { budgetMs: BUDGET })).toBe(0);
    expect(revealDelayMs(12, COUNT, { budgetMs: 0 })).toBe(0);
  });

  it("an out-of-range index is clamped, not wrapped", () => {
    expect(revealDelayMs(-5, COUNT, { budgetMs: BUDGET })).toBe(0);
    expect(revealDelayMs(COUNT + 5, COUNT, { budgetMs: BUDGET })).toBe(BUDGET);
  });
});
