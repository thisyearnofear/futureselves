import { useState } from "react";
import { Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useConvexAuth, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { api } from "@/convex/_generated/api";
import type { GameState } from "@/lib/futureself";
import { getLocalDateKey } from "@/lib/futureself";
import {
  MemoryArchiveSection,
  type MemoryArchiveFilter,
  sortMemoryTransmissions,
} from "@/components/memory-archive-section";
import { BottomNav } from "@/components/bottom-nav";
import { AvatarReveal } from "@/components/avatar-reveal";
import type { CastMember } from "@/lib/futureself";
import { styles } from "@/components/futureself-home.styles";
import { useSavedSignalPins } from "@/lib/saved-signal-pins";
import { WeeklyReflectionSection } from "@/components/futureself-home-sections";
import { useWeeklySynthesis } from "@/hooks/use-weekly-synthesis";
import { useIsAwakened } from "@/lib/revenuecat";
import { ScreenGrain } from "@/components/ui/night-grain";
import { AuthScreen } from "@/components/auth-screen";
import { useDemoGameState, useDemoTimelineActive } from "@/lib/demo-timeline";

export default function ArchiveScreen() {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const archiveObjectSize = windowWidth < 520 ? 54 : 76;
  const archiveObjectOverlap = windowWidth < 520 ? -6 : -8;
  const [dateKey] = useState(() => getLocalDateKey());
  const [archiveFilter, setArchiveFilter] = useState<MemoryArchiveFilter>("all");
  const demoActive = useDemoTimelineActive();
  const demoState = useDemoGameState();
  const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
  const shouldQuery = !demoActive && !isAuthLoading && isAuthenticated;
  const queriedState = useQuery(
    api.game.getState,
    shouldQuery ? { dateKey } : "skip",
  );
  const state = demoActive ? demoState : queriedState;
  const { pinnedSignalIds, togglePinnedSignal, isLoaded } = useSavedSignalPins();
  const isAwakened = useIsAwakened();
  // The week's reading is asked for here now, not on Today (pass 10): the Sunday
  // letter is the archive's object, because it is the only surface about more
  // than one letter. The hook only needs the letters themselves.
  const weeklySynthesis = useWeeklySynthesis({
    isAwakened,
    transmissions: ((state as GameState | undefined)?.recentTransmissions ?? []),
    dateKey,
  });

  if (!demoActive && !isAuthLoading && !isAuthenticated) {
    return (
      <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={{ flex: 1 }}>
        <ScreenGrain />
        <StatusBar style="light" />
        <SafeAreaView style={{ flex: 1 }}>
          <AuthScreen />
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (state === undefined || !isLoaded || (!demoActive && isAuthLoading)) {
    return (
      <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={{ flex: 1 }}>
        <ScreenGrain />
        <StatusBar style="light" />
        <View style={styles.archiveLoadingState}>
          <Text style={styles.archiveLoadingText}>Opening the archive...</Text>
        </View>
      </LinearGradient>
    );
  }

  const gameState = state as GameState;
  const transmissions = sortMemoryTransmissions(
    gameState.recentTransmissions.filter(
      (transmission) => transmission.id !== gameState.todayTransmission?.id,
    ),
    pinnedSignalIds,
  );
  const pinnedCount = transmissions.filter((transmission) =>
    pinnedSignalIds.includes(transmission.id),
  ).length;

  return (
    <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={{ flex: 1 }}>
        <ScreenGrain />
      <StatusBar style="light" />
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={[
            styles.archiveScreenContent,
            { paddingTop: 60, width: "100%", maxWidth: 820, alignSelf: "center" },
          ]}
          contentInsetAdjustmentBehavior="automatic"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.archiveHero,
              {
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
              },
            ]}
          >
            <View style={{ flex: 1, minWidth: 220, gap: 14 }}>
              <Text style={styles.archiveEyebrow}>Memory archive</Text>
              <Text style={styles.archiveTitle}>
                {transmissions.length} letter{transmissions.length === 1 ? "" : "s"} kept
              </Text>
              <Text style={styles.archiveBody}>
                {pinnedCount > 0 ? `${pinnedCount} kept close.` : "Reopen one."}
              </Text>
            </View>
            {transmissions.length > 0 ? (
              <View style={[styles.archiveFacesRow, { flexShrink: 0, marginTop: 0 }]}>
                {Array.from(new Map(transmissions.map((t) => [t.castMember, t])).keys())
                  .slice(0, 5)
                  .map((castMember, index) => (
                    <View
                      key={castMember}
                      style={index === 0 ? undefined : { marginLeft: archiveObjectOverlap }}
                    >
                      <AvatarReveal
                        castMember={castMember as CastMember}
                        size={archiveObjectSize}
                        shape="object"
                      />
                    </View>
                  ))}
              </View>
            ) : null}
          </View>

          <Pressable
            onPress={() => router.push("/memory" as never)}
            style={({ pressed }) => [styles.archiveMemoryLink, pressed && { opacity: 0.75 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.archiveMemoryLinkTitle}>What the line remembers</Text>
              <Text style={styles.archiveMemoryLinkBody}>Notes, threads, voices.</Text>
            </View>
            <Text style={styles.archiveMemoryLinkChevron}>›</Text>
          </Pressable>

          <WeeklyReflectionSection
            currentSynthesis={gameState.currentSynthesis}
            isGeneratingSynthesis={weeklySynthesis.isGeneratingSynthesis}
            onGenerateSynthesis={weeklySynthesis.generate}
            persona={gameState.persona}
            transmissions={gameState.recentTransmissions}
          />

          <MemoryArchiveSection
            filter={archiveFilter}
            onFilterChange={setArchiveFilter}
            onTogglePin={togglePinnedSignal}
            pinnedSignalIds={pinnedSignalIds}
            transmissions={transmissions}
          />
        </ScrollView>
        <BottomNav />
      </SafeAreaView>
    </LinearGradient>
  );
}
