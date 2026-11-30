import { Fragment, useState, useEffect } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeIn, FadeInUp, FadeOut, SlideInDown, useSharedValue, useAnimatedStyle, withTiming, runOnJS, Easing, withRepeat, withSequence } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import type { Id } from "@/convex/_generated/dataModel";
import type {
  CastMember,
  Choice,
  ChoiceOutcome,
  ConstellationStar,
  PersonaState,
  StateSignals,
  SynthesisState,
  ThreadState,
  TransmissionState,
} from "@/lib/futureself";
import { formatCastMember } from "@/lib/futureself";
import { AvatarReveal } from "@/components/avatar-reveal";
import { useReduceMotion } from "@/hooks/use-reduce-motion";
import { ConstellationMap } from "@/components/constellation-map";
import { DivergenceGauge } from "@/components/divergence-gauge";
import { TransmissionPlayer } from "@/components/transmission-player";
import { styles } from "@/components/futureself-home.styles";
import { COLORS, DIVERGENCE_BAND_COLORS } from "@/lib/design-tokens";
import { LetterBody, LetterTitle } from "@/components/letter";

type IconName = keyof typeof Ionicons.glyphMap;

export function HoldToCommitButton({
  onCommit,
  isProcessing,
  defaultText,
  style,
  textStyle,
}: {
  onCommit: () => void;
  isProcessing: boolean;
  defaultText: string;
  style?: any;
  textStyle?: any;
}) {
  const progress = useSharedValue(0);
  const isHeld = useSharedValue(false);

  const handlePressIn = () => {
    if (isProcessing) return;
    isHeld.value = true;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    progress.value = withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.ease) }, (finished) => {
      if (finished && isHeld.value) {
        runOnJS(Haptics.notificationAsync)(Haptics.NotificationFeedbackType.Success);
        runOnJS(onCommit)();
      }
    });
  };

  const handlePressOut = () => {
    isHeld.value = false;
    if (progress.value < 1) {
      progress.value = withTiming(0, { duration: 300 });
    }
  };

  const animatedFillStyle = useAnimatedStyle(() => {
    return {
      position: "absolute",
      left: 0,
      top: 0,
      bottom: 0,
      width: `${progress.value * 100}%`,
      backgroundColor: COLORS.mistStrong,
    };
  });

  const animatedScaleStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: 1 - progress.value * 0.03 }],
    };
  });

  return (
    <Pressable
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={isProcessing}
    >
      <Animated.View style={[style, animatedScaleStyle, { overflow: "hidden" }]}>
        <Animated.View style={animatedFillStyle} />
        {isProcessing ? (
          <ActivityIndicator color="#101320" />
        ) : (
          <Text style={textStyle}>{defaultText}</Text>
        )}
      </Animated.View>
    </Pressable>
  );
}

// ─── Session Arc (today's three beats) ───────────────────────────────────────

const ARC_BEATS: Array<{ key: string; label: string; icon: IconName }> = [
  { key: "pull", label: "The word", icon: "key" },
  { key: "voice", label: "The voice", icon: "radio-outline" },
  { key: "answer", label: "The answer", icon: "git-branch-outline" },
];

interface SessionArcProps {
  hasCheckIn: boolean;
  hasTransmission: boolean;
  hasChoice: boolean;
}

/**
 * Makes the daily ritual legible as a three-beat arc (word → voice → answer)
 * instead of a stack of sections. Completed beats stay lit; the next one
 * glows so there is always exactly one obvious next action.
 */
export function SessionArc({ hasCheckIn, hasTransmission, hasChoice }: SessionArcProps) {
  const done = [hasCheckIn, hasTransmission, hasChoice];
  const allDone = done.every(Boolean);

  // The evening nudge lives here now, not in its own banner (pass 10: "one state
  // reporter"). Same true fact — the day rolls at midnight and the arc is
  // unfinished — said by the instrument already reporting the arc, so the screen
  // does not repeat itself to manufacture urgency.
  const hour = new Date().getHours();
  const eyebrow = allDone
    ? "The line is complete"
    : hour >= 18
      ? "The line closes at midnight"
      : "Today’s line";

  // Celebration glow when the full arc is complete — a quiet "you did the
  // thing" beat that fades in after the last beat fills.
  const glowOpacity = useSharedValue(0);
  useEffect(() => {
    if (allDone) {
 glowOpacity.value = withSequence(
 withTiming(0, { duration: 100 }),
 withTiming(0.6, { duration: 600, easing: Easing.out(Easing.quad) }),
 withTiming(0.35, { duration: 1200, easing: Easing.inOut(Easing.sin) }),
 );
 } else {
 glowOpacity.value = withTiming(0, { duration: 300 });
 }
  }, [allDone, glowOpacity]);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glowOpacity.value }));

  return (
    <Animated.View entering={FadeInUp.duration(240)} style={styles.arcCard}>
      {/* Completion glow — a warm halo behind the row when all beats are done */}
      {allDone ? (
 <Animated.View
 pointerEvents="none"
 style={[styles.arcCompletionGlow, glowStyle]}
 />
 ) : null}
      <Text style={[styles.arcEyebrow, allDone && styles.arcEyebrowDone]}>
 {eyebrow}
      </Text>
      <View style={styles.arcRow}>
        {ARC_BEATS.map((beat, index) => {
          const isDone = done[index]!;
          const isNext = !isDone && (index === 0 || done[index - 1]!);
          return (
            <Fragment key={beat.key}>
              {index > 0 ? (
                <View
                  style={[
                    styles.arcLine,
                    isDone && done[index - 1] && styles.arcLineDone,
                  ]}
                />
              ) : null}
              <View style={styles.arcNodeWrap}>
                <View
                  style={[
                    styles.arcNode,
                    isDone && styles.arcNodeDone,
                    isNext && styles.arcNodeNext,
                  ]}
                >
                  {isDone ? (
                    <Animated.View entering={FadeIn.duration(300)}>
                      <Ionicons name="checkmark" size={14} color="#101320" />
                    </Animated.View>
                  ) : isNext ? (
                    <Animated.View entering={FadeIn.duration(300)}>
                      <Ionicons name={beat.icon} size={16} color="#F7D38B" />
                    </Animated.View>
                  ) : (
                    <Ionicons name={beat.icon} size={16} color="#6F7591" />
                  )}
                </View>
              </View>
            </Fragment>
          );
        })}
      </View>
    </Animated.View>
  );
}


interface ActionNudge {
  label: string;
  choice: Choice;
  icon: IconName;
}

interface NextUnlock {
  label: string;
  requirement: string;
  emotionalRegister: string;
  /** Populated for Unchosen Selves (the_* cast) so they get the dark treatment. */
  castMember?: string;
}

const nightDeskHeroStyles = StyleSheet.create({
  hero: {
    backgroundColor: "transparent",
    borderWidth: 0,
    boxShadow: "none",
    overflow: "visible",
    paddingHorizontal: 8,
    paddingTop: 20,
    paddingBottom: 10,
  },
  objectStage: {
    width: 150,
    height: 150,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
    marginBottom: -2,
  },
  objectHalo: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: COLORS.goldTint,
  },
  bandTint: {
    height: 1,
    opacity: 0.55,
  },
  voiceLine: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    maxWidth: 420,
  },
  voiceName: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.2,
    lineHeight: 16,
    textTransform: "uppercase",
  },
  voiceFact: {
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 18,
  },
});

interface HeroSectionProps {
  // No `hasTransmissionToday`: the hero states the product, never the day's
  // state. The arc below it is the only state reporter (pass 10).
  // First-principles fix (Nov 2026): the hero still states the product, but it
  // also names tonight's speaker — object + name + one plain fact line — so no
  // screen is ever a stranger talking about nothing (docs/design.md § Every beat shows its speaker).
  persona: PersonaState | null;
  isDebugMode: boolean;
  forcedCastMember: CastMember | null;
  /** 0-6 divergence score; drives the hero's line-state tint. */
  divergenceScore: number;
  /** Tonight's voice when a transmission exists — the face the letter arrives in. */
  todayCastMember?: CastMember | null;
  /** Tonight's seed word, quoted back in plain language. */
  todayWord?: string | null;
  /**
   * True only while the line has no letters at all. First run changes the one
   * factual line under the object; it does not add an explainer block.
   */
  isFirstRun?: boolean;
  onDebugTap: () => void;
  onOpenSettings: () => void;
  onOpenVoicemail: () => void;
  /**
   * The Last Voicemail route is QVAC-only (`useLocalVoicemail` throws on
   * web), so the entry point is hidden in Firebase AI Logic mode rather
   * than navigating a judge into a dead end.
   */
  showVoicemail?: boolean;
}

