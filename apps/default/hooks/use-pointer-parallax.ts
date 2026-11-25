/**
 * Pointer parallax — the world's depth responds (design.md § The world has
 * depth, and depth responds). Web pointer only; native gets the static
 * mid-state. Values are normalized -1..1 and sprung, so the response is
 * physical and quiet — never a parallax demo.
 */
import { useEffect } from "react";
import { Platform } from "react-native";
import {
  useSharedValue,
  withSpring,
  useAnimatedStyle,
} from "react-native-reanimated";

export function usePointerParallax() {
  const px = useSharedValue(0);
  const py = useSharedValue(0);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const handler = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      px.value = withSpring(nx, { damping: 26, stiffness: 90, mass: 1.2 });
      py.value = withSpring(ny, { damping: 26, stiffness: 90, mass: 1.2 });
    };
    window.addEventListener("mousemove", handler);
    return () => window.removeEventListener("mousemove", handler);
  }, []);

  return { px, py };
}

/**
 * Planes move at ratios — foreground barely moves, background barely doesn't.
 * depth ~1 = foreground (grain), ~0.5 = middle (paper), ~0.15 = far (sky, lamp).
 */
export function useParallaxStyle(
  px: { value: number },
  py: { value: number },
  depth: number,
  amplitude = 12,
) {
  return useAnimatedStyle(() => ({
    transform: [
      { translateX: px.value * amplitude * depth },
      { translateY: py.value * amplitude * depth * 0.6 },
    ],
  }));
}
