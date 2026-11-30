import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  FadeIn,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { Image } from "expo-image";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { CastMember } from "@/lib/futureself";
import { COLORS } from "@/lib/design-tokens";
import { useDemoTimelineActive } from "@/lib/demo-timeline";
import { StaticNoiseView } from "./static-noise-view";

const DEGRADED_CAST_MEMBERS = new Set(["the_ghost", "the_dissolver"]);
const NO_IMAGE_CAST_MEMBERS = new Set(["the_flatlined"]);

// Bundled fallback avatars — used when no Convex-generated avatar exists.
// These are shared across all users until per-user generation runs.
const FALLBACK_AVATARS: Partial<Record<CastMember, number>> = {
  future_self: require("@/assets/images/avatars/future_self.webp"),
  future_partner: require("@/assets/images/avatars/future_partner.webp"),
  future_mentor: require("@/assets/images/avatars/future_mentor.webp"),
  future_best_friend: require("@/assets/images/avatars/future_best_friend.webp"),
  shadow: require("@/assets/images/avatars/shadow.webp"),
  alternate_self: require("@/assets/images/avatars/alternate_self.webp"),
  future_employee: require("@/assets/images/avatars/future_employee.webp"),
  future_customer: require("@/assets/images/avatars/future_customer.webp"),
  future_child: require("@/assets/images/avatars/future_child.webp"),
  future_stranger: require("@/assets/images/avatars/future_stranger.webp"),
  the_ceiling: require("@/assets/images/avatars/the_ceiling.webp"),
  the_resentee: require("@/assets/images/avatars/the_resentee.webp"),
  the_grandfather: require("@/assets/images/avatars/the_grandfather.webp"),
  the_exhausted_winner: require("@/assets/images/avatars/the_exhausted_winner.webp"),
  the_ghost: require("@/assets/images/avatars/the_ghost.webp"),
  the_disappointed_healer: require("@/assets/images/avatars/the_disappointed_healer.webp"),
  the_dissolver: require("@/assets/images/avatars/the_dissolver.webp"),
};

interface AvatarRevealProps {
  castMember: CastMember;
  size?: number;
  shape?: "circle" | "object";
}

export function AvatarReveal({ castMember, size = 200, shape = "circle" }: AvatarRevealProps) {
  // Judge mode (or any signed-out render) must not fire authenticated queries.
  const { isAuthenticated } = useConvexAuth();
  const demoActive = useDemoTimelineActive();
  const skipAuth = demoActive || !isAuthenticated;
  const avatar = useQuery(
    api.face.getAvatar,
    skipAuth ? "skip" : { castMember },
  );
  const isDegraded = DEGRADED_CAST_MEMBERS.has(castMember);
  const isNoImage = NO_IMAGE_CAST_MEMBERS.has(castMember);
  const hasFallback = castMember in FALLBACK_AVATARS;

  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!avatar?.url && !hasFallback) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(0.6, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
          withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        false,
      );
    }
  }, [avatar?.url, hasFallback, pulse]);

  const shimmerStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  const glowOpacity = useSharedValue(0);
  useEffect(() => {
    if (avatar?.url) {
      glowOpacity.value = withSequence(
        withTiming(0.35, { duration: 300 }),
        withTiming(0, { duration: 800 }),
      );
    }
  }, [avatar?.url, glowOpacity]);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  // Canon first (design.md § Imagery; craft pass 14 decision): the cast is a
  // fixed ensemble of object portraits — archetypes, not persons — so the
  // bundled Night Letters objects ARE the voices. A Convex-generated portrait
  // is opt-in personalization and never outranks the canon; it only fills the
  // (currently empty) case of a cast member with no canonical object.
  const borderRadius = shape === "object" ? Math.max(8, size * 0.14) : size / 2;
  const glowRadius = shape === "object" ? borderRadius + 8 : (size + 16) / 2;
  const imageSource = hasFallback
    ? FALLBACK_AVATARS[castMember]!
    : avatar?.url
      ? { uri: avatar.url }
      : null;

  if (isNoImage) {
    return (
      <View style={[styles.container, { width: size, height: size }]}>
        <StaticNoiseView size={size} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Animated.View
        style={[
          styles.glowRing,
          {
            width: size + 16,
            height: size + 16,
            borderRadius: glowRadius,
          },
          glowStyle,
        ]}
      />
      <View
        style={[
          styles.silhouette,
          { width: size, height: size, borderRadius },
          isDegraded && styles.silhouetteDegraded,
        ]}
      />
      {imageSource ? (
        <Animated.View
          entering={ZoomIn.duration(500).springify().damping(12).stiffness(80)}
          // The wrapper owns the frame — an absolutely-positioned Image inside a
          // 0x0 entering view offsets every portrait down-right by 50% on web.
          style={{ width: size, height: size, borderRadius, overflow: "hidden" }}
        >
          <Image
            source={imageSource}
            style={[
              styles.avatarImage,
              {
                width: size,
                height: size,
                borderRadius,
              },
              isDegraded && styles.avatarDegraded,
            ]}
            contentFit="cover"
            transition={400}
          />
        </Animated.View>
      ) : (
        <Animated.View
          style={[
            styles.shimmer,
            {
              width: size,
              height: size,
              borderRadius,
            },
            shimmerStyle,
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  glowRing: {
    position: "absolute",
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: "rgba(247, 211, 139, 0.4)",
  },
  silhouette: {
    position: "absolute",
    backgroundColor: COLORS.mistSoft,
    borderWidth: 1,
    borderColor: COLORS.mist,
  },
  silhouetteDegraded: {
    backgroundColor: COLORS.mistSoft,
    borderColor: COLORS.mistSoft,
  },
  silhouetteEmpty: {
    backgroundColor: "rgba(100, 100, 120, 0.08)",
    borderColor: "rgba(100, 100, 120, 0.12)",
  },
  avatarImage: {},
  avatarDegraded: {
    opacity: 0.5,
  },
  shimmer: {
    position: "absolute",
    backgroundColor: "rgba(247, 211, 139, 0.06)",
  },
});
