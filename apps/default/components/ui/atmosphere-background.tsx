import { useEffect, useMemo, useState } from "react";
import { StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useReduceMotion } from "@/hooks/use-reduce-motion";

interface AtmosphereBackgroundProps {
  style?: StyleProp<ViewStyle>;
  /**
   * Divergence band (0-3). 0-1 = steady gold aurora; 2 = amber; 3 = violet
   * shadow tint. Colors come from the divergence band system.
   */
  divergenceBand?: number;
}

/**
 * Light, not paint.
 *
 * Two rounds of this scene failed the same way: as flat discs at 7-12% they
 * were below the threshold of perception, and the drift was skipped on web
 * altogether — so the one ambient surface in the product read as a still image
 * on the platform the product is judged and filmed on. A backdrop is not a
 * decal you tint; it is light with a falloff, plus something in it that is
 * alive (docs/design.md § The world has light, depth and weight).
 *
 * So: three blurred fields on different periods, and nine embers that drift and
 * breathe on their own clocks. Everything stays slow — the motion budget says
 * never faster than ~8s per cycle — and everything stays under the content, so
 * the letter keeps its contrast.
 */
const BAND_TINTS: Array<{ warm: string; cool: string; ember: string }> = [
  { warm: "rgba(247,211,139,0.16)", cool: "rgba(120,80,160,0.13)", ember: "#F7D38B" },
  { warm: "rgba(232,200,122,0.17)", cool: "rgba(120,80,160,0.14)", ember: "#EBC98A" },
  { warm: "rgba(214,158,88,0.19)", cool: "rgba(90,58,122,0.16)", ember: "#D8A472" },
  { warm: "rgba(150,110,190,0.20)", cool: "rgba(90,58,122,0.18)", ember: "#B79FDC" },
];

/** docs/design.md motion budget: nothing ambient faster than ~8s per cycle. */
const CYCLE_BASE = 13000;

const EMBER_COUNT = 11;

/** Deterministic 0-1 from an index, so a re-render never moves an ember. */
function seeded(index: number, salt: number): number {
  const value = (index * 9301 + salt * 49297 + 233280) % 233280;
  return value / 233280;
}

/**
 * One ember: a slow point of light with its own period and phase. Small, dim and
 * unhurried — it should be noticed in the corner of the eye, not tracked.
 */
function Ember({
  index,
  tint,
  reduceMotion,
}: {
  index: number;
  tint: string;
  reduceMotion: boolean;
}) {
  const size = 2 + seeded(index, 1) * 2.4;
  const left = 4 + seeded(index, 2) * 92;
  const top = 5 + seeded(index, 3) * 88;
  const duration = 15000 + seeded(index, 4) * 14000;
  const delay = Math.round(seeded(index, 5) * 11000);
  const rise = 36 + seeded(index, 6) * 30;

  const drift = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      drift.value = 0.5;
      return;
    }
    drift.value = withDelay(
      delay,
      withRepeat(
        withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }),
        -1,
        true,
      ),
    );
  }, [delay, duration, reduceMotion]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: drift.value * -rise },
      { translateX: drift.value * (rise * 0.4) },
    ],
    opacity: 0.08 + drift.value * 0.5,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          left: `${left}%`,
          top: `${top}%`,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: tint,
        },
        style,
      ]}
    />
  );
}

/**
 * AtmosphereBackground — the app's single ambient scene (motion budget).
 *
 * Runs on every platform including web, and is static (at its mid-state) for
 * reduced-motion users rather than absent.
 */
export function AtmosphereBackground({
  style,
  divergenceBand = 0,
}: AtmosphereBackgroundProps) {
  const reduceMotion = useReduceMotion();
  const [band, setBand] = useState(divergenceBand);

  useEffect(() => {
    setBand(divergenceBand);
  }, [divergenceBand]);

  const tints = BAND_TINTS[Math.min(band, BAND_TINTS.length - 1)]!;

  const driftA = useSharedValue(0);
  const driftB = useSharedValue(0);
  const driftC = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) {
      // Static, but still lit: the final state is mid-breath, never blank.
      driftA.value = 0.5;
      driftB.value = 0.5;
      driftC.value = 0.5;
      return;
    }
    driftA.value = withRepeat(
      withTiming(1, { duration: CYCLE_BASE, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    driftB.value = withRepeat(
      withTiming(1, {
        duration: CYCLE_BASE * 1.35,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );
    driftC.value = withRepeat(
      withTiming(1, {
        duration: CYCLE_BASE * 1.7,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );
  }, [driftA, driftB, driftC, reduceMotion]);

  const styleA = useAnimatedStyle(() => ({
    transform: [
      { translateX: driftA.value * 170 },
      { translateY: driftA.value * -70 },
      { scale: 1 + driftA.value * 0.08 },
    ],
    opacity: 0.6 + driftA.value * 0.4,
  }));

  const styleB = useAnimatedStyle(() => ({
    transform: [
      { translateX: driftB.value * -190 },
      { translateY: driftB.value * 70 },
      { scale: 1 + driftB.value * 0.06 },
    ],
    opacity: 0.5 + driftB.value * 0.5,
  }));

  const styleC = useAnimatedStyle(() => ({
    transform: [
      { translateX: driftC.value * 110 },
      { translateY: driftC.value * 60 },
    ],
    opacity: 0.3 + driftC.value * 0.35,
  }));

  // A field is a soft edge, never a disc: the blur is what makes it light.
  const field = useMemo(
    () => ({
      position: "absolute" as const,
      filter: "blur(90px)",
    }),
    [],
  );

  const embers = useMemo(
    () => Array.from({ length: EMBER_COUNT }, (_, index) => index),
    [],
  );

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: "hidden" }, style]}>
      <Animated.View
        style={[
          field,
          styleA,
          {
            width: 760,
            height: 760,
            borderRadius: 380,
            top: -300,
            right: -220,
            backgroundColor: tints.warm,
          },
        ]}
      />
      <Animated.View
        style={[
          field,
          styleB,
          {
            width: 880,
            height: 880,
            borderRadius: 440,
            bottom: -360,
            left: -280,
            backgroundColor: tints.cool,
          },
        ]}
      />
      <Animated.View
        style={[
          field,
          styleC,
          {
            width: 620,
            height: 620,
            borderRadius: 310,
            bottom: 40,
            right: -180,
            backgroundColor: tints.cool,
          },
        ]}
      />
      {embers.map((index) => (
        <Ember
          key={index}
          index={index}
          reduceMotion={reduceMotion}
          tint={tints.ember}
        />
      ))}
    </View>
  );
}
