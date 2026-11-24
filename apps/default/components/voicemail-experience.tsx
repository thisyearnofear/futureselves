import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Image } from "expo-image";
import Animated, { FadeIn, FadeInUp } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { useLocalVoicemail } from "@/hooks/use-local-voicemail";
import { AvatarReveal } from "@/components/avatar-reveal";
import { BottomNav } from "@/components/bottom-nav";
import { PrimaryButton } from "@/components/ui/primary-button";
import { presentAwakenedPaywall } from "@/lib/revenuecat";
import { buildSignalLink } from "@/lib/futureself";
import { COLORS } from "@/lib/design-tokens";
import { styles } from "./voicemail-experience.styles";

export function VoicemailExperience() {
  const status = useQuery(api.voicemail.getVoicemailStatus);

  if (!status) {
    return (
      <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={styles.gradientBg}>
        <View style={[styles.centerStack, { flex: 1, justifyContent: "center" }]}>
          <Text style={styles.stateLine}>checking the line</Text>
        </View>
      </LinearGradient>
    );
  }

  if (!status.unlocked) {
    return <LockedState streak={status.streak} nextMilestone={status.nextMilestone ?? null} />;
  }

  return (
    <UnlockedExperience
      credits={status.credits}
      tier={status.tier}
      streak={status.streak}
    />
  );
}

function LockedState({
  streak,
  nextMilestone,
}: {
  streak: number;
  nextMilestone: number | null;
}) {
  const [isPresentingPaywall, setIsPresentingPaywall] = useState(false);
  const syncEntitlement = useMutation(api.revenuecat.syncEntitlementFromClient);

  const handleUnlockNow = async () => {
    if (Platform.OS !== "web") await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsPresentingPaywall(true);
    try {
      const result = await presentAwakenedPaywall();
      if (result === "purchased" || result === "restored") {
        // Fast-path confirmation — see docs/shipaton-2026.md "Sync architecture".
        // The webhook will also arrive and apply the same state.
        await syncEntitlement({ hasAwakenedEntitlement: true });
      }
    } finally {
      setIsPresentingPaywall(false);
    }
  };

  return (
    <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={styles.gradientBg}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Animated.View entering={FadeIn.duration(800)} style={styles.centerStack}>
          <Text style={styles.eyebrow}>the last voicemail</Text>
          <Text style={styles.title}>A voice from the far end</Text>
          <Text style={styles.subtitle}>
            A voicemail from your future self, built from your own words on the line.
          </Text>

          {/* Where the line stands — a state, not a countdown. */}
          <View style={styles.measure}>
            <View style={styles.hairline} />
            <View style={styles.quietRow}>
              <View style={styles.rowMark} />
              <Text style={styles.stateLine}>
                {nextMilestone
                  ? `day ${streak} — opens at day ${nextMilestone}`
                  : "the line keeps count"}
              </Text>
            </View>
            <View style={styles.hairline} />
          </View>

          {/* The one monetization act gets the one special material. */}
          <View style={styles.ctaWrap}>
            <PrimaryButton
              label="Wake this voice now"
              onPress={handleUnlockNow}
              loading={isPresentingPaywall}
            />
          </View>
          <Text style={styles.subtext}>
            Awakened voices don't wait for a milestone — they're always on the line.
          </Text>

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>what waits on the line</Text>
            <View style={styles.hairline} />
            <View style={styles.quietRow}>
              <View style={styles.rowMark} />
              <Text style={styles.lineText}>
                A voicemail from your future self, voiced on-device
              </Text>
            </View>
            <View style={styles.quietRow}>
              <View style={styles.rowMark} />
              <Text style={styles.lineText}>
                Built from your check-ins, choices, and emotional arc
              </Text>
            </View>
            <View style={styles.quietRow}>
              <View style={styles.rowMark} />
              <Text style={styles.lineText}>
                Written, critiqued, and rewritten before it reaches you
              </Text>
            </View>
            <View style={styles.hairline} />
          </View>
        </Animated.View>
      </ScrollView>
      <BottomNav />
    </LinearGradient>
  );
}

