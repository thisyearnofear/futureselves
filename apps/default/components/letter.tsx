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

import { StyleSheet, Text, View, type TextStyle } from "react-native";
import { TYPE } from "@/lib/design-tokens";

export type LetterShape = "letter" | "whisper";

/**
 * Below this, a transmission is a note rather than a letter. Chosen so the
 * common short days (a two-line check-in answer) whisper, while a full
 * transmission with a story beat stays a letter.
 */
const WHISPER_MAX_CHARS = 320;

export function getLetterShape(text: string): LetterShape {
  return text.trim().length <= WHISPER_MAX_CHARS ? "whisper" : "letter";
}

/** Exposed for the arrival cascade, which styles chunks rather than the body. */
export function letterTitleStyle(shape: LetterShape): TextStyle {
  return shape === "whisper" ? styles.whisperTitle : styles.title;
}

export function letterBodyStyle(shape: LetterShape): TextStyle {
  return shape === "whisper" ? styles.whisperBody : styles.body;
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
    <View style={styles.measure}>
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
});
