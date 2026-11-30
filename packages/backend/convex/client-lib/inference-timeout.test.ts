/**
 * The arrival ceremony's exit is a clock, not a hope.
 *
 * `lib/inference-timeout.ts` exists because the generation chain is one promise
 * with no clock on it, and a promise that never settles used to mean a reader
 * stuck in a ceremony with no exit. The file's value is three guarantees:
 *
 * 1. **A fast answer is undisturbed.** A promise that settles inside the budget
 *    resolves or rejects exactly as itself — the timeout is invisible on every
 *    honest lane.
 * 2. **A silent lane ends.** A promise that never settles rejects with the
 *    caller's error after the deadline, so the failure card can state what
 *    happened instead of the reader waiting forever.
 * 3. **The deadline is meanable.** `GENERATION_TIMEOUT_MS` is long enough for
 *    every real lane and short enough that the wait copy ("this can take a
 *    minute") is not a lie.
 */

import { describe, expect, it, vi } from "vitest";
import {
  GENERATION_TIMEOUT_MS,
  withTimeout,
} from "@/lib/inference-timeout";

describe("withTimeout", () => {
  it("resolves with the value when the promise settles in time", async () => {
    const result = await withTimeout(Promise.resolve("letter"), 50, () =>
      new Error("too late"),
    );
    expect(result).toBe("letter");
  });

  it("rejects with the original error when the promise fails in time", async () => {
    const original = new Error("lane failed");
    await expect(
      withTimeout(Promise.reject(original), 50, () => new Error("too late")),
    ).rejects.toBe(original);
  });

  it("rejects with the caller's error when the promise never settles", async () => {
    vi.useFakeTimers();
    try {
      const never = new Promise<string>(() => {});
      const raced = withTimeout(never, 1000, () => new Error("went quiet"));
      const expectation = expect(raced).rejects.toThrow("went quiet");
      await vi.advanceTimersByTimeAsync(1000);
      await expectation;
    } finally {
      vi.useRealTimers();
    }
  });

  it("ignores a late resolution after the deadline", async () => {
    vi.useFakeTimers();
    try {
      let resolveLate: (value: string) => void = () => {};
      const slow = new Promise<string>((resolve) => {
        resolveLate = resolve;
      });
      const raced = withTimeout(slow, 1000, () => new Error("went quiet"));
      const expectation = expect(raced).rejects.toThrow("went quiet");
      await vi.advanceTimersByTimeAsync(1000);
      resolveLate("too late to matter");
      await vi.advanceTimersByTimeAsync(100);
      await expectation;
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("GENERATION_TIMEOUT_MS", () => {
  it("is long enough for honest lanes and short enough to mean the wait copy", () => {
    expect(GENERATION_TIMEOUT_MS).toBeGreaterThanOrEqual(60_000);
    expect(GENERATION_TIMEOUT_MS).toBeLessThanOrEqual(120_000);
  });
});
