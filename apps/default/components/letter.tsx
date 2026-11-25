/**
 * letter.tsx — the transmission as a typographic object.
 *
 * The transmission is the product. It renders in two places (the arrival
 * cascade, and the settled view under the audio player) and until now those
 * two places disagreed: the arrival set a 20px/900-weight system-font title
 * over centered 16px body copy, while the settled view used different sizing
 * again. A letter that changes shape as it is read is not a letter.
 *
 * This module is the single source for both, and it introduces the one
 * distinction the object actually needs — **shape**:
 *
 * - `letter` — the common case. Serif title, generously leaded UI body, a
 *   reading measure capped so it doesn't stretch on web (the judged
 *   platform), left-aligned so the byline, paragraphs and cliffhanger line up
 *   on one axis.
 * - `whisper` — a short transmission (a few lines). Set in italic serif and
 *   centred, because it is meant to be *heard* rather than read. This is the
 *   spec's "italic serif is for things a voice says" rule applied to the body
 *   itself, and it is the cheapest form of arrival-format variability: the
 *   same generator, a visibly different object on short days
 *   (docs/design-research.md §1).
 *
 * Shape is derived, never stored: no schema change, no migration, and a
 * transmission that gets edited can change shape on its own.
 */

import { Image, StyleSheet, Text, View, type TextStyle } from "react-native";
import { TYPE } from "@/lib/design-tokens";

export type LetterShape = "letter" | "whisper" | "question";

/**
 * Below this, a transmission is a note rather than a letter. Chosen so the
 * common short days (a two-line check-in answer) whisper, while a full
 * transmission with a story beat stays a letter.
 */
const WHISPER_MAX_CHARS = 320;

/**
 * A question day (`isQuestionDay` in `lib/transmission-prompt.ts`) asks for one
 * question of 25 words or fewer, so the third shape is *derived from the text*
 * like the other two: short and ending in a question mark. Nothing stores the
 * arrival format, which is why a question day that the model answered with a
 * letter degrades into a letter instead of into a lie.
 */
const QUESTION_MAX_CHARS = 220;

export function getLetterShape(text: string): LetterShape {
  const trimmed = text.trim();
  if (trimmed.length <= QUESTION_MAX_CHARS && trimmed.endsWith("?")) {
    return "question";
  }
  return trimmed.length <= WHISPER_MAX_CHARS ? "whisper" : "letter";
}

/** Exposed for the arrival cascade, which styles chunks rather than the body. */
export function letterTitleStyle(shape: LetterShape): TextStyle {
  if (shape === "whisper") return styles.whisperTitle;
  if (shape === "question") return styles.questionTitle;
  return styles.title;
}

export function letterBodyStyle(shape: LetterShape): TextStyle {
  if (shape === "whisper") return styles.whisperBody;
  if (shape === "question") return styles.questionBody;
  return styles.body;
}

export function LetterTitle({
  title,
  shape,
}: {
  title: string;
  shape: LetterShape;
}) {
  return <Text style={letterTitleStyle(shape)}>{title}</Text>;
}

/**
 * The epigraph — the line this letter is answering, set above it.
 *
 * The product already computes continuity (`continuity.callbackLine`,
 * `memory.resurfacedTitle`) and then buries it: the callback sits inside the
 * "write back" composer as a hint, and the memory link is chrome below the
 * letter. So a user's own words never come back to them where they would mean
 * something — at the top of the next letter.
 *
 * A letter that answers you is a different object from a letter that is
 * generated for you, and the difference costs one rule and two type sizes. The
 * quote is set in the italic serif reserved for things a voice says, after the
 * same hairline as the P.S., and the attribution is small caps — so the reader
 * sees their own sentence in the voice's mouth before the letter starts.
 *
 * `docs/design-research.md` §5 item 6 names the failure this addresses: our
 * continuity is invisible, and invisible continuity reads as amnesia.
 */
export function LetterEpigraph({
  quote,
  label,
}: {
  quote: string;
  label?: string;
}) {
  return (
    <View style={styles.epigraph}>
      <View style={styles.epigraphRule} />
      <Text style={styles.epigraphQuote}>{`\u201C${quote}\u201D`}</Text>
      {label ? <Text style={styles.epigraphLabel}>{label}</Text> : null}
    </View>
  );
}

/**
 * The settled letter. The arrival cascade renders its own chunked children
 * with `letterBodyStyle` so words can fade in; both paths therefore share one
 * type recipe.
 */
export function LetterBody({
  text,
  shape,
}: {
  text: string;
  shape: LetterShape;
}) {
  return (
    <View style={[styles.measure, shape === "question" && styles.measureTight]}>
      {/* The letter sits on night-paper (docs/design.md § Materiality): the
          same handmade swatch as the screen grain, stronger here and bleeding
          past the type on every side — texture without container. No border,
          no radius small enough to read as a card. */}
      <Image
        source={require("@/assets/images/paper-swatch.webp")}
        style={styles.paperGrain}
        resizeMode="cover"
      />
      <Text style={letterBodyStyle(shape)}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  /** Reading measure. 560px ≈ 60 characters at 17px — inside the 50–60 rule. */
  measure: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  paperGrain: {
    position: "absolute",
    top: -28,
    left: -28,
    right: -28,
    bottom: -28,
    opacity: 0.1,
    borderRadius: 8,
  },
  /** A single question gets a tighter column, so the line breaks inside breath. */
  measureTight: {
    maxWidth: 440,
  },
  title: {
    fontFamily: TYPE.serif,
    fontSize: 34,
    lineHeight: 40,
    color: "#F8F0DE",
    letterSpacing: 0.2,
    textAlign: "left",
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  whisperTitle: {
    fontFamily: TYPE.serifItalic,
    fontSize: 26,
    lineHeight: 33,
    color: "#F1E7D6",
    textAlign: "center",
    width: "100%",
    maxWidth: 460,
    alignSelf: "center",
  },
  body: {
    color: "#E8E1D3",
    fontSize: 17,
    lineHeight: 29,
    letterSpacing: 0.15,
    textAlign: "left",
  },
  whisperBody: {
    fontFamily: TYPE.serifItalic,
    fontSize: 23,
    lineHeight: 32,
    color: "#F0E7D6",
    textAlign: "center",
  },
  /**
   * A question is the one transmission with nothing else in it, so it gets the
   * largest body type in the system: the letter's voice at the size of a pull
   * quote. The title above it drops to small-caps scale (see `questionTitle`),
   * because on a question day the *title* is the label and the question is the
   * artifact.
   */
  questionBody: {
    fontFamily: TYPE.serifItalic,
    fontSize: 26,
    lineHeight: 37,
    color: "#F4ECDC",
    textAlign: "center",
    letterSpacing: 0.1,
  },
  questionTitle: {
    fontSize: 10.5,
    lineHeight: 16,
    letterSpacing: 1.8,
    textTransform: "uppercase",
    color: "#8C93AE",
    textAlign: "center",
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },
  /** Marginalia measure: narrower than the letter, so it reads as an aside. */
  epigraph: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    marginBottom: 26,
  },
  epigraphRule: {
    width: 28,
    height: 1,
    backgroundColor: "rgba(247, 211, 139, 0.35)",
    marginBottom: 14,
  },
  epigraphQuote: {
    fontFamily: TYPE.serifItalic,
    fontSize: 19,
    lineHeight: 28,
    color: "#D9CFBC",
    letterSpacing: 0.1,
  },
  epigraphLabel: {
    marginTop: 10,
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "#8C93AE",
  },
});
