import { describe, expect, it } from "vitest";
import { getChoiceDivergenceDelta } from "./choice_effects";
import { clampScore, getChoiceProgressionUpdate } from "./game.progression";

/**
 * The divergence scale has to be reachable from both directions through play.
 *
 * These are the assertions the old model would have failed: every delta was
 * ≤ 0, so the only upward pressure was a missed day, and the Shadow (≥ 5) —
 * the voice that speaks when the line has drifted — could not be earned by
 * playing at all. See docs/craft-pass.md pass 7.
 */
describe("divergence deltas", () => {
  it("moves the line both ways", () => {
    expect(getChoiceDivergenceDelta("toward")).toBeLessThan(0);
    expect(getChoiceDivergenceDelta("repair")).toBeLessThan(0);
    expect(getChoiceDivergenceDelta("steady")).toBe(0);
    expect(getChoiceDivergenceDelta("release")).toBeGreaterThan(0);
  });

  it("lets a run of releases reach the Shadow threshold", () => {
    let score = 0;
    for (let day = 0; day < 5; day += 1) {
      score = clampScore(score + getChoiceDivergenceDelta("release"));
    }
    expect(score).toBeGreaterThanOrEqual(5);
  });

  it("lets a run of 'toward' settle the line back to zero", () => {
    let score = 4;
    for (let day = 0; day < 3; day += 1) {
      score = clampScore(score + getChoiceDivergenceDelta("toward"));
    }
    expect(score).toBe(0);
  });

  it("applies the difference when a recorded choice is changed", () => {
    const update = getChoiceProgressionUpdate({
      timelineDivergenceScore: 2,
      previousChoice: "toward",
      nextChoice: "release",
    });
    // -2 replaced by +1 is a swing of 3, not a single +1.
    expect(update.timelineDivergenceScore).toBe(5);
  });
});
