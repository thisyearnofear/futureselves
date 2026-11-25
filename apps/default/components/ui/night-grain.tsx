/**
 * night-grain.tsx — the night has grain (docs/design.md § Materiality).
 *
 * Handmade indigo paper (`assets/images/paper-swatch.webp`, generated in the
 * Night Letters style) lying under everything at a whisper of opacity: the
 * screen is the desk, and the letter is paper on it. Static, untinted by
 * state, cheaper than any animation — one image, no motion cost.
 *
 * Mounted inside each screen's night-gradient ground, before content. It is
 * a texture, not a scene: it never changes with divergence, never moves,
 * never demands attention.
 */

import { Image, StyleSheet } from "react-native";

export function ScreenGrain() {
  return (
    <Image
      source={require("@/assets/images/paper-swatch.webp")}
      style={styles.grain}
      resizeMode="cover"
    />
  );
}

const styles = StyleSheet.create({
  grain: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    opacity: 0.05,
    pointerEvents: "none",
  },
});
