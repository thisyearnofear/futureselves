/**
 * waveform.tsx — the voice, made visible and scrubbable.
 *
 * The flat progress bar in the audio player was the last piece of the old
 * treatment: a generic media control sitting under the most intimate object in
 * the app. A voice message should look like a voice.
 *
 * Two constraints shaped this:
 *
 * 1. **No real audio analysis.** Decoding every transmission to amplitude data
 *    to draw a waveform would cost more than it buys — the shape is decoration,
 *    the *progress* is the information. So the bars are a fixed, deterministic
 *    contour (derived from the index, never `Math.random`) and the fill is the
 *    truth. A waveform that dances randomly on each render would read as a bug.
 *
 * 2. **Seeking must work.** A waveform that only reports is a lie about
 *    affordance: people tap it. `onSeek` receives a 0–1 fraction, and the tap
 *    target is the whole strip, not the bars.
 */

import { useState } from "react";
import { Pressable, StyleSheet, View, type GestureResponderEvent } from "react-native";
import { COLORS } from "@/lib/design-tokens";

/** Deterministic contour: a slow swell with a little grit, no RNG. */
function barHeight(index: number, total: number): number {
  const position = index / Math.max(1, total - 1);
  const swell = Math.sin(position * Math.PI); // rises and falls once
  const ripple = Math.sin(position * Math.PI * 6.4) * 0.22;
  const grit = ((index * 37) % 11) / 11 * 0.18;
  return 0.26 + swell * 0.58 + ripple + grit;
}

export interface WaveformScrubberProps {
  /** 0–1 playback position. */
  progress: number;
  /** Bar count. 40 reads as a voice; fewer reads as a slider. */
  bars?: number;
  /** Called with a 0–1 fraction when the strip is tapped. */
  onSeek?: (fraction: number) => void;
  /** Played bars use the gold accent; the rest stay muted. */
  accentColor?: string;
  mutedColor?: string;
  height?: number;
  accessibilityLabel?: string;
}

export function WaveformScrubber({
  progress,
  bars = 40,
  onSeek,
  accentColor = "#F7D38B",
  mutedColor = COLORS.mistStrong,
  height = 34,
  accessibilityLabel = "Voice message",
}: WaveformScrubberProps) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  // Measure ourselves rather than reaching for DOM geometry: `onLayout` works
  // identically on web and native, and the strip is the tap target anyway.
  const [width, setWidth] = useState(0);

  function handlePress(event: GestureResponderEvent) {
    if (!onSeek || width <= 0) return;
    const { locationX } = event.nativeEvent;
    if (!Number.isFinite(locationX)) return;
    onSeek(Math.max(0, Math.min(1, locationX / width)));
  }

  return (
    <Pressable
      onPress={onSeek ? handlePress : undefined}
      disabled={!onSeek}
      accessibilityRole={onSeek ? "adjustable" : "progressbar"}
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.strip, { height }]}
      hitSlop={6}
    >
      {Array.from({ length: bars }, (_, index) => {
        const played = index / bars < clamped;
        return (
          <View
            key={index}
            style={[
              styles.bar,
              {
                height: `${Math.round(barHeight(index, bars) * 100)}%`,
                backgroundColor: played ? accentColor : mutedColor,
              },
            ]}
          />
        );
      })}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  strip: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 2,
  },
  bar: {
    flex: 1,
    minWidth: 1.5,
    borderRadius: 2,
  },
});
