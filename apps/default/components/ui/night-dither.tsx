/**
 * night-dither.tsx — the night is printed, not lit.
 *
 * `visualizing-dithering-codrops` reduces an image to marks with one idea:
 * every cell carries a threshold and decides for itself, `step(threshold,
 * luminance)`. That is what ordered dithering is, and it is why a halftone
 * print looks like ink on paper rather than light on glass.
 *
 * This is the cheap, static half of that idea, and it is honest about which
 * half: a 32x32 tile carrying an 8x8 Bayer matrix, each rank below a fixed
 * threshold drawn as a mark. It does not adapt to the luminance behind it —
 * the threshold is a constant, not a measurement — so it reads as a fine
 * printed tooth over the ground rather than as true dithering of the light.
 *
 * `assets/images/night-dither.png` is generated, not drawn: 115 bytes, an 8x8
 * Bayer matrix at 4px per cell, RGBA with transparent holes. Kept in the repo
 * so the tile can be regenerated or re-tuned by changing one number.
 */
import { Image, StyleSheet, type ImageStyle } from "react-native";

interface NightDitherProps {
  /** Overall strength. Above ~0.08 the dot field starts to read as texture, not paper. */
  opacity?: number;
}

export function NightDither({ opacity = 0.06 }: NightDitherProps) {
  return (
    <Image
      source={require("@/assets/images/night-dither.png")}
      style={[styles.tile as ImageStyle, { opacity }]}
      resizeMode="repeat"
    />
  );
}

const styles = StyleSheet.create({
  tile: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    pointerEvents: "none",
  },
});
