/**
 * Night light — the lamp the letter is read by.
 *
 * design.md § The world has light, depth and weight: every screen has a light
 * source and everything visible follows it. The letter is lit by a lamp — a
 * warm pool falling on paper, dying into vignette darkness at the edges. The
 * light breathes once, slowly (±4%, ~6s), because flame breathes; that is the
 * only idle ambient motion permitted outside the constellation, and it is
 * amplitude-capped to be felt rather than seen. Reduced-motion users get the
 * static mid-state.
 */
import React, { useEffect } from "react";
import { Image, StyleSheet, View } from "react-native";
import AnimatedReanimated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";

import { useReduceMotion } from "@/hooks/use-reduce-motion";
import { usePointerParallax, useParallaxStyle } from "@/hooks/use-pointer-parallax";

const LAMP_POOL = require("@/assets/images/lamp-pool.webp");
const NIGHT_VIGNETTE = require("@/assets/images/night-vignette.webp");

interface NightLampProps {
  /** Peak opacity of the lamp pool. Default 0.34 — present, not theatrical. */
  intensity?: number;
  /** Set false on screens lit by something else (the constellation sky). */
  lamp?: boolean;
}

export function NightLamp({ intensity = 0.34, lamp = true }: NightLampProps) {
  const reduceMotion = useReduceMotion();
  const breath = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      breath.value = 1;
      return;
    }
    // ±4% around the mid-state on a 6s cycle — flame, not pulse.
    breath.value = withRepeat(
      withSequence(
        withTiming(1.04, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.96, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    return () => {
      breath.value = 1;
    };
  }, [reduceMotion]);

  const breathStyle = useAnimatedStyle(() => ({
    opacity: intensity * breath.value,
  }));

  // The lamp is the far plane: it moves least, so everything nearer reads
  // as depth against it (design.md — foreground barely moves, background
  // barely doesn't).
  const { px, py } = usePointerParallax();
  const lampParallax = useParallaxStyle(px, py, 0.15, 14);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {lamp ? (
        <AnimatedReanimated.View style={[StyleSheet.absoluteFill, breathStyle, lampParallax]}>
          <Image source={LAMP_POOL} style={styles.fill} resizeMode="cover" />
        </AnimatedReanimated.View>
      ) : null}
      <Image source={NIGHT_VIGNETTE} style={styles.fill} resizeMode="cover" />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    position: "absolute",
    width: "100%",
    height: "100%",
  },
});