// The pipeline reports real stages; the wait names the one it's on. No staged
// ticks, no checkmarks, no percentage — design.md § Wait states.
const WAIT_STAGES = [
  "Reading your journey",
  "Finding the core feeling",
  "Writing the unspoken words",
  "Reading it back, critically",
  "Giving it a voice, on-device",
  "Putting it together",
] as const;

function UnlockedExperience({
  credits,
  tier,
  streak,
}: {
  credits: number;
  tier: string;
  streak: number;
}) {
  const [mode, setMode] = useState<"context" | "manual">("context");
  const [situation, setSituation] = useState("");
  const { generate, isGenerating, result, error, step, reset } = useLocalVoicemail();

  const isPremium = tier === "premium";

  const handleGenerate = async () => {
    if (Platform.OS !== "web") await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await generate();
  };

  if (result) {
    return <VoicemailResult result={result} onReset={reset} isPremium={isPremium} />;
  }

  return (
    <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={styles.gradientBg}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInUp.duration(400)} style={styles.centerStack}>
          <Text style={styles.eyebrow}>the last voicemail</Text>
          <Text style={styles.title}>A voice from the far end</Text>
          <Text style={styles.subtitle}>
            {isPremium
              ? "The awakened line — written through, voiced, and read back critically."
              : "Your future self has a message, built from your own words on the line."}
          </Text>
          {/* Entitlement is a state of the line, said in small caps — never a
              badge and never a credits counter. */}
          <Text style={[styles.stateLine, isPremium && { color: COLORS.gold }]}>
            {isPremium
              ? "awakened"
              : `${credits} voicemail${credits !== 1 ? "s" : ""} held on this line`}
          </Text>
        </Animated.View>

        {!isGenerating ? (
          <Animated.View entering={FadeIn.duration(400)} style={styles.measure}>
            {isPremium && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>where it begins</Text>
                <View style={styles.hairline} />
                <Pressable
                  style={({ pressed }) => [styles.quietRow, pressed && styles.pressed]}
                  onPress={() => setMode("context")}
                >
                  <View style={[styles.rowMark, mode === "context" && styles.rowMarkActive]} />
                  <Text style={[styles.optionLabel, mode === "context" && styles.optionLabelActive]}>
                    From my journey
                  </Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [styles.quietRow, pressed && styles.pressed]}
                  onPress={() => setMode("manual")}
                >
                  <View style={[styles.rowMark, mode === "manual" && styles.rowMarkActive]} />
                  <Text style={[styles.optionLabel, mode === "manual" && styles.optionLabelActive]}>
                    A situation you name
                  </Text>
                </Pressable>
                <View style={styles.hairline} />
              </View>
            )}

            {isPremium && mode === "manual" && (
              <TextInput
                style={styles.input}
                placeholder="Describe the situation in one sentence"
                placeholderTextColor={COLORS.subtle}
                value={situation}
                onChangeText={setSituation}
                multiline
              />
            )}

            {mode === "context" && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>built from</Text>
                <View style={styles.hairline} />
                <View style={styles.quietRow}>
                  <View style={styles.rowMark} />
                  <Text style={styles.lineText}>
                    Your last {Math.min(streak, 14)} days of check-ins
                  </Text>
                </View>
                <View style={styles.quietRow}>
                  <View style={styles.rowMark} />
                  <Text style={styles.lineText}>Your recent choices and emotional arc</Text>
                </View>
                <View style={styles.quietRow}>
                  <View style={styles.rowMark} />
                  <Text style={styles.lineText}>Delivered by your future self, on-device</Text>
                </View>
                <View style={styles.hairline} />
              </View>
            )}

            <View style={styles.ctaWrap}>
              <PrimaryButton
                label="Write the voicemail"
                onPress={handleGenerate}
                disabled={isPremium && mode === "manual" && !situation.trim()}
              />
            </View>
          </Animated.View>
        ) : (
          <Animated.View entering={FadeIn.duration(400)} style={styles.waitWrap}>
            <Text style={styles.eyebrow}>writing</Text>
            <View style={styles.hairline} />
            <Text style={styles.waitStage}>
              {WAIT_STAGES[Math.min(step, WAIT_STAGES.length - 1)]}
            </Text>
            <Text style={styles.waitHonest}>This can take a minute.</Text>
          </Animated.View>
        )}

        {error && <Text style={styles.errorText}>{error}</Text>}
      </ScrollView>
      <BottomNav />
    </LinearGradient>
  );
}

