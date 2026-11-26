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

import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View, type GestureResponderEvent } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { COLORS } from "@/lib/design-tokens";
import { useReduceMotion } from "@/hooks/use-reduce-motion";
import { revealDelayMs } from "@/lib/reveal-timing";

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
  /**
   * True once the voice has finished. The bars settle into the page instead of
   * sitting there as a spent control — the voice-note reading of "the recording
   * turns into the words" (TextCharacterAnimations #13).
   */
  collapsed?: boolean;
}

export function WaveformScrubber({
  progress,
  bars = 40,
  onSeek,
  accentColor = "#F7D38B",
  mutedColor = COLORS.mistStrong,
  height = 34,
  accessibilityLabel = "Voice message",
  collapsed = false,
}: WaveformScrubberProps) {
  const reduceMotion = useReduceMotion();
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
      {Array.from({ length: bars }, (_, index) => (
        <WaveBar
          key={index}
          accentColor={accentColor}
          bars={bars}
          collapsed={collapsed}
          index={index}
          mutedColor={mutedColor}
          played={index / bars < clamped}
          reduceMotion={reduceMotion}
        />
      ))}
    </Pressable>
  );
}

/**
 * One bar. It owns its collapse so forty of them can settle on one sweep
 * without forty timers: the delay comes from the sweep field, the animation
 * from reanimated.
 */
function WaveBar({
  index,
  bars,
  played,
  accentColor,
  mutedColor,
  collapsed,
  reduceMotion,
}: {
  index: number;
  bars: number;
  played: boolean;
  accentColor: string;
  mutedColor: string;
  collapsed: boolean;
  reduceMotion: boolean;
}) {
  const settle = useSharedValue(0);

  useEffect(() => {
    if (!collapsed) {
      settle.value = 0;
      return;
    }
    if (reduceMotion) {
      settle.value = 1;
      return;
    }
    settle.value = withDelay(
      revealDelayMs(index, bars, { budgetMs: 420, field: "sweep" }),
      withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }),
    );
  }, [bars, collapsed, index, reduceMotion, settle]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scaleY: 1 - settle.value * 0.94 }],
    opacity: 1 - settle.value * 0.9,
  }));

  return (
    <Animated.View
      style={[
        styles.bar,
        {
          height: `${Math.round(barHeight(index, bars) * 100)}%`,
          backgroundColor: played ? accentColor : mutedColor,
        },
        style,
      ]}
    />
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