// The band ramp lives in design-tokens (DIVERGENCE_BAND_COLORS) — the one
// copy every surface reads from.
const HERO_BAND_COLORS = DIVERGENCE_BAND_COLORS;

export function getDivergenceBand(score: number): number {
  if (score >= 5) return 3;
  if (score >= 3) return 2;
  if (score >= 1) return 1;
  return 0;
}

export function HeroSection({
  persona,
  isDebugMode,
  forcedCastMember,
  divergenceScore,
  todayCastMember,
  todayWord,
  onDebugTap,
  onOpenSettings,
  onOpenVoicemail,
  showVoicemail = true,
  isFirstRun = false,
}: HeroSectionProps) {
  const bandColor = HERO_BAND_COLORS[Math.min(divergenceScore, HERO_BAND_COLORS.length - 1)]!;
  const band = getDivergenceBand(divergenceScore);

  return (
    <Animated.View
      entering={Platform.OS === "web" ? undefined : FadeInUp.duration(260)}
      style={[styles.hero, nightDeskHeroStyles.hero, band > 0 && { borderColor: `${bandColor}55` }]}
    >
      {/* The hero's top edge is the timeline itself — it tints with the band. */}
      <View
        style={[
          styles.heroBandTint,
          nightDeskHeroStyles.bandTint,
          { backgroundColor: band > 0 ? bandColor : "rgba(247,211,138,0.5)" },
        ]}
      />
      <View style={styles.heroTopStack}>
        <View style={styles.heroTopStackLeft}>
          <Pressable disabled={!isDebugMode} onPress={onDebugTap}>
            <View style={styles.signalBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.signalBadgeText}>daily</Text>
            </View>
          </Pressable>
          {showVoicemail ? (
            <Pressable 
              onPress={onOpenVoicemail} 
              style={[styles.signalBadge, { marginLeft: 8, backgroundColor: "rgba(247, 211, 139, 0.15)" }]}
            >
              <Ionicons name="mic-outline" size={12} color="#F7D38B" />
              <Text style={[styles.signalBadgeText, { color: "#F7D38B" }]}>voicemail</Text>
            </Pressable>
          ) : null}
        </View>
        {/*
          One quiet mark for "me" (docs/ux-direction.md pass 14). It used to be a
          pill that said "Ritual settings", which sentences the reader to
          administration and hides the voice, the name and the memory ledger
          behind a form. An initial is the whole affordance; the sheet states the
          four facts and offers the two doors.
        */}
        <Pressable
          accessibilityHint="Your voice, your name, sound, and what the line remembers"
          accessibilityLabel={persona ? `You, ${persona.name}` : "You"}
          accessibilityRole="button"
          onPress={onOpenSettings}
          style={({ pressed }) => [styles.youMark, pressed && styles.pressed]}
        >
          <Text style={styles.youMarkText}>
            {persona?.name?.trim()?.charAt(0)?.toUpperCase() ?? "\u00B7"}
          </Text>
        </Pressable>
      </View>

      {persona?.miraculousYear ? (
        <View style={styles.northStarBadge}>
          <Ionicons name="compass-outline" size={14} color="#F7D38B" />
          <Text style={styles.northStarText} numberOfLines={1}>
            {persona.miraculousYear}
          </Text>
        </View>
      ) : persona?.currentChapter ? (
        <View style={styles.northStarBadge}>
          <Ionicons name="compass-outline" size={14} color="#F7D38B" />
          <Text style={styles.northStarText} numberOfLines={1}>
            {persona.currentChapter}
          </Text>
        </View>
      ) : null}

      {/*
        The hero states the product, never the day's state (pass 10). It used to
        swap its headline on whether today's letter had arrived, which meant the
        masthead reported the same facts as the arc below it — and a visitor
        arriving mid-session read a status line where the thesis should be. The
        arc is the only state reporter now; this is what the thing *is*, every
        time you open it.
      */}
      <View style={nightDeskHeroStyles.objectStage}>
        <View style={nightDeskHeroStyles.objectHalo} />
        <AvatarReveal
          castMember={todayCastMember ?? "future_self"}
          size={112}
          shape="object"
        />
      </View>
      <View style={nightDeskHeroStyles.voiceLine}>
        <Text style={nightDeskHeroStyles.voiceName}>
          {formatCastMember(todayCastMember ?? "future_self")}
        </Text>
        <Text style={nightDeskHeroStyles.voiceFact}>
          {todayWord?.trim()
            ? `answering “${todayWord.trim()}”`
            : todayCastMember
              ? "on the line tonight"
              : isFirstRun
                ? "waiting for your first word"
                : "the line is quiet"}
        </Text>
      </View>

      {/*
        The primer is for the first day (docs/design.md § Progressive
        disclosure). "A letter from a self who made it / one word, one letter,
        one choice" teaches the loop once; a reader on day thirty does not need
        the instructions repeated above the ritual they are about to perform.
        For returning readers the object and one factual line are the whole hero.
      */}
      {isFirstRun ? (
        <>
          <Text style={styles.heroTitle}>A letter from a self who made it.</Text>
          <Text style={styles.heroCopy}>One word. One letter. One choice.</Text>
        </>
      ) : null}
      {isDebugMode && forcedCastMember ? (
        <View style={styles.demoLockPill}>
          <Ionicons name="radio-outline" size={14} color="#F7D38B" />
          <Text style={styles.demoLockText}>
            Demo voice locked: {formatCastMember(forcedCastMember)}
          </Text>
        </View>
      ) : null}

    </Animated.View>
  );
}

interface TransmissionSectionProps {
  transmission: TransmissionState;
  yesterdayAccountability: {
    actionPrompt: string;
    reaction?: "landed" | "not_quite" | "did_it" | "keep_close";
    followedThrough: boolean;
  } | null;
  showTransmissionArrival: boolean;
  transmissionArrivalSweepStyle: any;
  transmissionArrivalGlowStyle: any;
  transmissionArrivalCoreStyle: any;
  shareStatus: string | null;
  onShare: () => void;
  isSavingResponse: boolean;
  /** The voice's reply to the check-in word, before the letter exists. */
  wordAnswer: { line: string; source?: string } | null;
  /** Sentences struck from the model's output before filing — shown in gold. */
  struck?: string[];
  /** Whether the confession was reflected on-device or held local. */
  confessionPrivacy?: {
    status: "reflected" | "held_local";
    line?: string;
    reason?: string;
  } | null;
  onSaveResponse: (payload: {
    reaction?: "landed" | "not_quite" | "did_it" | "keep_close";
    replyNote?: string;
  }) => Promise<void>;
}

export function StorySoFarStrip({
  quote,
  castMember,
}: {
  quote: string;
  castMember: CastMember;
}) {
  return (
    <View style={styles.storySoFarRow}>
      <AvatarReveal castMember={castMember} size={28} />
      <Text style={styles.storySoFarCopy}>
        {`Yesterday you wrote \u201C${quote}\u201D \u2014 tonight ${formatCastMember(castMember)} answers. Tomorrow follows up on your choice.`}
      </Text>
    </View>
  );
}

