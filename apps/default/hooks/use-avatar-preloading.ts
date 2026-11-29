import { useEffect } from "react";
import { useConvexAuth, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Image } from "expo-image";
import type { CastMember } from "@/lib/futureself";
import { useDemoTimelineActive } from "@/lib/demo-timeline";

/**
 * Hook to preload avatars for all unlocked cast members.
 * This ensures avatars are cached and ready to display when needed.
 */
export function useAvatarPreloading() {
  // Judge mode (or any signed-out render) must not fire authenticated queries.
  const { isAuthenticated } = useConvexAuth();
  const demoActive = useDemoTimelineActive();
  const skipAuth = demoActive || !isAuthenticated;
  const avatars = useQuery(api.face.getAvatarsForUser, skipAuth ? "skip" : {});

  useEffect(() => {
    if (!avatars || avatars.length === 0) return;

    // Preload all avatar images into the cache
    const preloadPromises = avatars
      .filter((avatar: { url: string | null }) => avatar.url)
      .map((avatar: { url: string | null }) => Image.prefetch(avatar.url!));

    // Wait for all preloads to complete (but don't block the UI)
    Promise.allSettled(preloadPromises).then((results) => {
      const successful = results.filter((r: PromiseSettledResult<boolean>) => r.status === "fulfilled").length;
      const failed = results.filter((r: PromiseSettledResult<boolean>) => r.status === "rejected").length;
      
      if (failed > 0) {
        console.warn(`Avatar preloading: ${successful} succeeded, ${failed} failed`);
      }
    });
  }, [avatars]);

  return avatars;
}

/**
 * Hook to preload a specific cast member's avatar.
 * Useful when you know you'll need a specific avatar soon (e.g., in a transmission).
 */
export function useCastMemberAvatarPreload(castMember: CastMember) {
  // Judge mode (or any signed-out render) must not fire authenticated queries.
  const { isAuthenticated } = useConvexAuth();
  const demoActive = useDemoTimelineActive();
  const skipAuth = demoActive || !isAuthenticated;
  const avatar = useQuery(
    api.face.getAvatar,
    skipAuth ? "skip" : { castMember },
  );

  useEffect(() => {
    if (avatar?.url) {
      Image.prefetch(avatar.url).catch((error) => {
        console.warn(`Failed to preload avatar for ${castMember}:`, error);
      });
    }
  }, [avatar?.url, castMember]);

  return avatar;
}