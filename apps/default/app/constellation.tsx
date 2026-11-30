import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { useConvexAuth, useQuery } from "convex/react";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/convex/_generated/api";
import type { GameState } from "@/lib/futureself";
import { getLocalDateKey } from "@/lib/futureself";
import { ConstellationMap } from "@/components/constellation-map";
import { DivergenceGauge } from "@/components/divergence-gauge";
import { AvatarReveal } from "@/components/avatar-reveal";
import { TimelineMorphStrip } from "@/components/timeline-morph-strip";
import { BottomNav } from "@/components/bottom-nav";
import { RitualState } from "@/components/ritual-state";
import { formatCastMember } from "@/lib/futureself";
import { COLORS } from "@/lib/design-tokens";
import type { CastMember, ConstellationStar } from "@/lib/futureself";
import Animated, { FadeIn, FadeInUp, ZoomIn } from "react-native-reanimated";
import { ScreenGrain } from "@/components/ui/night-grain";
import { AuthScreen } from "@/components/auth-screen";
import { useDemoGameState, useDemoTimelineActive } from "@/lib/demo-timeline";

const AURA_DESCRIPTIONS: Record<CastMember, string> = {
  future_self: "The you who made it through — writes about your actual day, by name.",
  future_best_friend: "Your oldest friend, ten years on — tells you the truth with love.",
  future_mentor: "The teacher you became — names the one move that matters tonight.",
  future_partner: "The love that stayed — writes about home, and who you are in it.",
  future_employee: "Someone you led well — tells you what your work became.",
  future_customer: "A stranger your work touched — proof it mattered.",
  future_child: "The kid who got your best — writes in short, clear lines.",
  future_stranger: "A life you brushed past — shows a road you never saw.",
  alternate_self: "The you on the other road — what if you had turned left.",
  shadow: "The part you avoid, made visible — only arrives when the line drifts.",
  the_ceiling: "The you who chose safe over true — still in the same room.",
  the_flatlined: "The you who stopped feeling much — quiet, almost gone.",
  the_resentee: "The you who kept score — holding what was never repaid.",
  the_grandfather: "The elder you could become — patient, far-seeing, kind.",
  the_exhausted_winner: "The you who won and burned out — warns about the price.",
  the_ghost: "The you who stopped showing up — haunts the line between choices.",
  the_disappointed_healer: "The healer who gave too much — asks who healed her.",
  the_dissolver: "The you who let it all go — peace, at the cost of everything.",
};