export function TransmissionSection({
  transmission,
  yesterdayAccountability,
  showTransmissionArrival,
  transmissionArrivalSweepStyle,
  transmissionArrivalGlowStyle,
  transmissionArrivalCoreStyle,
  shareStatus,
  onShare,
  isSavingResponse,
  wordAnswer,
  struck,
  confessionPrivacy,
  onSaveResponse,
}: TransmissionSectionProps) {
  return (
    <>
      {yesterdayAccountability ? (
        <Animated.View entering={FadeInUp.duration(260)} style={styles.accountabilityBanner}>
          <Ionicons
            name={yesterdayAccountability.followedThrough ? "checkmark-circle-outline" : "time-outline"}
            size={15}
            color={yesterdayAccountability.followedThrough ? "#A9F7B5" : "#8F96B4"}
          />
          <Text style={styles.accountabilityText}>
            {yesterdayAccountability.followedThrough
              ? "Yesterday you followed through. The line remembers."
              : "Yesterday's transmission is still waiting for a response."}
          </Text>
        </Animated.View>
      ) : null}
      <Animated.View
        entering={FadeIn.duration(400)}
        style={styles.transmissionShell}
      >
        {transmission.continuity?.epigraphQuote ? (
          <StorySoFarStrip
            quote={transmission.continuity.epigraphQuote}
            castMember={transmission.castMember}
          />
        ) : null}
        <TransmissionPlayer
          confessionPrivacy={confessionPrivacy}
          isSavingResponse={isSavingResponse}
          onSaveResponse={onSaveResponse}
          struck={struck}
          transmission={transmission}
          wordAnswer={wordAnswer}
        />
        {showTransmissionArrival ? (
          <Animated.View
            entering={FadeIn.duration(240)}
            exiting={FadeOut.duration(520)}
            pointerEvents="none"
            style={styles.transmissionArrivalOverlay}
          >
            <Animated.View
              style={[styles.transmissionArrivalSweep, transmissionArrivalSweepStyle]}
            />
            <Animated.View
              style={[styles.transmissionArrivalGlow, transmissionArrivalGlowStyle]}
            />
            <Animated.View
              style={[styles.transmissionArrivalCore, transmissionArrivalCoreStyle]}
            />
            <View style={styles.transmissionArrivalStars}>
              <Animated.View
                entering={FadeInUp.delay(70).duration(260)}
                style={[
                  styles.transmissionArrivalStar,
                  styles.transmissionArrivalStarSmall,
                ]}
              />
              <Animated.View
                entering={FadeInUp.delay(130).duration(280)}
                style={styles.transmissionArrivalStar}
              />
              <Animated.View
                entering={FadeInUp.delay(210).duration(300)}
                style={[
                  styles.transmissionArrivalStar,
                  styles.transmissionArrivalStarSmall,
                ]}
              />
            </View>
            <Animated.View entering={FadeInUp.delay(110).duration(260)}>
              <View style={styles.transmissionArrivalBadge}>
                <View style={styles.transmissionArrivalDot} />
                <Text style={styles.transmissionArrivalEyebrow}>
                  Transmission received
                </Text>
              </View>
            </Animated.View>
            <Animated.Text
              entering={FadeInUp.delay(180).duration(320)}
              style={styles.transmissionArrivalTitle}
            >
              {transmission.audioUrl ? "The voice has arrived." : "The transmission has arrived."}
            </Animated.Text>
            <Animated.Text
              entering={FadeInUp.delay(260).duration(340)}
              style={styles.transmissionArrivalCopy}
            >
              {transmission.audioUrl
                ? "Pause for a breath, then press play."
                : "Read slowly. The next choice still changes tomorrow."}
            </Animated.Text>
          </Animated.View>
        ) : null}
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(200)} style={styles.shareRow}>
        <Pressable
          onPress={onShare}
          style={({ pressed }) => [styles.shareButton, pressed && styles.pressed]}
        >
          <Ionicons name="share-outline" size={18} color="#F7D38B" />
          <Text style={styles.shareButtonText}>{shareStatus ?? "Share this moment"}</Text>
        </Pressable>
      </Animated.View>
    </>
  );
}

// ─── Yesterday Moment ────────────────────────────────────────────────────────

interface YesterdayMomentProps {
  actionPrompt: string;
  onRespond: (reaction: "did_it" | "not_quite" | "keep_close") => void;
  onDismiss: () => void;
  isResponding: boolean;
}

export function YesterdayMoment({
  actionPrompt,
  onRespond,
  onDismiss,
  isResponding,
}: YesterdayMomentProps) {
  return (
    <Animated.View
      entering={Platform.OS === "web" ? undefined : FadeInUp.duration(320)}
      style={styles.yesterdayCard}
    >
      <View style={styles.yesterdayHeader}>
        <Ionicons name="arrow-back-circle-outline" size={18} color="#F7D38B" />
        <Text style={styles.yesterdayEyebrow}>Yesterday</Text>
      </View>
      <Text style={styles.yesterdayAction}>{actionPrompt}</Text>
      <Text style={styles.yesterdayQuestion}>Did you follow through?</Text>
      <View style={styles.yesterdayButtons}>
        <Pressable
          disabled={isResponding}
          onPress={() => onRespond("did_it")}
          style={({ pressed }) => [
            styles.yesterdayButton,
            styles.yesterdayButtonPrimary,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="checkmark-circle-outline" size={16} color="#101320" />
          <Text style={styles.yesterdayButtonTextPrimary}>I did it</Text>
        </Pressable>
        <Pressable
          disabled={isResponding}
          onPress={() => onRespond("not_quite")}
          style={({ pressed }) => [
            styles.yesterdayButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.yesterdayButtonText}>Not quite</Text>
        </Pressable>
        <Pressable
          disabled={isResponding}
          onPress={() => onRespond("keep_close")}
          style={({ pressed }) => [
            styles.yesterdayButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.yesterdayButtonText}>Keeping it close</Text>
        </Pressable>
      </View>
      <Pressable onPress={onDismiss} style={styles.yesterdayDismiss}>
        <Text style={styles.yesterdayDismissText}>Skip for now</Text>
      </Pressable>
    </Animated.View>
  );
}

// ─── Receive Signal Section ──────────────────────────────────────────────────

interface ReceiveSignalSectionProps {
  isReceiving: boolean;
  word: string;
  note: string;
  showDetailInput: boolean;
  wordNudges: Array<string>;
  noteNudges: Array<string>;
  yesterdayCliffhanger?: string;
  /** When non-null, the mic button appears. `onSpeakWord` fires with the recognized word. */
  onSpeakWord?: (word: string) => void;
  /** `true` while the microphone is capturing or STT is transcribing. */
  isSpeaking?: boolean;
  /** Start recording. Only used when `onSpeakWord` is set. */
  onStartSpeak?: () => void;
  /** Stop recording and begin STT. Only used when `onSpeakWord` is set. */
  onStopSpeak?: () => void;
  /** Duration in seconds of the current recording. */
  speakDuration?: number;
  onWordChange: (value: string) => void;
  onNoteChange: (value: string) => void;
  onToggleDetail: () => void;
  onReceive: () => void;
}

export function ReceiveSignalSection({
  isReceiving,
  word,
  note,
  showDetailInput,
  wordNudges,
  noteNudges,
  yesterdayCliffhanger,
  onSpeakWord,
  isSpeaking = false,
  onStartSpeak,
  onStopSpeak,
  speakDuration = 0,
  onWordChange,
  onNoteChange,
  onToggleDetail,
  onReceive,
}: ReceiveSignalSectionProps) {
  const hasSpeechInput = Boolean(onSpeakWord && onStartSpeak && onStopSpeak);

  // Pulsing halo around the mic when idle so the user's eye lands on it instead
  // of the text input. It gathers only while actively listening.
  const micPulse = useSharedValue(1);
  useEffect(() => {
    if (!isSpeaking) {
      micPulse.value = withTiming(1, { duration: 240 });
      return;
    }
    micPulse.value = withRepeat(
      withSequence(
        withTiming(1.04, {
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
        }),
        withTiming(1, {
          duration: 1100,
          easing: Easing.inOut(Easing.sin),
        }),
      ),
      -1,
      true,
    );
  }, [isSpeaking, micPulse]);
  const micHaloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: micPulse.value }],
  }));

  return (
    <Animated.View
      entering={Platform.OS === "web" ? undefined : FadeInUp.delay(80).duration(260)}
      style={styles.receiveCard}
    >
      <View style={styles.receiveHeader}>
        <View style={styles.receiveIcon}>
          <Ionicons name={hasSpeechInput ? "mic" : "key"} size={22} color="#F7D38B" />
        </View>
        <View style={styles.receiveHeaderCopy}>
          <Text style={styles.sectionTitle}>
            {hasSpeechInput ? "Say one word." : "One word."}
          </Text>
          <Text style={styles.sectionCopy}>
            Future-you does the rest.
          </Text>
        </View>
      </View>

      {yesterdayCliffhanger ? (
        <View style={styles.cliffhangerTeaser}>
          <Ionicons name="moon" size={13} color="#AEB6D4" />
          <Text style={styles.cliffhangerTeaserText}>
            Yesterday&apos;s voice left something unfinished: &ldquo;{yesterdayCliffhanger}&rdquo;
          </Text>
        </View>
      ) : null}

      {hasSpeechInput ? (
        <View style={styles.speechFirstWrap}>
          <View style={styles.micStage}>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.micHalo,
                isSpeaking && styles.micHaloActive,
                micHaloStyle,
              ]}
            />
            <Pressable
              accessibilityLabel={isSpeaking ? "Stop listening" : "Tap to speak one word"}
              onPress={isSpeaking ? onStopSpeak : onStartSpeak}
              style={({ pressed }) => [
                styles.micButtonPrimary,
                isSpeaking && styles.micButtonPrimaryActive,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons
                name={isSpeaking ? "stop" : "mic"}
                size={44}
                color={isSpeaking ? "#FF6B6B" : "#101320"}
              />
            </Pressable>
          </View>
          <Text style={styles.speechHint}>
            {isSpeaking
              ? `Listening… ${Math.round(speakDuration)}s`
              : word
                ? `Heard: "${word}"`
                : "Tap and say one word."}
          </Text>
          <View style={styles.speechFallbackRow}>
            <View style={styles.speechFallbackDivider} />
            <Text style={styles.speechFallbackLabel}>or type</Text>
            <View style={styles.speechFallbackDivider} />
          </View>
          <TextInput
            onChangeText={onWordChange}
            placeholder="threshold"
            placeholderTextColor="#6F7591"
            style={styles.speechFallbackInput}
            value={word}
          />
        </View>
      ) : (
        <View style={styles.wordInputRow}>
          <TextInput
            onChangeText={onWordChange}
            placeholder="threshold"
            placeholderTextColor="#6F7591"
            style={styles.wordInput}
            value={word}
          />
        </View>
      )}
      {!hasSpeechInput && word.trim() ? (
        <Animated.View entering={FadeIn.delay(100).duration(400)} style={styles.wordEchoWrap}>
          <Text style={styles.wordEcho}>
            Future-you heard: &ldquo;{word.trim()}&rdquo;.
          </Text>
        </Animated.View>
      ) : null}
      <NudgeRow
        label="Suggested words"
        options={wordNudges}
        onSelect={onWordChange}
        selected={word}
      />

      <Pressable
        onPress={onToggleDetail}
        style={({ pressed }) => [styles.detailToggle, pressed && styles.pressed]}
      >
        <Ionicons
          name={showDetailInput ? "remove-outline" : "add-outline"}
          size={16}
          color="#F7D38B"
        />
        <Text style={styles.detailToggleText}>
          {showDetailInput ? "Hide detail" : "Add detail"}
        </Text>
      </Pressable>

      {showDetailInput ? (
        <View style={styles.detailWrap}>
          <TextInput
            multiline
            onChangeText={onNoteChange}
            placeholder="Optional: one detail future-you should remember."
            placeholderTextColor="#6F7591"
            style={styles.noteInput}
            textAlignVertical="top"
            value={note}
          />
          <NudgeRow
            label="Detail starters"
            options={noteNudges}
            onSelect={onNoteChange}
            selected={note}
          />
        </View>
      ) : null}

      <HoldToCommitButton
        isProcessing={isReceiving}
        onCommit={onReceive}
        defaultText="Hold to receive today's voice"
        style={styles.receiveButton}
        textStyle={styles.receiveText}
      />
    </Animated.View>
  );
}