// ─── Voicemail Result ────────────────────────────────────────────────────────

interface LocalVoicemailResult {
  transcript: string;
  emotionalCore: string;
  audioUrl: string | null;
  generationTier?: string;
  critique?: string;
  imageUrl?: string;
  videoUrl?: string;
}

function VoicemailResult({ result, onReset, isPremium }: { result: LocalVoicemailResult; onReset: () => void; isPremium: boolean }) {
  const player = useAudioPlayer(result.audioUrl);
  const status = useAudioPlayerStatus(player);

  const togglePlayback = () => {
    if (status.playbackState === "playing") {
      player.pause();
    } else {
      if (Platform.OS !== "web") void Haptics.selectionAsync();
      player.play();
    }
  };

  const handleShare = async () => {
    const signalLink = buildSignalLink({
      type: "transmission",
      cast: "future_self",
      quote: result.transcript,
    });
    const message = `"${result.transcript}"\n\n— A voicemail from my future self\n${signalLink}`;
    try {
      await Share.share({ message });
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <LinearGradient colors={["#080A17", "#11162B", "#21172D"]} style={styles.gradientBg}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeIn.duration(600)} style={styles.resultCard}>
          <AvatarReveal castMember="future_self" size={80} />

          <Text style={styles.emotionalCore}>{result.emotionalCore}</Text>
          <View style={styles.hairline} />

          {isPremium && result.imageUrl ? (
            <View style={styles.mediaPlaceholder}>
              <Image
                source={{ uri: result.imageUrl }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                transition={1000}
              />
              <Pressable onPress={togglePlayback} style={styles.playButtonOverlay}>
                <Ionicons
                  name={status.playbackState === "playing" ? "pause-circle" : "play-circle"}
                  size={80}
                  color={COLORS.gold}
                />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={togglePlayback}
              style={({ pressed }) => [styles.audioPlayer, pressed && styles.pressed]}
            >
              <View style={styles.audioPlayButton}>
                <Ionicons
                  name={status.playbackState === "playing" ? "pause" : "play"}
                  size={28}
                  color={COLORS.ink}
                />
              </View>
              <View style={styles.audioPlayerInfo}>
                <Text style={styles.audioLabel}>
                  {status.playbackState === "playing" ? "Playing" : "Tap to listen"}
                </Text>
                <Text style={styles.audioSubtext}>
                  {result.audioUrl ? "Voiced on-device" : "Voice unavailable"}
                </Text>
              </View>
            </Pressable>
          )}

          <Text style={styles.transcript}>"{result.transcript}"</Text>

          {result.critique ? (
            <View style={styles.critiqueSection}>
              <Text style={styles.sectionLabel}>how it was read back</Text>
              <View style={styles.hairline} />
              <Text style={styles.critiqueText}>{result.critique}</Text>
            </View>
          ) : null}

          {/* Which line produced this is a state, said once in small caps. */}
          {result.generationTier ? (
            <Text style={[styles.stateLine, result.generationTier === "premium" && { color: COLORS.gold }]}>
              {result.generationTier === "premium" ? "awakened line" : "free line"}
            </Text>
          ) : null}

          <Pressable
            style={({ pressed }) => [styles.shareRow, pressed && styles.pressed]}
            onPress={handleShare}
          >
            <Text style={styles.shareText}>Share the unspoken</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.resetRow, pressed && styles.pressed]}
            onPress={onReset}
          >
            <Text style={styles.resetText}>Write another</Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
      <BottomNav />
    </LinearGradient>
  );
}
