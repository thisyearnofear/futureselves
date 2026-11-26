/**
 * letter-mends.ts — a revision the letter admits to.
 *
 * Every generative product quietly rewrites its model's output before showing
 * it: it strips markdown, deletes the sentence where the model forgot it was a
 * person, cuts a letter that ran long. That is the right engineering and the
 * wrong silence. This is an epistolary product, and in a letter a correction is
 * *visible* — struck, initialled, kept in the margin. So the repairs a letter
 * receives are returned as a record instead of being swallowed:
 *
 *     const { text, struck } = mendLetter(raw);
 *
 * `text` is what gets attached and stored. `struck` is what was in it first —
 * whole sentences, in the model's own words — shown in gold beside the letter
 * so a reader can see what their future self took back.
 *
 * Two rules hold the honesty:
 *
 * 1. **Only words are struck.** Invisible normalisation (markdown emphasis,
 *    stray fences, whitespace) is not a revision of anything; it is rendering.
 *    It happens, it is not reported, and the code says so here rather than
 *    pretending otherwise.
 * 2. **Nothing is invented.** A struck sentence is a string that was in the
 *    model's output. This module deletes and divides; it never authors, so a
 *    mend can never become a second, cheaper voice writing in the margin.
 */

/** Hard ceiling on a letter, in characters. Past this the wait and the read stop agreeing. */
export const LETTER_MAX_CHARS = 1400;

export interface MendedLetter {
  /** The text as it will be attached, stored and read. */
  text: string;
  /** Sentences removed from the model's output, verbatim and in original order. */
  struck: string[];
}

/**
 * Register breaks: phrases that reveal the writer as a machine rather than a
 * person from 2041. One of these in a letter destroys the product, so the
 * sentence carrying it goes — and is kept, so the reader sees the seam.
 */
const REGISTER_BREAKS = [
  /\bas an ai\b/i,
  /\bi am an ai\b/i,
  /\bi'm an ai\b/i,
  /\bas a language model\b/i,
  /\bi cannot continue\b/i,
  /\bi hope this helps\b/i,
  /\bi do not have (?:feelings|emotions|a body)\b/i,
];

/** Sentence boundaries, keeping the terminal punctuation and any closing quote. */
const SENTENCE = /[^.!?]*[.!?]+["”')\]]*\s*|[^.!?]+$/g;

function sentencesOf(text: string): string[] {
  return (text.match(SENTENCE) ?? [text]).map((sentence) => sentence.trim()).filter(Boolean);
}

/** Rendering cleanup: invisible to a reader, so never reported as a mend. */
function stripFormatting(text: string): string {
  return text
    .replace(/```[a-z]*\n?/gi, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/(^|[\s(])\*(?!\s)(.+?)\*/g, "$1$2")
    .replace(/(^|[\s(])_(?!\s)(.+?)_/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Cut an over-long letter at the last full sentence that fits. Cutting mid-word
 * is the one edit a reader will always notice, so the fallback (no boundary
 * inside the ceiling) prefers the first whole sentence over a slice.
 */
function fitToCeiling(text: string, maxChars: number): { text: string; struck: string[] } {
  if (text.length <= maxChars) return { text, struck: [] };

  const sentences = sentencesOf(text);
  let keptCount = 0;
  let length = 0;
  for (const sentence of sentences) {
    const addition = (length > 0 ? 1 : 0) + sentence.length;
    if (length + addition > maxChars) break;
    length += addition;
    keptCount += 1;
  }
  // No sentence fits (one very long one): keep the first whole sentence rather
  // than a slice of it — a reader always notices a cut mid-word.
  if (keptCount === 0 && sentences.length > 0) keptCount = 1;

  return {
    text: sentences.slice(0, keptCount).join(" ").trim(),
    struck: sentences.slice(keptCount),
  };
}

/**
 * Apply the repairs a letter is allowed to receive, and say what they were.
 *
 * Order matters: register first (so a machine's apology is not counted against
 * the length ceiling), then length.
 */
export function mendLetter(text: string, maxChars: number = LETTER_MAX_CHARS): MendedLetter {
  const cleaned = stripFormatting(typeof text === "string" ? text : "");
  const struck: string[] = [];

  const kept = sentencesOf(cleaned).filter((sentence) => {
    if (!REGISTER_BREAKS.some((pattern) => pattern.test(sentence))) return true;
    struck.push(sentence);
    return false;
  });

  const fitted = fitToCeiling(kept.join(" "), maxChars);
  const allStruck = fitted.struck.length > 0 ? [...struck, ...fitted.struck] : struck;

  return { text: fitted.text, struck: allStruck };
}

/** How a mend reads in the margin: a count, in the letter's register. */
export function mendNote(struck: string[]): string {
  if (struck.length === 0) return "";
  return struck.length === 1 ? "struck a sentence" : `struck ${struck.length} sentences`;
}
