import { StyleSheet } from "react-native";
import {
  COLORS,
  FONT_SIZE,
  HAIRLINE,
  LETTER_SPACING,
  PRESS_SCALE,
  RADIUS,
  SPACE,
  TYPE,
} from "@/lib/design-tokens";

/**
 * voicemail-experience.styles.ts — the surface rewritten in the letter's
 * register (docs/convergence-plan.md Phase 2). Status is small caps on a
 * hairline, choices are quiet rows, the one accent is gold, and the only
 * special material is the shared PrimaryButton. Nothing here badges, counts
 * down, or shows staged progress — design.md § Wait states, § Memory.
 */
export const styles = StyleSheet.create({
  gradientBg: {
    flex: 1,
  },

  // ─── Shared register ───
  scroll: {
    padding: SPACE.lg,
    paddingTop: 80,
    paddingBottom: 60,
    gap: SPACE.lg,
  },
  measure: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },
  eyebrow: {
    color: COLORS.subtle,
    fontSize: FONT_SIZE.eyebrow,
    fontWeight: "700",
    letterSpacing: LETTER_SPACING.eyebrow,
    textTransform: "uppercase",
    textAlign: "center",
  },
  hairline: {
    width: "100%",
    height: 1,
    backgroundColor: HAIRLINE,
  },
  // The letter's object shape: 28px gold mark → micro-label → the line.
  rowMark: {
    width: 28,
    height: 1,
    backgroundColor: COLORS.mistLine,
  },
  rowMarkActive: {
    backgroundColor: COLORS.gold,
  },
  quietRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
  },
  // Status is small caps on a hairline — a state of the line, never a badge.
  stateLine: {
    color: COLORS.subtle,
    fontSize: FONT_SIZE.eyebrow,
    fontWeight: "700",
    letterSpacing: LETTER_SPACING.eyebrow,
    textTransform: "uppercase",
    textAlign: "center",
  },
  title: {
    fontFamily: TYPE.serif,
    color: COLORS.cream,
    fontSize: TYPE.statement.fontSize,
    lineHeight: TYPE.statement.lineHeight,
    letterSpacing: LETTER_SPACING.display,
    textAlign: "center",
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: FONT_SIZE.caption,
    lineHeight: 20,
    textAlign: "center",
    maxWidth: 320,
  },
  centerStack: {
    alignItems: "center",
    gap: SPACE.sm,
  },
  // Quiet option rows (modes, previews, context facts).
  optionLabel: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: LETTER_SPACING.eyebrow * 0.5,
    textTransform: "uppercase",
  },
  optionLabelActive: {
    color: COLORS.gold,
  },
  lineText: {
    flex: 1,
    color: COLORS.muted,
    fontSize: FONT_SIZE.body,
    lineHeight: 21,
  },
  section: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    gap: 4,
  },
  sectionLabel: {
    color: COLORS.subtle,
    fontSize: FONT_SIZE.eyebrow,
    fontWeight: "700",
    letterSpacing: LETTER_SPACING.eyebrow,
    textTransform: "uppercase",
    marginBottom: SPACE.sm,
  },
  input: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    backgroundColor: COLORS.mistSoft,
    borderRadius: RADIUS.cardSmall,
    padding: SPACE.md,
    color: COLORS.cream,
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: "top",
    borderWidth: 1,
    borderColor: COLORS.mistLine,
  },
  ctaWrap: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },
  quietCta: {
    alignItems: "center",
    paddingVertical: 12,
  },
  quietCtaText: {
    color: COLORS.gold,
    fontSize: FONT_SIZE.body,
    fontWeight: "700",
  },
  subtext: {
    color: COLORS.subtle,
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
    maxWidth: 320,
  },

  // ─── Wait state ───
  // One true line that changes as the pipeline reports a real stage. No
  // staged ticks, no checkmarks, no fake percentage (design.md § Wait states).
  waitWrap: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    gap: SPACE.sm,
    paddingVertical: SPACE.xl,
  },
  waitStage: {
    color: COLORS.cream,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
    textAlign: "center",
  },
  waitHonest: {
    color: COLORS.subtle,
    fontSize: 12,
    textAlign: "center",
  },

  // ─── Result ───
  // The produced voicemail is an object, so it gets the one card recipe.
  resultCard: {
    gap: 20,
    padding: SPACE.lg,
    borderRadius: RADIUS.cardLarge,
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: HAIRLINE,
    alignItems: "center",
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
  },
  emotionalCore: {
    fontFamily: TYPE.serifItalic,
    fontSize: TYPE.quote.fontSize,
    lineHeight: TYPE.quote.lineHeight,
    color: COLORS.gold,
    textAlign: "center",
  },
  audioPlayer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    width: "100%",
    padding: SPACE.md,
    borderRadius: RADIUS.cardSmall,
    backgroundColor: COLORS.cardBgSubtle,
    borderWidth: 1,
    borderColor: HAIRLINE,
  },
  audioPlayButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.gold,
  },
  audioPlayerInfo: {
    flex: 1,
    gap: 3,
  },
  audioLabel: {
    color: COLORS.cream,
    fontSize: 14,
    fontWeight: "700",
  },
  audioSubtext: {
    color: COLORS.subtle,
    fontSize: 11,
    fontWeight: "600",
  },
  transcript: {
    fontFamily: TYPE.serifItalic,
    fontSize: 20,
    lineHeight: 30,
    color: COLORS.cream,
    textAlign: "center",
  },
  mediaPlaceholder: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: "#000",
    borderRadius: RADIUS.cardSmall,
    alignItems: "center",
    justifyContent: "center",
  },
  playButtonOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.scrim,
  },
  critiqueSection: {
    width: "100%",
    gap: SPACE.sm,
  },
  critiqueText: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 20,
  },
  shareRow: {
    alignItems: "center",
    paddingVertical: 12,
  },
  shareText: {
    color: COLORS.gold,
    fontSize: FONT_SIZE.body,
    fontWeight: "700",
  },
  resetRow: {
    alignItems: "center",
    paddingVertical: 8,
  },
  resetText: {
    color: COLORS.subtle,
    fontSize: 14,
    fontWeight: "700",
  },
  errorText: {
    color: COLORS.error,
    textAlign: "center",
    marginTop: 20,
    fontSize: 14,
    fontWeight: "600",
  },
  pressed: {
    transform: [{ scale: PRESS_SCALE }],
  },
});