interface ChoiceSectionProps {
  transmission: TransmissionState;
  openThreads: Array<ThreadState>;
  selectedThreadId: Id<"narrativeThreads"> | null;
  selectedChoice: Choice | null;
  choiceOutcome: ChoiceOutcome | null;
  /** 0-6 divergence score before the move, for the line-delta readout. */
  divergenceScore: number;
  shouldShowStoryDepth: boolean;
  shouldShowSystemDepth: boolean;
  choiceCopy: Record<Choice, string>;
  actionNudges: Array<ActionNudge>;
  onSelectThread: (id: Id<"narrativeThreads">) => void;
  onChoice: (choice: Choice) => void;
}

export function ChoiceSection({
  transmission,
  openThreads,
  selectedThreadId,
  selectedChoice,
  choiceOutcome,
  divergenceScore,
  shouldShowStoryDepth,
  shouldShowSystemDepth,
  choiceCopy,
  actionNudges,
  onSelectThread,
  onChoice,
}: ChoiceSectionProps) {
  const [hoveredChoice, setHoveredChoice] = useState<Choice | null>(null);

  return (
    <Animated.View entering={SlideInDown.delay(300).duration(400)} style={styles.choiceCard}>
      <View style={styles.choiceHeaderRow}>
        <View style={styles.choiceHeaderIcon}>
          <Ionicons name="git-branch-outline" size={20} color="#F7D38B" />
        </View>
        <View style={styles.choiceHeaderCopy}>
          {/* The choice is a reply to the voice, not a menu — surface the ask. */}
          <Text style={styles.sectionTitle}>How do you answer?</Text>
          <Text style={[styles.sectionCopy, styles.choicePrompt]}>
            &ldquo;{transmission.actionPrompt}&rdquo;
          </Text>
          <Text style={styles.choicePlain}>
            This is the turn in tonight&apos;s story. Pick the move {formatCastMember(transmission.castMember)} will remember tomorrow.
          </Text>
        </View>
      </View>

      {openThreads.length > 0 && (hoveredChoice === "repair" || hoveredChoice === "release") ? (
        <View style={styles.threadTargetSection}>
          <Text style={styles.nudgeLabel}>Choose which thread to aim this at</Text>
          <View style={styles.threadTargetGrid}>
            {openThreads.map((thread) => (
              <Pressable
                key={thread.id}
                onPress={() => onSelectThread(thread.id)}
                style={[
                  styles.threadTargetChip,
                  selectedThreadId === thread.id && styles.threadTargetChipActive,
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.threadTargetEyebrow,
                    selectedThreadId === thread.id && styles.threadTargetEyebrowActive,
                  ]}
                >
                  {formatCastMember(thread.castMember)}
                </Text>
                <Text
                  numberOfLines={2}
                  style={[
                    styles.threadTargetTitle,
                    selectedThreadId === thread.id && styles.threadTargetTitleActive,
                  ]}
                >
                  {thread.title}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {/* Visual choice grid */}
      <View style={styles.choiceGrid}>
        {/* Hero choice: Toward */}
        <VisualChoiceCard
          dealIndex={0}
          choice="toward"
          label={choiceCopy.toward}
          icon="arrow-forward-circle"
          color="#F7D38B"
          isSelected={selectedChoice === "toward"}
          isHovered={hoveredChoice === "toward"}
          onHover={setHoveredChoice}
          onChoice={onChoice}
          isHero
        />

        {/* Secondary choices */}
        <View style={styles.choiceSecondaryRow}>
          <VisualChoiceCard
            dealIndex={1}
            choice="steady"
            label={choiceCopy.steady}
            icon="pause-circle"
            color="#AEB6D4"
            isSelected={selectedChoice === "steady"}
            isHovered={hoveredChoice === "steady"}
            onHover={setHoveredChoice}
            onChoice={onChoice}
          />
          <VisualChoiceCard
            dealIndex={2}
            choice="release"
            label={choiceCopy.release}
            icon="close-circle"
            color="#FF9A9A"
            isSelected={selectedChoice === "release"}
            isHovered={hoveredChoice === "release"}
            onHover={setHoveredChoice}
            onChoice={onChoice}
          />
          <VisualChoiceCard
            dealIndex={3}
            choice="repair"
            label={choiceCopy.repair}
            icon="build-circle"
            color="#A9F7B5"
            isSelected={selectedChoice === "repair"}
            isHovered={hoveredChoice === "repair"}
            onHover={setHoveredChoice}
            onChoice={onChoice}
          />
        </View>
      </View>

      {/* Choice outcome */}
      {choiceOutcome ? (
        <Animated.View entering={FadeIn.duration(300)} style={styles.choiceOutcomeCard}>
          <View style={styles.choiceOutcomeHeader}>
            <Ionicons name="sparkles" size={16} color="#F7D38B" />
            <Text style={styles.choiceOutcomeTitle}>{choiceOutcome.summary}</Text>
          </View>
          <Text style={styles.choiceOutcomeBody}>{choiceOutcome.detail}</Text>
          <Text style={styles.choiceOutcomeMeta}>{choiceOutcome.voiceShift}</Text>
          {selectedChoice ? (
            <ChoiceLineDelta choice={selectedChoice} score={divergenceScore} />
          ) : null}
        </Animated.View>
      ) : null}

      {/* Action nudges */}
      {shouldShowStoryDepth ? (
        <>
          <Text style={styles.nudgeLabel}>Borrow a tiny move</Text>
          <View style={styles.actionNudgeGrid}>
            {actionNudges.map((nudge) => (
              <Pressable
                key={nudge.label}
                onPress={() => onChoice(nudge.choice)}
                style={({ pressed }) => [styles.actionNudge, pressed && styles.pressed]}
              >
                <Ionicons name={nudge.icon} size={16} color="#F7D38B" />
                <Text style={styles.actionNudgeText}>{nudge.label}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </Animated.View>
  );
}

// The divergence effect of each move, shown as a felt consequence after picking.
//
// MIRROR: this must stay identical to `getChoiceDivergenceDelta` in
// packages/backend/convex/choice_effects.ts (toward -2, repair -1, release +1,
// steady 0) — the band below is a claim about the score, and a claim that
// drifts from the server is a lie the user can catch. Note the server applies
// `delta(next) - delta(previous)`, so *changing* a recorded choice can raise
// divergence; this readout describes a first choice from a fresh line.
//
// Release is the rising path on purpose: it is the one move that lets a thread
// go, and the gauge's own tooltip has always said it "invites strange voices".
const CHOICE_DELTA: Record<Choice, { delta: number; note: string }> = {
  toward: { delta: -2, note: "Steadier by 2 — tomorrow's letter will feel calmer." },
  steady: { delta: 0, note: "Held steady — tomorrow meets you where you are." },
  release: { delta: 1, note: "Softer by 1, a little stranger — new room tonight." },
  repair: { delta: -1, note: "Steadier by 1 — a thread is mended." },
};

const LINE_BAND_COLORS = [
  "#F7D38B", // 0
  "#F7D38B", // 1
  "#E8C87A", // 2
  "#D4A017", // 3
  "#B8860B", // 4
  "#7850A0", // 5
  "#5A3A7A", // 6
];

/**
 * The "world reacts" moment: after a choice, show the line's before/after
 * state as seven segments so the divergence system is felt, not just read.
 *
 * Reigns is the reference (docs/design-research.md §1): the consequence of a
 * binary choice lands as *visible movement of a band*, immediately, in the
 * same glance as the choice itself — not as a number that changed somewhere
 * else on the screen. So the segments are keyed by choice, which replays the
 * fill left-to-right every time you move the line, and the direction is
 * spelled out ("steadier" / "held") next to the magnitude.
 */
function ChoiceLineDelta({ choice, score }: { choice: Choice; score: number }) {
  const reduceMotion = useReduceMotion();
  const { delta, note } = CHOICE_DELTA[choice];
  const next = Math.max(0, Math.min(6, score + delta));

  return (
    <View style={styles.lineDeltaRow}>
      <View style={styles.lineDeltaSegments}>
        {Array.from({ length: 7 }, (_, index) => {
          const isSettled = index < next;
          const isFading = !isSettled && index < score;
          const color = LINE_BAND_COLORS[index] ?? "#F7D38B";
          return (
            <Animated.View
              key={`${choice}-${index}`}
              entering={
                reduceMotion
                  ? undefined
                  : FadeIn.delay(index * 45).duration(220)
              }
              style={[
                styles.lineDeltaSegment,
                isSettled && { backgroundColor: color },
                isFading && { backgroundColor: `${color}55`, borderColor: `${color}66` },
              ]}
            />
          );
        })}
      </View>
      <Text style={styles.lineDeltaText}>{note}</Text>
    </View>
  );
}

// ─── The close ─────────────────────────────────────────────────────────────

/**
 * Mirrors the epigraph's snippet width in `packages/backend/convex/game.state.ts`
 * (`trimSnippet(previousResponse.replyNote, 88)`). Capping the input at the same
 * number is the only way the promise "the next letter quotes this" can be kept
 * without ever cutting a word off what the reader wrote.
 */
export const MORNING_NOTE_MAX = 88;

/**
 * How long the line stays closed, said as clock arithmetic rather than a staged
 * number. The day rolls with the local date, so midnight is the one reopening we
 * can name honestly; the letter itself is written when the reader brings a word,
 * which is why the closing line says that out loud instead of promising an hour
 * the system cannot keep (`docs/design.md` § The close).
 */
export function reopenInLabel(now: Date): string {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const minutes = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 60000));
  if (minutes <= 1) return "reopens in a moment";
  if (minutes < 60) return `reopens in ${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  return `reopens in ${hours} ${hours === 1 ? "hour" : "hours"}`;
}

/**
 * The day ends here, in the voice, once the move is made.
 *
 * Two jobs, one surface (`docs/ux-direction.md` pass 11 / `docs/craft-pass.md`
 * pass 9):
 *
 *  1. **The day stops.** Without this the choice's outcome card is the last
 *     thing on screen and it flows straight into progression, weekly reflection
 *     and the story block, so nothing tells the reader the ritual is finished.
 *     The closing line speaks in the letter's register and stops the page.
 *  2. **One line kept for the morning.** The note writes today's `replyNote` —
 *     no new state, no schema change — and `buildContinuityMetadata` already
 *     quotes yesterday's `replyNote` as the epigraph above the next letter, and
 *     feeds it to the prompt as "You told me: …". Leaving something is therefore
 *     a promise the product actually keeps.
 *
 * Two registers, deliberately (`docs/design.md` § Register): the voice speaks in
 * upright serif, the reader's own words come back in italic serif with a gold
 * hairline — the same object as `LetterEpigraph`, mirrored to the end of the day.
 */
export function DayClose({
  keptNote,
  onSaveNote,
  isSaving,
}: {
  keptNote: string | null;
  onSaveNote: (note: string) => Promise<void>;
  isSaving: boolean;
}) {
  const reduceMotion = useReduceMotion();
  const [draft, setDraft] = useState(keptNote ?? "");
  const [isEditing, setIsEditing] = useState(!keptNote);
  // Read once, on mount. A ticking countdown would be a second live instrument
  // on a screen whose motion budget is already spent on the arrival.
  const [now] = useState(() => new Date());

  useEffect(() => {
    setDraft(keptNote ?? "");
    setIsEditing(!keptNote);
  }, [keptNote]);

  const trimmed = draft.trim();
  const canKeep = trimmed.length > 0 && !isSaving;

  async function handleKeep() {
    if (!canKeep) return;
    await onSaveNote(trimmed);
  }

  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInUp.duration(420).delay(160)}
      style={styles.closeWrap}
    >
      <View style={styles.closeRule} />
      <Text style={styles.closeLine}>
        That&rsquo;s today, whole. Set it down &mdash; the line is here when you bring
        it one word.
      </Text>
      <Text style={styles.closeMeta}>{`closed \u00B7 ${reopenInLabel(now)}`}</Text>

      {keptNote && !isEditing ? (
        <Pressable
          accessibilityHint="Opens the line again so you can change what you kept"
          accessibilityRole="button"
          onPress={() => setIsEditing(true)}
          style={({ pressed }) => [styles.closeKept, pressed && styles.pressed]}
        >
          <Text style={styles.closeKeptQuote}>{`\u201C${keptNote}\u201D`}</Text>
          <Text style={styles.closeKeptLabel}>
            kept for the morning &middot; tap to change
          </Text>
        </Pressable>
      ) : (
        <View style={styles.closeComposer}>
          <Text style={styles.closePrompt}>Leave one line for the morning.</Text>
          <TextInput
            accessibilityLabel="One line to keep for the morning"
            maxLength={MORNING_NOTE_MAX}
            multiline
            onChangeText={setDraft}
            placeholder="something the next letter can answer"
            placeholderTextColor="#6F7591"
            style={styles.closeInput}
            value={draft}
          />
          <Pressable
            accessibilityRole="button"
            disabled={!canKeep}
            onPress={() => void handleKeep()}
            style={({ pressed }) => [
              styles.closeKeep,
              !canKeep && styles.closeKeepDisabled,
              pressed && styles.pressed,
            ]}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#101320" />
            ) : (
              <>
                <Text style={styles.closeKeepText}>Keep it</Text>
                <Ionicons name="arrow-forward-outline" size={14} color="#101320" />
              </>
            )}
          </Pressable>
        </View>
      )}
    </Animated.View>
  );
}

const CHOICE_TOMORROW: Record<Choice, string> = {
  toward: "Tomorrow asks how it went.",
  steady: "Tomorrow holds steady with you.",
  release: "Tomorrow lets it lie.",
  repair: "Tomorrow checks the mend.",
};

interface VisualChoiceCardProps {
  choice: Choice;
  /** Deal order — cards arrive one after another, like cards dealt onto a desk. */
  dealIndex: number;
  label: string;
  icon: string;
  color: string;
  isSelected: boolean;
  isHovered: boolean;
  onHover: (choice: Choice | null) => void;
  onChoice: (choice: Choice) => void;
  isHero?: boolean;
}

function VisualChoiceCard({
  choice,
  dealIndex,
  label,
  icon,
  color,
  isSelected,
  isHovered,
  onHover,
  onChoice,
  isHero,
}: VisualChoiceCardProps) {
  // Subtle hover glow animation
  const glowValue = useSharedValue(0);
  useEffect(() => {
    glowValue.value = withTiming(isHovered ? 0.3 : 0, { duration: 200 });
  }, [isHovered, glowValue]);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glowValue.value }));

  // Selection is a state, not a celebration — border and fill carry it.
  // "Nothing bounces" (docs/design.md): the old 1.04 overshoot is gone.
  // Cards are dealt, not rendered (design.md § Everything arrives; nothing
  // appears): a spring entrance from below, staggered by deal order, settling
  // at a small resting tilt — paper on a desk, never orthogonal UI.
  const restingTilt = { toward: "-0.8deg", steady: "0.6deg", release: "-0.5deg", repair: "0.9deg" }[choice] ?? "0deg";
  const dealEntrance = SlideInDown.delay(360 + dealIndex * 90)
    .springify()
    .damping(15)
    .stiffness(110);

  if (isHero) {
    return (
      <Animated.View entering={dealEntrance} style={{ transform: [{ rotate: restingTilt }] }}>
        <Pressable
          onPressIn={() => onHover(choice)}
          onPressOut={() => onHover(null)}
          onPress={() => onChoice(choice)}
          style={({ pressed }) => [
            styles.choiceButtonHero,
            isSelected && styles.choiceButtonHeroActive,
            { borderColor: isSelected ? color : "rgba(247,211,139,0.35)" },
            // 2% compress and release (`docs/design.md` § Sound and weight):
            // enough to feel like a body being pressed, not a bounce.
            pressed && { transform: [{ scale: 0.98 }] },
          ]}
        >
          <Animated.View style={[StyleSheet.absoluteFill, glowStyle, { backgroundColor: color, borderRadius: 20 }]} pointerEvents="none" />
          <View style={styles.choiceIconWrap}>
            <Ionicons name={icon as any} size={28} color={isSelected ? "#101320" : color} />
          </View>
          <Text style={[styles.choiceTextHero, isSelected && { color: "#101320" }]}>
            {label}
          </Text>
          <Text style={[styles.choiceTomorrow, isSelected && { color: "rgba(16,19,32,0.72)" }]}>
            {CHOICE_TOMORROW[choice]}
          </Text>
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={dealEntrance} style={[{ transform: [{ rotate: restingTilt }] }, styles.choiceSecondaryFlex]}>
    <Pressable
      onPressIn={() => onHover(choice)}
      onPressOut={() => onHover(null)}
      onPress={() => {
        // Commit weight is fired once by the caller (`handleChoice`), so a
        // choice gets one haptic and one thud — never two.
        onChoice(choice);
      }}
      style={({ pressed }) => [
        styles.choiceButtonSecondary,
        isSelected && { backgroundColor: `${color}22`, borderColor: `${color}66` },
        pressed && { transform: [{ scale: 0.98 }] },
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, glowStyle, { backgroundColor: color, borderRadius: 16 }]} pointerEvents="none" />
      <Ionicons name={icon as any} size={18} color={isSelected ? color : "#8F96B4"} />
      <View style={styles.choiceSecondaryCopy}>
        <Text style={[styles.choiceTextSecondary, isSelected && { color }]}>
          {label}
        </Text>
        <Text style={styles.choiceTomorrowSmall}>
          {CHOICE_TOMORROW[choice]}
        </Text>
      </View>
    </Pressable>
    </Animated.View>
  );
}

// ─── The Sunday letter (docs/ux-direction.md pass 13) ──────────────────────

/** Sunday + six days, from a `YYYY-MM-DD` key, without timezone drift. */
export function weekWindow(weekStartDateKey: string): { start: string; end: string } | null {
  const [year, month, day] = weekStartDateKey.split("-").map(Number);
  if (!year || !month || !day) return null;
  const start = new Date(year, month - 1, day, 12, 0, 0, 0);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const toKey = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
      date.getDate(),
    ).padStart(2, "0")}`;
  return { start: toKey(start), end: toKey(end) };
}

/**
 * The weekly synthesis, presented the way this product presents everything else:
 * as a letter, once, at the top of the day.
 *
 * Before this it lived in a card called "This week" three screens down, with
 * three stat tiles (`followed through 4 / kept close 1 / landed 0`) — a KPI panel
 * inside a product whose whole argument is that a week of letters is not a
 * dashboard. The synthesis is the only thing in the app that speaks *across*
 * letters; it should read like a letter, not report on one.
 *
 * Register rules applied (`docs/design.md` § Register):
 *  - the week's reading is the voice: upright display serif, letter measure;
 *  - what the week *asks of you* is instructions, so it is the only system-type
 *    content in the object, and it sits last;
 *  - the P.S. is the reader's own most-cherished line, quoted in the italic
 *    serif reserved for their words.
 *
 * It shows while its week is the current week — so it is a Sunday visitor, not
 * another permanent block, and it does not have to be dismissed.
 */
export function SundayLetter({
  synthesis,
  transmissions,
  dateKey,
}: {
  synthesis: SynthesisState;
  transmissions: TransmissionState[];
  dateKey: string;
}) {
  const window = weekWindow(synthesis.weekStartDateKey);
  // Letters arrive sealed (docs/design.md § Progressive disclosure): the week's
  // reading is a sealed row — a seal, a title, a date — and the reader opens it
  // in place, the way the archive already works. A letter rendered fully open in
  // the scroll is a page that has decided for the reader.
  const [opened, setOpened] = useState(false);
  if (!window || dateKey < window.start || dateKey > window.end) return null;

  const week = transmissions.filter(
    (transmission) =>
      transmission.dateKey >= window.start && transmission.dateKey <= window.end,
  );
  // The P.S. comes from a line the reader marked — provenance, not a guess. If
  // they marked none, it quotes the week's first letter, and says so.
  const marked = week.find((transmission) => transmission.response?.reaction === "keep_close");
  const source = marked ?? week[week.length - 1];
  const postscript = source?.cliffhanger?.trim();

  if (!opened) {
    return (
      <Animated.View entering={FadeIn.duration(320)} style={styles.sundaySealedWrap}>
        <Pressable
          accessibilityHint="Opens the week's letter in place"
          accessibilityLabel={`The week, as I remember it, sealed letter, ${formatDateKey(window.start)} to ${formatDateKey(window.end)}`}
          accessibilityRole="button"
          onPress={() => setOpened(true)}
          style={({ pressed }) => [styles.sundaySealedRow, pressed && styles.pressed]}
        >
          <View style={styles.sundaySealedSeal} />
          <View style={styles.sundaySealedText}>
            <Text style={styles.sundaySealedTitle}>The week, as I remember it</Text>
            <Text style={styles.sundaySealedDate}>
              {`${formatDateKey(window.start)} – ${formatDateKey(window.end)}`}
            </Text>
          </View>
          <Ionicons name="chevron-down" size={14} color="#8F96B4" />
        </Pressable>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeIn.duration(320)} style={styles.sundayWrap}>
      <Pressable
        accessibilityHint="Seals the week's letter again"
        accessibilityLabel="The week, as I remember it, opened. Tap to seal again."
        accessibilityRole="button"
        onPress={() => setOpened(false)}
        style={({ pressed }) => [styles.sundayOpenHeader, pressed && styles.pressed]}
      >
        <View style={styles.sundayRule} />
        <View style={styles.sundayOpenHeaderRow}>
          <Text style={styles.sundayEyebrow}>the week, read back</Text>
          <Ionicons name="chevron-up" size={13} color="#8F96B4" />
        </View>
      </Pressable>
      <LetterTitle shape="letter" title="The week, as I remember it" />
      <View style={styles.sundayBody}>
        <LetterBody shape="letter" text={synthesis.summary} />
      </View>
      <Text style={styles.sundayByline}>
        {`${formatDateKey(window.start)} \u2013 ${formatDateKey(window.end)}`}
      </Text>

      {synthesis.actionItems.length > 0 ? (
        <View style={styles.sundayAsks}>
          <Text style={styles.sundayAsksLabel}>what next week asks of you</Text>
          {synthesis.actionItems.map((item) => (
            <Text key={item} style={styles.sundayAsk}>
              {item}
            </Text>
          ))}
        </View>
      ) : null}

      {postscript ? (
        <View style={styles.sundayPostscript}>
          <Text style={styles.sundayPostscriptQuote}>{`P.S. ${postscript}`}</Text>
          <Text style={styles.sundayPostscriptLabel}>
            {marked
              ? `from the line you kept close\u2009\u00B7\u2009${formatDateKey(source?.dateKey ?? window.start)}`
              : "from this week's last letter"}
          </Text>
        </View>
      ) : null}
    </Animated.View>
  );
}

interface WeeklyReflectionProps {
  transmissions: Array<TransmissionState>;
  persona: { streak: number; name: string } | null;
  currentSynthesis?: SynthesisState | null;
  isGeneratingSynthesis?: boolean;
  onGenerateSynthesis?: () => void;
}

export function WeeklyReflectionSection({
  transmissions,
  persona,
  currentSynthesis,
  isGeneratingSynthesis,
  onGenerateSynthesis,
}: WeeklyReflectionProps) {
  if (transmissions.length < 7) return null;

  const last7 = transmissions.slice(0, 7);
  const reactions = last7.filter((t) => t.response?.reaction);
  const didIts = reactions.filter((t) => t.response?.reaction === "did_it").length;
  const keepCloses = reactions.filter((t) => t.response?.reaction === "keep_close").length;
  const landed = reactions.filter((t) => t.response?.reaction === "landed").length;
  const voiceCounts = new Map<string, number>();
  for (const t of last7) {
    voiceCounts.set(t.castMember, (voiceCounts.get(t.castMember) ?? 0) + 1);
  }
  const topVoice = [...voiceCounts.entries()].sort((a, b) => b[1] - a[1])[0];

  const weekLabel = didIts >= 3
    ? "You moved the line forward most days this week."
    : keepCloses >= 3
      ? "You kept the important transmissions close."
      : landed >= 3
        ? "The transmissions are landing. The line is learning your frequency."
        : "The line is still finding your rhythm.";

  return (
    <Animated.View entering={FadeInUp.delay(200)} style={styles.weeklyCard}>
      <View style={styles.weeklyHeader}>
        <Ionicons name="calendar-outline" size={16} color="#F7D38B" />
        <Text style={styles.sectionTitle}>This week</Text>
      </View>
      <Text style={styles.weeklySummary}>{weekLabel}</Text>
      {/*
        The three tiles that used to sit here (`followed through 4 / kept close 1
        / landed 0`) are gone. A week of letters is not a dashboard, and the
        numbers said less than the sentence above them. What the week amounts to
        is now stated once, in the Sunday letter, in the letter's own type.
      */}
      {topVoice ? (
        <Text style={styles.weeklyVoice}>
          {formatCastMember(topVoice[0] as CastMember)} spoke {topVoice[1]} time{topVoice[1] > 1 ? "s" : ""} this week.
        </Text>
      ) : null}

      {/*
        The synthesis itself is no longer rendered here — it is the Sunday letter
        at the top of the day (`SundayLetter`). This section keeps the two things
        that belong to the week rhythm rather than to the reading: the sentence
        about how the week went, and the one control that asks for the reading.
      */}
      {!currentSynthesis && onGenerateSynthesis ? (
        <HoldToCommitButton
          isProcessing={Boolean(isGeneratingSynthesis)}
          onCommit={onGenerateSynthesis}
          defaultText="Synthesize this week"
          style={styles.synthesizeButton}
          textStyle={styles.synthesizeButtonText}
        />
      ) : null}
    </Animated.View>
  );
}

interface ProgressionSectionProps {
  shouldShowStoryDepth: boolean;
  shouldShowSystemDepth: boolean;
  nextUnlock: NextUnlock | null;
  systemSignals: StateSignals;
  constellation: Array<ConstellationStar>;
}

export function ProgressionSection({
  shouldShowStoryDepth,
  shouldShowSystemDepth,
  nextUnlock,
  systemSignals,
  constellation,
  divergenceScore,
}: ProgressionSectionProps & { divergenceScore?: number }) {
  if (!shouldShowStoryDepth) return null;

  const isDarkVoice = Boolean(nextUnlock?.castMember?.startsWith("the_"));

  return (
    <View style={styles.unlockCard}>
      <View style={styles.unlockHeader}>
        <Text style={styles.sectionTitle}>The constellation</Text>
        <Text style={styles.sectionCopy}>
          Each voice is a node. Your choices shape which ones draw close.
        </Text>
      </View>

      {/* Constellation star map */}
      {shouldShowSystemDepth ? (
        <Animated.View entering={FadeIn.duration(600)} style={styles.constellationWrap}>
          <ConstellationMap
            stars={constellation}
            divergenceScore={divergenceScore ?? 0}
            size={280}
            nextUnlockLabel={nextUnlock?.label}
          />
        </Animated.View>
      ) : null}

      {/* Divergence gauge */}
      {shouldShowSystemDepth ? (
        <Animated.View entering={FadeIn.delay(200).duration(400)} style={styles.gaugeWrap}>
          <DivergenceGauge score={divergenceScore ?? 0} label="timeline" />
        </Animated.View>
      ) : null}

      {/* Next unlock */}
      {nextUnlock ? (
        <View style={styles.nextUnlockWrap}>
          <Animated.View
            entering={FadeInUp.delay(200).duration(300)}
            style={[
              styles.nextUnlockCard,
              isDarkVoice && styles.nextUnlockCardDark,
            ]}
          >
            <View style={styles.nextUnlockHeader}>
              <View
                style={[
                  styles.nextUnlockBadge,
                  isDarkVoice && styles.nextUnlockBadgeDark,
                ]}
              >
                <Ionicons
                  name={isDarkVoice ? "moon" : "sparkles"}
                  size={15}
                  color={isDarkVoice ? "#CBB6F2" : "#101320"}
                />
              </View>
              <View style={styles.nextUnlockCopy}>
                {isDarkVoice ? (
                  <Text style={styles.darkVoiceTag}>An Unchosen Self</Text>
                ) : null}
                <Text style={styles.nextUnlockTitle}>
                  {isDarkVoice
                    ? `Approaching: ${nextUnlock.label}`
                    : `Nearing: ${nextUnlock.label}`}
                </Text>
                <Text style={styles.nextUnlockText}>{nextUnlock.requirement}</Text>
              </View>
            </View>
            <Text
              style={[
                styles.nextUnlockMood,
                isDarkVoice && styles.nextUnlockMoodDark,
              ]}
            >
              {nextUnlock.emotionalRegister}
            </Text>
          </Animated.View>
          {isDarkVoice ? (
            <Animated.Text
              entering={FadeIn.delay(300).duration(300)}
              style={styles.darkVoiceTease}
            >
              A version of you on a road you didn&apos;t take. It hasn&apos;t arrived —
              but it&apos;s drawing closer.
            </Animated.Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

interface StorySectionProps {
  title: string;
  description: string;
  items: Array<{
    id: string;
    castMember: CastMember;
    title: string;
    body: string;
  }>;
}

export function StorySection({ title, description, items }: StorySectionProps) {
  if (items.length === 0) return null;

  return (
    <View style={styles.storyCard}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionCopy}>{description}</Text>
      <View style={styles.storyList}>
        {items.map((item) => (
          <View key={item.id} style={styles.storyItem}>
            <View style={styles.storyItemRow}>
              <AvatarReveal castMember={item.castMember} size={48} />
              <View style={styles.storyItemCopy}>
                <Text style={styles.storyEyebrow}>{formatCastMember(item.castMember)}</Text>
                <Text style={styles.storyTitle}>{item.title}</Text>
              </View>
            </View>
            <Text style={styles.storyBody}>{item.body}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

interface RitualRefinementPromptProps {
  title?: string;
  body?: string;
  buttonLabel?: string;
  onOpenSettings: () => void;
}

export function RitualRefinementPrompt({
  title = "Your first transmission is in motion.",
  body = "Refine voice tone, timeline depth, and rare-voice consent in settings.",
  buttonLabel = "Refine ritual",
  onOpenSettings,
}: RitualRefinementPromptProps) {
  return (
    <View style={styles.refinementCard}>
      <View style={styles.refinementHeader}>
        <View style={styles.refinementBadge}>
          <Ionicons name="sparkles-outline" size={15} color="#F7D38B" />
        </View>
        <View style={styles.refinementCopy}>
          <Text style={styles.refinementTitle}>{title}</Text>
          <Text style={styles.refinementBody}>{body}</Text>
        </View>
      </View>
      <Pressable
        onPress={onOpenSettings}
        style={({ pressed }) => [styles.refinementButton, pressed && styles.pressed]}
      >
        <Ionicons name="settings-outline" size={16} color="#101320" />
        <Text style={styles.refinementButtonText}>{buttonLabel}</Text>
      </Pressable>
    </View>
  );
}

function formatDateKey(dateKey: string) {
  const [year, month, day] = dateKey.split("-");
  if (!year || !month || !day) return dateKey;
  const date = new Date(`${year}-${month}-${day}T12:00:00`);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

function getMemoryExcerpt(text: string) {
  if (text.length <= 220) return text;
  return `${text.slice(0, 217).trimEnd()}...`;
}

interface MilestoneOverlayProps {
  visible: boolean;
  currentStreak: number;
  onDismiss: () => void;
  onShare: () => void;
}

export function MilestoneOverlay({
  visible,
  currentStreak,
  onDismiss,
  onShare,
}: MilestoneOverlayProps) {
  if (!visible) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(400)}
      exiting={FadeOut.duration(600)}
      style={styles.milestoneOverlay}
    >
      <Pressable style={styles.milestoneBackdrop} onPress={onDismiss} />
      <Animated.View
        entering={FadeIn.duration(400)}
        style={styles.milestoneCard}
      >
        <Text style={styles.milestoneTitle}>{currentStreak} days on the line</Text>
        <Text style={styles.milestoneCopy}>
          {currentStreak} letters, {currentStreak} days of showing up. The line
          remembers all of it.
        </Text>
        <View style={styles.milestoneActions}>
          <Pressable
            onPress={onShare}
            style={({ pressed }) => [styles.milestoneShareButton, pressed && styles.pressed]}
          >
            <Ionicons name="share-outline" size={16} color="#101320" />
            <Text style={styles.milestoneShareText}>Share the day</Text>
          </Pressable>
          <Pressable
            onPress={onDismiss}
            style={({ pressed }) => [styles.milestoneDismiss, pressed && styles.pressed]}
          >
            <Text style={styles.milestoneDismissText}>Continue</Text>
          </Pressable>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

interface VoiceUnlockOverlayProps {
  voice: { label: string; emotionalRegister: string; castMember: string } | null;
  onDismiss: () => void;
  onShare: (voiceLabel: string) => void;
}

export function VoiceUnlockOverlay({ voice, onDismiss, onShare }: VoiceUnlockOverlayProps) {
  if (!voice) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(400)}
      exiting={FadeOut.duration(600)}
      style={styles.milestoneOverlay}
    >
      <Pressable style={styles.milestoneBackdrop} onPress={onDismiss} />
      <Animated.View
        entering={FadeIn.duration(500)}
        style={styles.milestoneCard}
      >
        <Animated.View entering={FadeInUp.delay(200).duration(300)}>
          <AvatarReveal castMember={voice.castMember as CastMember} size={140} />
        </Animated.View>
        <Animated.Text entering={FadeInUp.delay(300).duration(300)} style={styles.milestoneTitle}>
          {voice.label} has arrived
        </Animated.Text>
        <Animated.Text entering={FadeInUp.delay(400).duration(300)} style={styles.milestoneCopy}>
          A new voice is available on the line. {voice.emotionalRegister}.
        </Animated.Text>
        <View style={styles.milestoneActions}>
          <Pressable
            onPress={() => onShare(voice.label)}
            style={({ pressed }) => [styles.milestoneShareButton, pressed && styles.pressed]}
          >
            <Ionicons name="share-outline" size={16} color="#101320" />
            <Text style={styles.milestoneShareText}>Share unlock</Text>
          </Pressable>
          <Pressable
            onPress={onDismiss}
            style={({ pressed }) => [styles.milestoneDismiss, pressed && styles.pressed]}
          >
            <Text style={styles.milestoneDismissText}>Continue</Text>
          </Pressable>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

interface FlareOverlayProps {
  visible: boolean;
  flareColor: string;
}

export function FlareOverlay({ visible, flareColor }: FlareOverlayProps) {
  if (!visible) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(400)}
      exiting={FadeOut.duration(1000)}
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: flareColor, opacity: 0.15, zIndex: 999 },
      ]}
      pointerEvents="none"
    >
      <View style={[styles.flareGlow, { borderColor: flareColor }]} />
    </Animated.View>
  );
}

interface NudgeRowProps {
  label: string;
  options: Array<string>;
  selected: string;
  onSelect: (value: string) => void;
}

function NudgeRow({ label, options, selected, onSelect }: NudgeRowProps) {
  return (
    <View style={styles.nudgeWrap}>
      <Text style={styles.nudgeLabel}>{label}</Text>
      <View style={styles.nudgeGrid}>
        {options.map((option) => (
          <Pressable
            key={option}
            onPress={() => {
              onSelect(option);
              if (Platform.OS !== "web") void Haptics.selectionAsync();
            }}
            style={[
              styles.nudgeChip,
              selected === option && styles.nudgeChipActive,
            ]}
          >
            <Text
              style={[
                styles.nudgeText,
                selected === option && styles.nudgeTextActive,
              ]}
            >
              {option}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function SignalItem({
  eyebrow,
  title,
  body,
}: {
  eyebrow: string;
  title: string;
  body: string;
}) {
  return (
    <View style={styles.systemSignalItem}>
      <Text style={styles.systemSignalEyebrow}>{eyebrow}</Text>
      <Text style={styles.systemSignalHeading}>{title}</Text>
      <Text style={styles.systemSignalBody}>{body}</Text>
    </View>
  );
}

interface VoiceOrbProps {
  star: ConstellationStar;
}

function VoiceOrb({ star }: VoiceOrbProps) {
  const isUnlocked = star.state === "lit" || star.state === "dim";

  return (
    <View style={styles.voiceOrbWrap}>
      {isUnlocked ? (
        <AvatarReveal castMember={star.castMember} size={48} />
      ) : (
        <View
          style={[
            styles.voiceOrb,
            star.state === "quiet" && styles.voiceOrbQuiet,
          ]}
        >
          <Ionicons
            name={star.state === "quiet" ? "moon" : "lock-closed"}
            size={16}
            color="#F7D38B"
          />
        </View>
      )}
      <Text numberOfLines={2} style={styles.voiceLabel}>
        {star.label}
      </Text>
      <Text numberOfLines={2} style={styles.voiceHint}>
        {star.unlockHint}
      </Text>
    </View>
  );
}