export default function ConstellationPage() {
  const dateKey = getLocalDateKey();
  const demoActive = useDemoTimelineActive();
  const demoState = useDemoGameState();
  const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
  const shouldQuery = !demoActive && !isAuthLoading && isAuthenticated;
  const queriedState = useQuery(
    api.game.getState,
    shouldQuery ? { dateKey } : "skip",
  ) as GameState | undefined | null;
  const state = demoActive ? demoState : queriedState;

  if (!demoActive && !isAuthLoading && !isAuthenticated) {
    return (
      <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={s.bg}>
        <ScreenGrain />
        <Image
          source={require("@/assets/images/night-sky.webp")}
          style={s.sky}
          resizeMode="cover"
        />
        <StatusBar style="light" />
        <SafeAreaView style={s.safeArea}>
          <AuthScreen />
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (!state || (!demoActive && isAuthLoading)) {
    return (
      <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={s.bg}>
        <ScreenGrain />
        {/* The constellation lives in a real sky (docs/design.md § Imagery):
            Night Letters deep-field under the procedural stars — texture,
            not spectacle. */}
        <Image
          source={require("@/assets/images/night-sky.webp")}
          style={s.sky}
          resizeMode="cover"
        />
        <StatusBar style="light" />
        <SafeAreaView style={s.loading}>
          <Text style={s.loadingText}>Tuning the constellation...</Text>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  const persona = state.persona;
  const divergenceScore = persona?.timelineDivergenceScore ?? 0;
  const litStars = state.constellation.filter((s) => s.state === "lit" || s.state === "dim");
  const lockedStars = state.constellation.filter((s) => s.state === "locked" || s.state === "quiet");
  const nextUnlock = state.constellation.find((s) => s.state === "locked" || s.state === "quiet");

  return (
    <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={s.bg}>
        <ScreenGrain />
        {/* The constellation lives in a real sky (docs/design.md § Imagery):
            Night Letters deep-field under the procedural stars — texture,
            not spectacle. */}
        <Image
          source={require("@/assets/images/night-sky.webp")}
          style={s.sky}
          resizeMode="cover"
        />
      <StatusBar style="light" />
      <SafeAreaView style={s.safeArea}>
        <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
          {/* Hero header */}
          <Animated.View entering={FadeInUp.duration(300)} style={s.header}>
            <View style={s.headerIconWrap}>
              <Ionicons name="star-half" size={24} color="#F7D38B" />
            </View>
            <Text style={s.headerEyebrow}>CONSTELLATION</Text>
            <Text style={s.headerTitle}>
              {litStars.length} voice{litStars.length !== 1 ? "s" : ""} on the line
            </Text>
            <Text style={s.headerCopy}>
              Each voice is a node in your timeline. Your daily choices shape which ones draw close.
            </Text>
            {litStars.length <= 1 ? (
              <Text style={s.sparseNote}>
                The map is sparse on purpose — it charts where your line can
                still go.
              </Text>
            ) : null}
          </Animated.View>

          {/* Timeline morph — scrub between unlocked voices to see how the line shifts */}
          {litStars.length > 0 ? (
            <Animated.View entering={FadeInUp.delay(150).duration(400)} style={s.morphCard}>
              <Text style={s.cardTitle}>Your timeline</Text>
              <Text style={s.morphCopy}>
                Tap through your unlocked voices to see how far the line has drifted.
              </Text>
              <TimelineMorphStrip stars={litStars} divergenceScore={divergenceScore} size={160} />
            </Animated.View>
          ) : null}

          {/* Star map */}
          <Animated.View entering={ZoomIn.delay(200).duration(600).springify().damping(14)} style={s.mapCard}>
            <ConstellationMap
              stars={state.constellation}
              divergenceScore={divergenceScore}
              size={320}
              nextUnlockLabel={nextUnlock?.label}
            />
          </Animated.View>

          {/* Divergence gauge */}
          <Animated.View entering={FadeIn.delay(400).duration(400)} style={s.gaugeCard}>
            <Text style={s.cardTitle}>Timeline divergence</Text>
            <DivergenceGauge score={divergenceScore} label={getDivergenceLabel(divergenceScore)} />
          </Animated.View>

          {/* Lit voices grid */}
          {litStars.length > 0 ? (
            <Animated.View entering={FadeInUp.delay(300).duration(400)} style={s.sectionCard}>
              <Text style={s.cardTitle}>Active voices</Text>
              <View style={s.voiceGrid}>
                {litStars.map((star) => (
                  <VoiceCard key={star.castMember} star={star} />
                ))}
              </View>
            </Animated.View>
          ) : null}

          {/* Locked voices */}
          {lockedStars.length > 0 ? (
            <Animated.View entering={FadeInUp.delay(400).duration(400)} style={s.sectionCard}>
              <Text style={s.cardTitle}>Approaching</Text>
              <View style={s.voiceGrid}>
                {lockedStars.map((star) => (
                  <LockedVoiceCard key={star.castMember} star={star} />
                ))}
              </View>
            </Animated.View>
          ) : null}

          {/*
            Your pattern moved here from Today (docs/ux-direction.md pass 10):
            streak risk, the freeze shield and the shape of your last seven
            moves are facts about the *line*, not about today's act, and they
            were sitting underneath the letter competing with it.
          */}
          {persona && (state.recentChoices ?? []).length > 0 ? (
            <Animated.View entering={FadeInUp.delay(450).duration(400)}>
              <RitualState persona={persona} recentChoices={(state.recentChoices ?? []).slice(0, 7)} />
            </Animated.View>
          ) : null}

          {/* Open threads */}
          {state.openThreads.length > 0 ? (
            <Animated.View entering={FadeInUp.delay(500).duration(400)} style={s.sectionCard}>
              <Text style={s.cardTitle}>Open threads</Text>
              {state.openThreads.map((thread) => (
                <View key={thread.id} style={s.threadItem}>
                  <View style={s.threadHeader}>
                    <Ionicons name="git-branch-outline" size={14} color="#F7D38B" />
                    <Text style={s.threadCast}>{formatCastMember(thread.castMember)}</Text>
                  </View>
                  <Text style={s.threadTitle}>{thread.title}</Text>
                  <Text style={s.threadSeed}>{thread.seed}</Text>
                </View>
              ))}
            </Animated.View>
          ) : null}
        </ScrollView>
        <BottomNav />
      </SafeAreaView>
    </LinearGradient>
  );
}

function VoiceCard({ star }: { star: ConstellationStar }) {
  return (
    <View style={s.voiceCard}>
      <AvatarReveal castMember={star.castMember} size={56} />
      <Text style={s.voiceName}>{star.label}</Text>
      <Text style={s.voiceMood}>{star.emotionalRegister}</Text>
      <Text style={s.voiceDesc}>{AURA_DESCRIPTIONS[star.castMember]}</Text>
    </View>
  );
}

function LockedVoiceCard({ star }: { star: ConstellationStar }) {
  const isQuiet = star.state === "quiet";
  // Unchosen Selves (the_* cast) are the dark-mirror roster — they get a
  // distinct violet treatment so the mechanic is legible as a category of
  // its own, not just "another locked voice."
  const isUnchosen = star.castMember.startsWith("the_");
  const orbColor = isUnchosen ? "rgba(176,140,240,0.55)" : "rgba(247,211,139,0.4)";
  return (
    <View style={[s.voiceCard, s.voiceCardLocked, isUnchosen && s.voiceCardDark]}>
      <View style={s.lockedAvatarWrap}>
        <AvatarReveal castMember={star.castMember} size={56} />
        <View style={s.lockedVeil}>
          <Ionicons
            name={isQuiet ? "moon" : "lock-closed"}
            size={16}
            color={orbColor}
          />
        </View>
      </View>
      {isUnchosen ? <Text style={s.darkEyebrow}>Unchosen self</Text> : <Text style={s.darkEyebrow}>Not yet on the line</Text>}
      <Text style={[s.voiceNameLocked, isUnchosen && s.voiceNameDark]}>{star.label}</Text>
      <Text style={s.voiceDescLocked}>{AURA_DESCRIPTIONS[star.castMember]}</Text>
      <Text style={s.voiceHint}>{isQuiet ? "A whisper of this voice is already here — keep answering." : "Keep answering nightly — this voice draws closer."}</Text>
    </View>
  );
}

function getDivergenceLabel(score: number): string {
  if (score >= 5) return "shadow close";
  if (score >= 3) return "flickering";
  if (score >= 1) return "slight drift";
  return "steady";
}

const s = StyleSheet.create({
  sky: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
    opacity: 0.55,
    pointerEvents: "none",
  },
  bg: { flex: 1 },
  safeArea: { flex: 1 },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    color: "#BFC6DE",
    fontSize: 15,
    fontWeight: "700",
  },
  content: {
    padding: 20,
    paddingBottom: 60,
    gap: 16,
  },
  header: {
    alignItems: "center",
    gap: 8,
    paddingTop: 20,
  },
  headerIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(247,211,139,0.1)",
    borderWidth: 1,
    borderColor: "rgba(247,211,139,0.2)",
  },
  headerEyebrow: {
    color: "#F7D38B",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  headerTitle: {
    color: "#F8F0DE",
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: -0.8,
  },
  headerCopy: {
    color: "#AEB6D4",
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    maxWidth: 300,
  },
  sparseNote: {
    color: "#6F7591",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
    fontStyle: "italic",
    textAlign: "center",
    maxWidth: 300,
  },
  mapCard: {
    alignItems: "center",
    padding: 20,
    borderRadius: 30,
    backgroundColor: "rgba(14,17,34,0.6)",
    borderWidth: 1,
    borderColor: "rgba(247,211,139,0.12)",
  },
  morphCard: {
    alignItems: "center",
    gap: 10,
    padding: 20,
    borderRadius: 28,
    backgroundColor: "rgba(14,17,34,0.72)",
    borderWidth: 1,
    borderColor: COLORS.mist,
  },
  morphCopy: {
    color: "#AEB6D4",
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
    maxWidth: 260,
    marginBottom: 4,
  },
  gaugeCard: {
    alignItems: "center",
    gap: 12,
    padding: 20,
    borderRadius: 28,
    backgroundColor: "rgba(14,17,34,0.72)",
    borderWidth: 1,
    borderColor: COLORS.mist,
  },
  cardTitle: {
    color: "#F8F0DE",
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  sectionCard: {
    gap: 12,
    padding: 20,
    borderRadius: 28,
    backgroundColor: "rgba(14,17,34,0.72)",
    borderWidth: 1,
    borderColor: COLORS.mist,
  },
  voiceGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  voiceCard: {
    width: "48%",
    flexGrow: 1,
    alignItems: "center",
    gap: 6,
    padding: 14,
    borderRadius: 20,
    backgroundColor: "rgba(247,211,139,0.06)",
    borderWidth: 1,
    borderColor: "rgba(247,211,139,0.12)",
  },
  voiceCardLocked: {
    backgroundColor: COLORS.mistSoft,
    borderColor: COLORS.mist,
  },
  voiceCardDark: {
    backgroundColor: "rgba(93,63,148,0.1)",
    borderColor: "rgba(176,140,240,0.18)",
  },
  lockedOrb: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(14,17,34,0.6)",
    borderWidth: 1,
    borderColor: "rgba(247,211,139,0.1)",
  },
  lockedAvatarWrap: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.55,
  },
  lockedVeil: {
    position: "absolute",
    bottom: -4,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(14,17,34,0.9)",
    borderWidth: 1,
    borderColor: "rgba(247,211,139,0.25)",
  },
  lockedOrbDark: {
    borderColor: "rgba(176,140,240,0.28)",
    backgroundColor: "rgba(14,17,34,0.72)",
  },
  darkEyebrow: {
    color: "#B08CF0",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
    textAlign: "center",
  },
  voiceNameDark: {
    color: "#C9B6F0",
  },
  voiceName: {
    color: "#F8F0DE",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  voiceNameLocked: {
    color: "#8F96B4",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  voiceMood: {
    color: "#F7D38B",
    fontSize: 11,
    fontWeight: "700",
    fontStyle: "italic",
    textAlign: "center",
  },
  voiceDesc: {
    color: "#AEB6D4",
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center",
  },
  voiceDescLocked: {
    color: "#9BA1B8",
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center",
  },
  voiceHint: {
    color: "#6F7591",
    fontSize: 10,
    lineHeight: 14,
    textAlign: "center",
    fontWeight: "600",
  },
  threadItem: {
    gap: 6,
    padding: 14,
    borderRadius: 18,
    backgroundColor: COLORS.mistSoft,
    borderWidth: 1,
    borderColor: COLORS.mist,
  },
  threadHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  threadCast: {
    color: "#F7D38B",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  threadTitle: {
    color: "#F8F0DE",
    fontSize: 15,
    fontWeight: "700",
  },
  threadSeed: {
    color: "#BFC6DE",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
  },
});
