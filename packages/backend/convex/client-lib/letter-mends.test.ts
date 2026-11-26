/**
 * A revision the letter admits to.
 *
 * The tempting version of `mendLetter` is a second writer: detect a cliché,
 * improve the sentence, show the improvement in gold. That is a cheaper voice
 * wearing the same costume, and it would make every letter a place where two
 * authors disagree. This file pins the honest version instead:
 *
 * - a struck sentence is a string that was in the model's output, verbatim;
 * - rendering cleanup is not a mend and is not reported;
 * - the visible letter is always the shorter thing, never the longer one.
 */

import { describe, expect, it } from "vitest";
import { LETTER_MAX_CHARS, mendLetter, mendNote } from "@/lib/letter-mends";

const CLEAN =
  "You wrote tired on a Tuesday, which is the most honest day of the week. " +
  "I still have the exact dress you wore at that dinner. " +
  "Tomorrow, say the thing before the second drink.";

describe("mendLetter", () => {
  it("leaves a clean letter exactly alone", () => {
    const { text, struck } = mendLetter(CLEAN);
    expect(text).toBe(CLEAN);
    expect(struck).toEqual([]);
    expect(mendNote(struck)).toBe("");
  });

  it("strips markdown without calling it a revision", () => {
    const { text, struck } = mendLetter("**Listen.** You were `right` about _her_.");
    expect(text).toBe("Listen. You were right about her.");
    expect(struck).toEqual([]);
  });

  it("takes out the sentence where the writer forgets it is a person", () => {
    const raw =
      "I have been where you are standing. As an AI, I cannot feel the cold in that room. " +
      "You have already decided.";
    const { text, struck } = mendLetter(raw);
    expect(text).not.toMatch(/as an ai/i);
    expect(text).toContain("I have been where you are standing.");
    expect(text).toContain("You have already decided.");
    expect(struck).toEqual(["As an AI, I cannot feel the cold in that room."]);
    expect(mendNote(struck)).toBe("struck a sentence");
  });

  it("cuts an over-long letter at a full sentence, never mid-word", () => {
    const raw = [
      "The first sentence is the one that sets the scene.",
      "The second sentence carries the weight of the only real choice.",
      "The third sentence is the one that has to go when the letter runs long.",
    ].join(" ");
    const { text, struck } = mendLetter(raw, 130);
    expect(text.length).toBeLessThanOrEqual(130);
    expect(text).toMatch(/[.!?]$/);
    expect(raw.startsWith(text)).toBe(true);
    expect(struck.length).toBeGreaterThan(0);
    expect(mendNote(struck)).toMatch(/^struck (?:a sentence|\d+ sentences)$/);
  });

  it("never slices a single sentence that is over the ceiling on its own", () => {
    const oneLong =
      "This is one very long sentence with no full stop anywhere in the middle of it at all and it keeps going past the ceiling";
    const { text, struck } = mendLetter(oneLong, 40);
    expect(text.length).toBeGreaterThan(40);
    expect(struck).toEqual([]);
  });

  it("keeps the default ceiling generous enough for a real letter", () => {
    expect(LETTER_MAX_CHARS).toBeGreaterThanOrEqual(1000);
    const { struck } = mendLetter("A short line. Another short line.");
    expect(struck).toEqual([]);
  });

  it("invents nothing: every struck sentence was in the input", () => {
    const raw =
      "I am sorry I was not there. I hope this helps. The kettle was still warm when you left, " +
      "and the room kept the shape of you for an hour after.";
    const { text, struck } = mendLetter(raw, 90);
    for (const sentence of struck) {
      expect(raw).toContain(sentence.replace(/^[\s"]+|[\s"]+$/g, ""));
    }
    for (const sentence of struck) {
      expect(text).not.toContain(sentence);
    }
  });

  it("survives an empty or hostile payload", () => {
    expect(mendLetter("")).toEqual({ text: "", struck: [] });
    // A non-string from a misbehaving model must not throw on the attach path.
    expect(mendLetter(undefined as unknown as string)).toEqual({ text: "", struck: [] });
  });
});
