import React, { forwardRef } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import type { CastMember } from "@/lib/futureself";
import { formatCastMember } from "@/lib/futureself";
import { TYPE, COLORS } from "@/lib/design-tokens";

interface TransmissionShareCardProps {
  text: string;
  castMember: CastMember;
  streak: number;
  title: string;
}

/**
 * The share card is a letter fragment, not a poster (docs/design.md
 * § Materiality). Outside the app this is the one surface where spectacle is
 * allowed — and it still chooses restraint: the night-paper ground, the quote
 * in italic serif because a voice said it, the seal as the only brand mark.
 * No badges, no day counts, no UI chrome: the card is evidence of
 * correspondence, not proof of engagement.
 *
 * ViewShot-compatible: no opacity animations, no transforms.
 */
export const TransmissionShareCard = forwardRef<View, TransmissionShareCardProps>(
  function TransmissionShareCard({ text, castMember, title }, ref) {
    const teaser = text.length > 220 ? `${text.slice(0, 217)}…` : text;

    return (
      <View ref={ref} collapsable={false} style={cardStyles.wrapper}>
        <LinearGradient
          colors={["#080A17", "#11162B", "#21172D"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={cardStyles.gradient}
        >
          {/* The night has grain, even outside the app. */}
          <Image
            source={require("@/assets/images/paper-swatch.webp")}
            style={cardStyles.grain}
            resizeMode="cover"
          />

          {/* Attribution, small caps — whose voice this is, nothing more. */}
          <Text style={cardStyles.attribution}>
            {formatCastMember(castMember)}
          </Text>

          {/* Title in the display serif. */}
          <Text style={cardStyles.title}>{title}</Text>

          {/* The quote in italic serif — a voice said it. */}
          <Text style={cardStyles.quote}>{`“${teaser}”`}</Text>

          {/* The seal is the only brand mark. */}
          <View style={cardStyles.footer}>
            <Image
              source={require("@/assets/images/wax-seal.webp")}
              style={cardStyles.seal}
              resizeMode="contain"
            />
            <Text style={cardStyles.brandText}>future selves</Text>
          </View>
        </LinearGradient>
      </View>
    );
  },
);

const cardStyles = StyleSheet.create({
  wrapper: {
    width: 390,
    borderRadius: 28,
    overflow: "hidden",
  },
  gradient: {
    padding: 32,
    paddingBottom: 28,
    gap: 18,
  },
  grain: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    opacity: 0.07,
  },
  attribution: {
    color: "#8C93AE",
    fontSize: 10.5,
    letterSpacing: 1.8,
    textTransform: "uppercase",
  },
  title: {
    fontFamily: TYPE.serif,
    color: COLORS.cream,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: 0.2,
  },
  quote: {
    fontFamily: TYPE.serifItalic,
    color: "#D9CFBC",
    fontSize: 19,
    lineHeight: 28,
    letterSpacing: 0.1,
    marginTop: 6,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 14,
    paddingTop: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(247,211,139,0.18)",
  },
  seal: {
    width: 34,
    height: 34,
  },
  brandText: {
    color: COLORS.gold,
    fontSize: 10.5,
    letterSpacing: 2,
    textTransform: "uppercase",
  },
});
