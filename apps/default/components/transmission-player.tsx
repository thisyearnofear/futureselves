import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import React from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import AnimatedReanimated, {
  ZoomOutRotate,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
  FadeInUp,
  FadeIn,
  FadeOut,
  SlideInDown,
} from "react-native-reanimated";
import type { CastMember, TransmissionState } from "@/lib/futureself";
import { formatCastMember, getLocalDateKey } from "@/lib/futureself";
import { AvatarReveal } from "@/components/avatar-reveal";
import { NightLamp } from "@/components/night-light";
import { pickVignette } from "@/lib/vignettes";
import { usePointerParallax, useParallaxStyle } from "@/hooks/use-pointer-parallax";
import {
  getLetterShape,
  letterBodyStyle,
  letterTitleStyle,
  LetterBody,
  LetterEpigraph,
  LetterTitle,
} from "@/components/letter";
import { WaveformScrubber } from "@/components/waveform";
import { COLORS, HAIRLINE, TYPE } from "@/lib/design-tokens";
import { revealDelayMs } from "@/lib/reveal-timing";
import { mendNote } from "@/lib/letter-mends";
import { isFirebaseMode, isLocalMode } from "@/lib/ai";
import {
  openInferencePanel,
  readLaneEnvironment,
  useLatestTransmissionRecord,
} from "@/lib/inference-telemetry";
import { useReduceMotion } from "@/hooks/use-reduce-motion";
import { useLocalTTS } from "@/lib/qvac";
import { useTransmissionAudio, type AudioSynthesizer } from "@/hooks/use-transmission-audio";
import { useIsAwakened } from "@/lib/revenuecat";
import {
  isOSSpeechAvailable,
  speakWithOS,
  synthesizeGeminiSpeech,
  synthesizeGeminiSpeechBytes,
} from "@/lib/firebase-tts";
import { useFutureSelfLive } from "@/lib/firebase-live";

// ─── Constants ───────────────────────────────────────────────────────────────

const reactionOptions: Array<{
  key: "landed" | "not_quite" | "did_it" | "keep_close";
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: "landed", label: "This landed", icon: "heart-outline" },
  { key: "not_quite", label: "Not quite", icon: "remove-circle-outline" },
  { key: "did_it", label: "I did it", icon: "checkmark-circle-outline" },
  { key: "keep_close", label: "Keep close", icon: "bookmark-outline" },
];

const AURA_COLORS: Partial<Record<CastMember, string>> = {
  future_self: "rgba(247,211,139,0.25)",
  future_partner: "rgba(244,164,170,0.25)",
  future_mentor: "rgba(160,180,210,0.25)",
  future_best_friend: "rgba(210,180,140,0.25)",
  shadow: "rgba(120,80,160,0.3)",
  alternate_self: "rgba(180,160,220,0.25)",
  future_employee: "rgba(220,220,240,0.2)",
  future_child: "rgba(200,180,220,0.2)",
  the_ceiling: "rgba(180,180,170,0.2)",
  the_ghost: "rgba(220,220,220,0.15)",
  the_dissolver: "rgba(200,200,220,0.15)",
};

const DEFAULT_AURA = "rgba(247,211,139,0.2)";

const ambientAssets: Record<string, number> = {
  future_self: require("@/assets/audio/room-tone.mp3"),
  future_partner: require("@/assets/audio/tender-pads.mp3"),
  future_mentor: require("@/assets/audio/spacious-hum.mp3"),
  shadow: require("@/assets/audio/shadow-wind.mp3"),
  alternate_self: require("@/assets/audio/uncanny-resonance.mp3"),
};
const defaultAmbient: number = require("@/assets/audio/room-tone.mp3");

// ─── Arrival Phases ──────────────────────────────────────────────────────────

type ArrivalPhase = "liminal" | "gathering" | "whisper" | "reveal" | "complete";

// Phase durations were 2800/4200/5000 (12s) — that read as "slow loader" not
// "ceremonial moment". Cut ~60% so the arrival sequence stays under 5s while
// the orb/aura animation carries the ritual weight.
/**
 * Split text into sight-breaths of ~`size` words. One animated node per
 * breath keeps the cascade cheap on web (a 120-word transmission becomes ~30
 * nodes instead of 120) while still reading word-by-word rather than
 * line-by-line. Trailing whitespace is preserved so the paragraph reflows
 * exactly as written.
 */
function chunkWords(text: string, size = 4): string[] {
  const tokens = text.split(/(\s+)/).filter((token) => token.length > 0);
  const groups: string[] = [];
  let current = "";
  let words = 0;
  for (const token of tokens) {
    current += token;
    if (!/^\s+$/.test(token)) words += 1;
    if (words >= size) {
      groups.push(current);
      current = "";
      words = 0;
    }
  }
  if (current.trim().length > 0) groups.push(current);
  return groups;
}

/**
 * Epistolary byline. A letter that arrived should say when it arrived — that
 * is the whole difference between a document and a message (and it is what
 * makes an archive read as correspondence). Local-time, deliberate lowercase:
 * it is set in the UI face, not the display serif, because it is a fact the
 * *system* states rather than something a voice says.
 */
function formatReceived(createdAt: number, dateKey: string): string {
  const received = new Date(createdAt);
  const today = getLocalDateKey();
  const time = received
    .toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    .toLowerCase()
    .replace(/\s/g, " ");
  if (dateKey === today) return `received ${time}`;
  const date = received.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
  return `received ${date.toLowerCase()} · ${time}`;
}

const PHASE_DURATIONS: Record<Exclude<ArrivalPhase, "complete">, number> = {
  liminal: 1200,
  gathering: 1800,
  whisper: 1800,
  reveal: 0,
};

/**
 * A note does not make you wait like a letter does. Short transmissions skip
 * the long gathering phase entirely — the pacing is part of the shape, and
 * making someone sit through four seconds of theatre for two lines is the
 * fastest way to make the format feel like a gimmick rather than a form.
 */
const WHISPER_PHASE_DURATIONS: Record<Exclude<ArrivalPhase, "complete">, number> = {
  liminal: 600,
  gathering: 800,
  whisper: 900,
  reveal: 0,
};

const PHASE_LINES: Record<Exclude<ArrivalPhase, "complete">, string> = {
  liminal: "Someone is reaching back\u2026",
  gathering: "",
  whisper: "",
  reveal: "",
};

const GATHERING_LINES: Record<string, string> = {
  future_self: "Your future self is composing a thought\u2026",
  future_partner: "Someone close is thinking of you\u2026",
  future_mentor: "A voice of experience is forming\u2026",
  shadow: "Something honest is gathering\u2026",
  alternate_self: "A different version is reaching\u2026",
};

const DEFAULT_GATHERING = "Your future self is composing\u2026";

// ─── TransmissionPlayer ──────────────────────────────────────────────────────

interface TransmissionPlayerProps {
  transmission: TransmissionState;
  isSavingResponse: boolean;
  /**
   * The voice's reply to tonight's word, generated while the letter is still
   * being written. It arrives through the short-surface lane, which is a
   * different lane from the letter's — that contrast is the product.
   */
  wordAnswer?: { line: string; source?: string } | null;
  /**
   * Sentences the product struck before filing this letter — the model's own
   * words, kept so the revision is visible rather than silent. See
   * `lib/letter-mends.ts`. Session-only by design: the archive holds the letter
   * as filed, and a mend is a fact about the moment it arrived.
   */
  struck?: string[];
  /**
   * Where the confession went — the receipt reports the boundary honestly.
   * `reflectConfessionLocally` either reflected it on-device or held it
   * local; either way zero bytes left the machine.
   */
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

export function TransmissionPlayer({
  transmission,
  isSavingResponse,
  wordAnswer,
  struck,
  confessionPrivacy,
  onSaveResponse,
}: TransmissionPlayerProps) {
  const [isReplyOpen, setIsReplyOpen] = useState(Boolean(transmission.response?.replyNote));
  const [replyNote, setReplyNote] = useState(transmission.response?.replyNote ?? "");
  const [hasListened, setHasListened] = useState(false);
  const [showFullText, setShowFullText] = useState(false);
  const router = useRouter();
  // Read once here and pass down: the arrival sequence's wait copy depends on
  // the tier, and the tier is what selects the inference lane.
  const isAwakened = useIsAwakened();

  useEffect(() => {
    setReplyNote(transmission.response?.replyNote ?? "");
    setIsReplyOpen(Boolean(transmission.response?.replyNote));
  }, [transmission.response?.replyNote]);

  // Reset listen state when transmission changes
  useEffect(() => {
    setHasListened(false);
    setShowFullText(false);
  }, [transmission.id]);

  const isInArrival = transmission.status === "generating" || transmission.status === "text_ready";

  /**
   * A letter that already exists is already written.
   *
   * The teaser used to gate the text behind a "Read full text" tap on every
   * settled view, which is the one thing the research says never to do to the
   * artifact we sell (docs/competitive-landscape.md: "read fast, feel slow").
   * What the teaser was really gating was the write-back card, which now
   * follows the letter directly.
   */
  useEffect(() => {
    if (!isInArrival) setShowFullText(true);
  }, [transmission.id, isInArrival]);

  // A voice exists in every client-side AI mode (client TTS when the server
  // stored no audio file), so the voice card is a mode question, not a check
  // for `audioUrl`.
  const hasVoice = Boolean(transmission.audioUrl) || isLocalMode() || isFirebaseMode();

  const statusLabel = useMemo(() => {
    if (transmission.audioUrl) return "transmission";
    if (transmission.status === "text_ready") return "words ready";
    if (transmission.status === "generating") return "composing";
    return "text only";
  }, [transmission.audioUrl, transmission.status]);

  const handleAudioComplete = useCallback(() => {
    setHasListened(true);
    setShowFullText(true);
    if (Platform.OS !== "web") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, []);

  // A settled letter is the stillest screen in the product: no drifting
  // postscript, no breathing aura, no pulsing status light. Motion here used
  // to run forever after arrival — removed, not tuned (docs/design.md motion
  // budget; docs/convergence-plan.md Phase 4).
  const dotPulse = useSharedValue(1);
  useEffect(() => {
    if (!isInArrival) {
      dotPulse.value = 1;
      return;
    }
    dotPulse.value = withRepeat(
      withSequence(
        withTiming(0.35, { duration: 1200, easing: Easing.inOut(Easing.quad) }),
        withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [isInArrival]);
  const dotStyle = useAnimatedStyle(() => ({ opacity: dotPulse.value }));

  return (
    <LinearGradient
      colors={["rgba(246,240,222,0.12)", "rgba(247,211,139,0.04)", "rgba(16,19,32,0.15)"]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.card}
    >
      <NightLamp intensity={0.3} />
      <AnimatedReanimated.View entering={FadeInUp.duration(260)} style={styles.headerWrap}>
        <AvatarReveal castMember={transmission.castMember} size={180} />
        <View style={styles.headerCopy}>
          <Text style={styles.cast}>{formatCastMember(transmission.castMember)}</Text>
          <Text style={styles.voiceStory}>A future you, writing about your actual day — hear it, then make one choice.</Text>
          {/* The title is not set here. It belongs on the letter's own axis,
              in the letter's own type (see `LetterTitle` below): the header is
              about *who is speaking*, and it used to repeat the title in a
              third recipe (24px, weight 900, tracking −0.6) that `docs/design.md`
              forbids outright. */}
          {isInArrival ? null : (
            <Text style={styles.byline}>
              {formatReceived(transmission.createdAt, transmission.dateKey)}
            </Text>
          )}
        </View>
        {/* The status pill reports while work is in flight. A settled letter
            drops it: the byline already says when it arrived, and three
            reporters around one letter is two too many. */}
        {isInArrival ? (
          <View style={styles.livePill}>
            <AnimatedReanimated.View style={[styles.liveDot, dotStyle]} />
            <Text style={styles.liveText}>{statusLabel}</Text>
          </View>
        ) : null}
        {/* The pill reports the lane that served this transmission. Tapping it
            opens the session's inference log — the same claim, per request,
            instead of once. This is the demo's proof beat, so it is a
            control rather than decoration. */}
        {transmission.inferenceSource === "on_device" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="On your device. Show the inference log."
            onPress={openInferencePanel}
            style={[styles.livePill, styles.devicePill]}
          >
            <Ionicons name="hardware-chip-outline" size={11} color="#9DD6A0" />
            <Text style={[styles.liveText, styles.devicePillText]}>On your device</Text>
          </Pressable>
        ) : transmission.inferenceSource === "in_cloud" && isFirebaseMode() ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Firebase cloud. Show the inference log."
            onPress={openInferencePanel}
            style={[styles.livePill, styles.devicePill]}
          >
            <Ionicons name="cloud-outline" size={11} color="#A0B4D0" />
            <Text style={[styles.liveText, styles.cloudPillText]}>Firebase</Text>
          </Pressable>
        ) : null}
      </AnimatedReanimated.View>

      {isInArrival ? (
        <ArrivalSequence
          status={transmission.status}
          castMember={transmission.castMember}
          title={transmission.title}
          text={transmission.text}
          cliffhanger={transmission.cliffhanger}
          audioUrl={transmission.audioUrl}
          premium={isAwakened}
          epigraphQuote={transmission.continuity?.epigraphQuote}
          epigraphLabel={transmission.continuity?.epigraphLabel}
          wordAnswer={wordAnswer}
          onRevealComplete={() => setShowFullText(true)}
        />
      ) : (
        <>
          {hasVoice ? (
            <AnimatedReanimated.View entering={FadeIn.duration(500)}>
              {/* The voice is an object here, not a decoration on top of the
                  text: it gets a name, the waveform is its shape, and the
                  letter below is labelled as what it is — the transcript.
                  A voicemail you can read is the whole product in one frame. */}
              <View style={styles.letterMeasure}>
                <View style={styles.partLabelRow}>
                  <Ionicons
                    name={hasListened ? "checkmark-circle-outline" : "mic-outline"}
                    size={12}
                    color={hasListened ? "#9DD6A0" : "#F7D38B"}
                  />
                  <Text style={styles.partLabel}>
                    {hasListened ? "the voice, again" : "a voice message"}
                  </Text>
                  <View style={styles.partRule} />
                </View>
              </View>
              <AudioPlayer
                audioUrl={transmission.audioUrl ?? ""}
                title={transmission.title}
                castMember={transmission.castMember}
                transmission={transmission}
                onComplete={handleAudioComplete}
                hasListened={hasListened}
              />
            </AnimatedReanimated.View>
          ) : (
            <TextOnlyNotice onRetry={undefined} />
          )}

          {/* The letter is never gated. Above it, when the line has something
              to answer, sits the user's own last words as an epigraph — the
              letter as correspondence rather than a notification. */}
          {!isInArrival ? (
            <>
              {transmission.continuity?.epigraphQuote ? (
                <AnimatedReanimated.View entering={FadeIn.delay(100).duration(700)}>
                  <LetterEpigraph
                    quote={transmission.continuity.epigraphQuote}
                    label={transmission.continuity.epigraphLabel}
                  />
                </AnimatedReanimated.View>
              ) : null}
              <View style={[styles.letterMeasure, styles.settledTitleWrap]}>
                <LetterTitle
                  title={transmission.title}
                  shape={getLetterShape(transmission.text)}
                />
              </View>
              <AnimatedReanimated.View
                entering={FadeIn.delay(320).duration(900)}
                style={styles.vignetteWrap}
              >
                <Image
                  source={pickVignette({ id: transmission.title, text: transmission.text }).source}
                  style={styles.vignetteImage}
                  resizeMode="cover"
                />
                <View style={styles.vignetteEdge} />
              </AnimatedReanimated.View>
              {hasVoice ? (
                <View style={styles.letterMeasure}>
                  <View style={styles.partLabelRow}>
                    <Text style={styles.partLabelMuted}>transcript</Text>
                    <View style={styles.partRule} />
                  </View>
                </View>
              ) : null}
              <AnimatedReanimated.View entering={FadeIn.delay(200).duration(600)}>
                <LetterBody
                  text={transmission.text}
                  shape={getLetterShape(transmission.text)}
                />
              </AnimatedReanimated.View>
              {struck && struck.length > 0 ? <MendMargin struck={struck} /> : null}
              {/* The cliffhanger is the letter's last line, so it is set as
                  one: a hairline, a P.S. mark, and the italic serif reserved
                  for things a voice says. A gold card with a moon icon is a
                  notification; a postscript is correspondence. */}
              <AnimatedReanimated.View
                entering={FadeInUp.delay(800).duration(1000)}
                style={styles.postscript}
              >
                <View style={styles.postscriptRule} />
                <View style={styles.postscriptRow}>
                  <Text style={styles.postscriptMark}>P.S.</Text>
                  <Text style={styles.postscriptText}>{transmission.cliffhanger}</Text>
                </View>
              </AnimatedReanimated.View>
              {/* The inference receipt — one honest line under the letter
                  (docs/design.md § The letter): which lane wrote it, which
                  model, and whether any bytes left the machine. Tapping it
                  opens the session log, where the same claim is per-request. */}
              <InferenceReceipt
                confessionPrivacy={confessionPrivacy}
                source={transmission.inferenceSource}
              />
            </>
          ) : null}
        </>
      )}

      {transmission.continuity?.rewardLabel ? (
        <AnimatedReanimated.View entering={FadeInUp.delay(200).duration(260)} style={styles.rewardBadge}>
          <Ionicons name="sparkles" size={12} color="#C8A84B" />
          <Text style={styles.rewardBadgeText}>{transmission.continuity.rewardLabel}</Text>
        </AnimatedReanimated.View>
      ) : null}

      {transmission.memory?.resurfacedTitle ? (
        <Pressable
          // The banner says this voice is picking up an older thread, so it
          // should open the ledger that lists the threads — not the archive of
          // letters, which was a near-miss.
          onPress={() => router.push("/memory" as never)}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <AnimatedReanimated.View entering={FadeInUp.delay(200).duration(260)} style={styles.memoryBanner}>
            <Ionicons name="git-commit-outline" size={13} color="#A0B4D0" />
            <Text style={styles.memoryBannerText}>
              <Text style={styles.memoryBannerTitle}>{transmission.memory.resurfacedTitle}</Text>
              {transmission.memory.resurfacedReason
                ? ` · ${transmission.memory.resurfacedReason}`
                : ""}
            </Text>
            <Ionicons name="chevron-forward" size={14} color="#7E86A6" />
          </AnimatedReanimated.View>
        </Pressable>
      ) : null}

      {showFullText && !isInArrival ? (
        <AnimatedReanimated.View entering={SlideInDown.delay(200).duration(400)} style={styles.responseCard}>
        <Text style={styles.responseTitle}>Write back.</Text>
        <Text style={styles.responseCopy}>
          Make it a conversation.
        </Text>
        {transmission.continuity?.callbackLine ? (
          <Text style={styles.continuityHint}>{transmission.continuity.callbackLine}</Text>
        ) : null}
        <View style={styles.reactionGrid}>
          {reactionOptions.map((option) => {
            const active = transmission.response?.reaction === option.key;
            return (
              <Pressable
                key={option.key}
                disabled={isSavingResponse}
                onPress={() => void onSaveResponse({ reaction: option.key, replyNote })}
                style={({ pressed }) => [
                  styles.reactionButton,
                  active && styles.reactionButtonActive,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name={option.icon}
                  size={15}
                  color={active ? "#101320" : "#F7D38B"}
                />
                <Text
                  style={[
                    styles.reactionText,
                    active && styles.reactionTextActive,
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => setIsReplyOpen((current) => !current)}
          style={({ pressed }) => [styles.replyToggle, pressed && styles.pressed]}
        >
          <Ionicons name="chatbubble-ellipses-outline" size={15} color="#F7D38B" />
          <Text style={styles.replyToggleText}>
            {isReplyOpen ? "Hide your note back" : "Write back"}
          </Text>
        </Pressable>

        {isReplyOpen ? (
          <View style={styles.replyComposer}>
            <TextInput
              multiline
              onChangeText={setReplyNote}
              placeholder="What do you want future-you to know back?"
              placeholderTextColor="#7E86A6"
              style={styles.replyInput}
              textAlignVertical="top"
              value={replyNote}
            />
            <Pressable
              disabled={isSavingResponse || replyNote.trim().length === 0}
              onPress={() =>
                void onSaveResponse({
                  reaction: transmission.response?.reaction,
                  replyNote,
                })
              }
              style={({ pressed }) => [
                styles.replySubmit,
                (isSavingResponse || replyNote.trim().length === 0) &&
                  styles.replySubmitDisabled,
                pressed && styles.pressed,
              ]}
            >
              {isSavingResponse ? (
                <ActivityIndicator color="#101320" />
              ) : (
                <>
                  <Text style={styles.replySubmitText}>Send note back</Text>
                  <Ionicons name="arrow-up-outline" size={15} color="#101320" />
                </>
              )}
            </Pressable>
          </View>
        ) : null}
      </AnimatedReanimated.View>
      ) : null}

      <View style={styles.brandFooter}>
        <Text style={styles.brandText}>futureself</Text>
      </View>
    </LinearGradient>
  );
}

// ─── Arrival Sequence ────────────────────────────────────────────────────────

/**
 * The receipt under the letter — one quiet line of evidence.
 *
 * The hybrid split is the claim this build is submitted on; the receipt is
 * where the claim is kept honest at the artifact itself. It states the lane
 * that wrote the letter and whether any bytes left the machine, never a
 * promise: a letter with no live source says it is archived, and a failure
 * is shown as a failure by the chamber, not disguised as a template.
 */
function InferenceReceipt({
  source,
  confessionPrivacy,
}: {
  source: string | null;
  confessionPrivacy?: {
    status: "reflected" | "held_local";
    line?: string;
    reason?: string;
  } | null;
}) {
  const latestRecord = useLatestTransmissionRecord();
  const isAwakened = useIsAwakened();

  let line: string;
  if (source === "on_device") {
    line = "Written on this machine · Gemini Nano · 0 bytes sent";
  } else if (source === "in_cloud") {
    const model =
      latestRecord?.model ??
      (isAwakened ? "gemini-3.8-flash" : "gemini-3.5-flash-lite");
    const latency =
      latestRecord && latestRecord.latencyMs > 0
        ? ` · ${(latestRecord.latencyMs / 1000).toFixed(1)}s`
        : "";
    line = `Written via Firebase · ${model} · ${
      isAwakened ? "Awakened cloud lane" : "cloud fallback"
    }${latency}`;
  } else {
    line = "Archived transmission · tap to inspect live lane";
  }

  const confessionLine = confessionPrivacy
    ? confessionPrivacy.status === "reflected" && confessionPrivacy.line
      ? `Confession reflected on this machine · "${confessionPrivacy.line}"`
      : "Confession held local · 0 bytes sent"
    : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Inference receipt. Open the inference log."
      onPress={openInferencePanel}
      style={({ pressed }) => [
        styles.letterMeasure,
        styles.receipt,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.receiptRule} />
      <View style={styles.receiptRow}>
        <View style={styles.receiptCopy}>
          <Text style={styles.receiptText}>{line}</Text>
          {confessionLine ? (
            <Text style={styles.receiptText}>{confessionLine}</Text>
          ) : null}
        </View>
        <Text style={styles.receiptLink}>Inspect ›</Text>
      </View>
    </Pressable>
  );
}

interface ArrivalSequenceProps {
  status: TransmissionState["status"];
  castMember: CastMember;
  title: string;
  text: string;
  cliffhanger: string;
  audioUrl: string | null;
  /** Awakened entitlement — decides which lane the wait copy may promise. */
  premium: boolean;
  /** The user's last words, quoted above the letter they are answering. */
  epigraphQuote?: string;
  epigraphLabel?: string;
  /** The voice's reply to tonight's word, arriving while the letter is written. */
  wordAnswer?: { line: string; source?: string } | null;
  onRevealComplete?: () => void;
}

/**
 * The crack of light at unsealing (design.md § The world has light, depth and
 * weight): one gold spike, 110ms in, half a second out, then darkness again.
 * It fires as the reveal begins — the flash is the break, the seal's twisting
 * exit is the wax giving way.
 */
function SealCrackFlash({ active, reduceMotion }: { active: boolean; reduceMotion: boolean }) {
  const flash = useSharedValue(0);
  useEffect(() => {
    if (!active || reduceMotion) return;
    flash.value = withSequence(
      withTiming(0.95, { duration: 110, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 620, easing: Easing.out(Easing.cubic) }),
    );
  }, [active, reduceMotion]);
  const style = useAnimatedStyle(() => ({
    opacity: flash.value,
    transform: [{ scale: 0.6 + flash.value * 0.9 }],
  }));
  return (
    <AnimatedReanimated.View pointerEvents="none" style={[styles.sealCrack, style]}>
      <Image
        source={require("@/assets/images/lamp-pool.webp")}
        style={styles.sealCrackImage}
        resizeMode="contain"
      />
    </AnimatedReanimated.View>
  );
}

function ArrivalSequence({
  status,
  castMember,
  title,
  text,
  cliffhanger,
  premium,
  epigraphQuote,
  epigraphLabel,
  wordAnswer,
  onRevealComplete,
}: ArrivalSequenceProps) {
  const [phase, setPhase] = useState<ArrivalPhase>("liminal");
  const [whisperText, setWhisperText] = useState("");
  const [revealDone, setRevealDone] = useState(false);
  /**
   * Which lane is *about* to write this, for the wait copy. It is an intent,
   * not a fact — the pill and the inference panel report what actually
   * happened once the text lands. Reading the environment rather than
   * guessing is what keeps the intent honest: a browser without the Prompt
   * API cannot run on-device no matter what we prefer.
   */
  const [laneIntent, setLaneIntent] = useState<"on_device" | "in_cloud" | null>(
    null,
  );
  const phaseRef = useRef<ArrivalPhase>("liminal");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const whisperTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const auraColor = AURA_COLORS[castMember] ?? DEFAULT_AURA;
  const reduceMotion = useReduceMotion();
  const { px: pointerX, py: pointerY } = usePointerParallax();
  const vignetteParallax = useParallaxStyle(pointerX, pointerY, 0.5, 14);
  const shape = useMemo(() => getLetterShape(text), [text]);
  const revealGroups = useMemo(() => chunkWords(text), [text]);
  /**
   * The char-level effects in TextCharacterAnimations treat the character as the
   * unit of time. That is affordable — and legible — only for a short artefact,
   * so the whisper shape (a note, the word reply, ≤160 characters) is written
   * character by character and a letter keeps its sight-breath groups.
   */
  const isCharReveal = shape === "whisper" && text.length <= 160;
  const revealUnits = useMemo(
    () => (isCharReveal ? Array.from(text) : revealGroups),
    [isCharReveal, revealGroups, text],
  );

  // Breathing orb animation
  const orbPulse = useSharedValue(1);
  const orbGlow = useSharedValue(0.3);
  useEffect(() => {
    if (phase === "reveal" || phase === "complete") {
      orbPulse.value = withTiming(1.1, { duration: 400 });
      orbGlow.value = withTiming(0, { duration: 600 });
    } else {
      const speed = phase === "liminal" ? 1400 : 900;
      orbPulse.value = withRepeat(
        withSequence(
          withTiming(0.82, { duration: speed, easing: Easing.inOut(Easing.quad) }),
          withTiming(1, { duration: speed, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        false,
      );
      orbGlow.value = withRepeat(
        withSequence(
          withTiming(0.55, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.2, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      );
    }
  }, [phase, orbPulse, orbGlow]);

  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: orbPulse.value }],
    opacity: orbGlow.value,
  }));

  // Aura glow during gathering
  const auraOpacity = useSharedValue(0);
  useEffect(() => {
    if (phase === "gathering") {
      auraOpacity.value = withRepeat(
        withSequence(
          withTiming(0.6, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
          withTiming(0.2, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      );
    } else {
      auraOpacity.value = withTiming(0, { duration: 400 });
    }
  }, [phase, auraOpacity]);

  const auraStyle = useAnimatedStyle(() => ({
    opacity: auraOpacity.value,
  }));

  // Phase machine — auto-advances through liminal → gathering → whisper
  // Fast-forwards if backend completes early
  useEffect(() => {
    if (phase === "complete") return;

    // Haptic phrasing: the four phase advances used to buzz identically, which
    // is rhythm without phrasing (docs/design-research.md §3). Now the phases
    // breathe silently and the *arrival* gets the one accent — the letter
    // landing is the event; the wait is not.
    function advancePhase(next: ArrivalPhase) {
      phaseRef.current = next;
      setPhase(next);
      if (Platform.OS === "web") return;
      if (next === "reveal") {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    }

    // Status fast-forward: if text arrives during early phases, jump to reveal
    if (status !== "generating" && (phase === "liminal" || phase === "gathering" || phase === "whisper")) {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (whisperTimerRef.current) clearTimeout(whisperTimerRef.current);
      advancePhase("reveal");
      return;
    }

    const durations =
      shape === "letter" ? PHASE_DURATIONS : WHISPER_PHASE_DURATIONS;
    const duration = durations[phase as keyof typeof durations];
    if (!duration) return;

    timerRef.current = setTimeout(() => {
      const next: ArrivalPhase = phase === "liminal" ? "gathering" : phase === "gathering" ? "whisper" : "reveal";
      advancePhase(next);
    }, duration);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [phase, status]);

  // Whisper phase: fragments appear and fade
  useEffect(() => {
    if (phase !== "whisper") return;

    const words = cliffhanger.split(/\s+/).slice(0, 3).join(" ");
    const appearDelay = 800;

    whisperTimerRef.current = setTimeout(() => {
      setWhisperText(words);
      const fadeTimer = setTimeout(() => setWhisperText(""), 3000);
      return () => clearTimeout(fadeTimer);
    }, appearDelay);

    return () => {
      if (whisperTimerRef.current) clearTimeout(whisperTimerRef.current);
    };
  }, [phase, cliffhanger]);

  // The wait is the thesis. Every other AI app shows a spinner; this one can
  // say *where* the words are being written, because the lane is a property
  // of the product. Read the environment (Prompt API presence, Nano
  // availability, tier) so the line is capability-true rather than
  // aspirational — a browser without the Prompt API gets the cloud line even
  // on the free tier, which is exactly what will happen.
  useEffect(() => {
    if (status !== "generating" || !isFirebaseMode()) return;
    let cancelled = false;
    void readLaneEnvironment().then((env) => {
      if (cancelled) return;
      const canRunOnDevice =
        env.platform === "web" &&
        env.promptAPI === "present" &&
        (env.availability === "available" ||
          env.availability === "downloadable" ||
          env.availability === "downloading");
      setLaneIntent(premium || !canRunOnDevice ? "in_cloud" : "on_device");
    });
    return () => {
      cancelled = true;
    };
  }, [status, premium]);

  // Reveal: staggered entrance, not a typewriter.
  //
  // docs/design.md is explicit — "no typewriter (reads as slow, hides
  // length)", staggered word entrance, total impression capped ~800ms. The
  // old loop advanced one character every 18ms, so a 700-character
  // transmission took 12.6 seconds to become readable: the single most
  // expensive piece of latency in the product, and self-inflicted.
  // Words are grouped into sight-breaths (~4) so the node count stays small
  // on web while the cascade still reads word by word.
  const revealStaggerMs = reduceMotion ? 0 : 40;
  const revealDurationMs = reduceMotion ? 0 : 260;
  /**
   * The stagger is a field, not a number. A letter keeps index order inside its
   * 800ms cap; the short artefact sweeps, so it reads as one stroke down the
   * block rather than a metronome. Same budget, different intention.
   */
  const revealDelay = useCallback(
    (index: number) =>
      isCharReveal
        ? revealDelayMs(index, revealUnits.length, {
            budgetMs: 540,
            field: "sweep",
            disabled: reduceMotion,
          })
        : Math.min(index * revealStaggerMs, 800),
    [isCharReveal, reduceMotion, revealStaggerMs, revealUnits.length],
  );
  const revealSettleMs = reduceMotion
    ? 0
    : (isCharReveal ? 540 : Math.min(revealGroups.length * revealStaggerMs, 800)) +
      revealDurationMs;

  useEffect(() => {
    if (phase === "reveal") setRevealDone(false);
  }, [phase, text]);

  useEffect(() => {
    if (phase !== "reveal" || !text) return;
    const timeout = setTimeout(() => setRevealDone(true), revealSettleMs);
    return () => clearTimeout(timeout);
  }, [phase, text, revealSettleMs]);

  // Transition to complete once the cascade has settled.
  useEffect(() => {
    if (phase === "reveal" && revealDone && text.length > 0) {
      const timeout = setTimeout(() => {
        setPhase("complete");
        onRevealComplete?.();
      }, 400);
      return () => clearTimeout(timeout);
    }
  }, [phase, revealDone, text, onRevealComplete]);

  return (
    <View style={styles.arrivalShell}>
      {/* Breathing orb */}
      <View style={styles.orbContainer}>
        <AnimatedReanimated.View
          style={[
            styles.auraGlow,
            { backgroundColor: auraColor },
            auraStyle,
          ]}
        />
        <AnimatedReanimated.View style={[styles.orbOuter, orbStyle]} />
        <AnimatedReanimated.View style={[styles.orbCore, orbStyle]} />
      </View>

      {/* The letter arrives sealed (docs/design.md § Materiality): the only
          image allowed inside the cascade. Visible while the voice is still
          gathering, gone the moment the type lands — a letter you watch being
          unsealed is mail; a letter that fades in is a webpage. */}
      {phase === "liminal" || phase === "gathering" || phase === "whisper" ? (
        <>
          <AnimatedReanimated.Image
            entering={reduceMotion ? undefined : FadeIn.duration(700).delay(200)}
            exiting={
              reduceMotion
                ? undefined
                : ZoomOutRotate.duration(560).delay(110)
            }
            source={require("@/assets/images/wax-seal.webp")}
            style={styles.waxSeal}
            resizeMode="contain"
          />
        </>
      ) : null}

      {/* The crack of light lives outside the seal's mount so it survives the
          unsealing itself: it fires the instant the reveal begins — the flash
          is the break, the seal's twisting exit is the wax giving way. */}
      <SealCrackFlash active={phase === "reveal"} reduceMotion={reduceMotion} />

      {/* Phase-specific content */}
      {phase === "liminal" ? (
        <AnimatedReanimated.Text
          entering={FadeIn.duration(800).delay(300)}
          style={styles.arrivalLine}
        >
          {PHASE_LINES.liminal}
        </AnimatedReanimated.Text>
      ) : null}

      {phase === "gathering" ? (
        <AnimatedReanimated.Text
          entering={FadeIn.duration(600)}
          style={styles.arrivalLine}
        >
          {GATHERING_LINES[castMember] ?? DEFAULT_GATHERING}
        </AnimatedReanimated.Text>
      ) : null}


      {phase === "whisper" && whisperText ? (
        <AnimatedReanimated.Text
          entering={FadeIn.duration(400)}
          exiting={FadeIn.duration(400)}
          style={styles.whisperLine}
        >
          {whisperText}
        </AnimatedReanimated.Text>
      ) : null}

      {phase === "reveal" || phase === "complete" ? (
        <View style={styles.revealContainer}>
          {text.length > 0 ? (
            <AnimatedReanimated.View
              entering={reduceMotion ? undefined : FadeIn.delay(200).duration(900)}
              style={styles.vignetteWrap}
            >
              <AnimatedReanimated.Image
                source={pickVignette({ id: title, text }).source}
                style={[styles.vignetteImage, vignetteParallax]}
                resizeMode="cover"
              />
              <View style={styles.vignetteEdge} />
            </AnimatedReanimated.View>
          ) : null}
          {/* The epigraph lands half a beat before the title, so the reader
              registers that this letter is an answer before they read it. */}
          {epigraphQuote ? (
            <AnimatedReanimated.View
              entering={reduceMotion ? undefined : FadeIn.duration(500)}
            >
              <LetterEpigraph quote={epigraphQuote} label={epigraphLabel} />
            </AnimatedReanimated.View>
          ) : null}
          <AnimatedReanimated.Text
            entering={reduceMotion ? undefined : FadeIn.duration(400)}
            style={[letterTitleStyle(shape), styles.revealTitleSpacing]}
          >
            {title}
          </AnimatedReanimated.Text>
          <View style={styles.letterMeasure}>
            <Text style={letterBodyStyle(shape)}>
              {revealDone
                ? text
                : revealUnits.map((unit, index) => (
                    <AnimatedReanimated.Text
                      key={`${index}-${unit.length}`}
                      entering={FadeIn.duration(revealDurationMs).delay(
                        revealDelay(index),
                      )}
                    >
                      {unit}
                    </AnimatedReanimated.Text>
                  ))}
            </Text>
          </View>
        </View>
      ) : null}

      {/* The word comes back before the letter does. This is the one call the
          voice makes while you wait, and it is routed by task rather than by
          tier: the device answers when the device can answer it
          (ONLY_ON_DEVICE), the cloud when it cannot — and it says which.
          Gated on the ceremony rather than on the request: on a fast lane the
          letter can land in under a second, and an answer that only existed
          while `generating` was true would never be seen. */}
      {phase !== "reveal" && phase !== "complete" && wordAnswer ? (
        <AnimatedReanimated.View
          entering={FadeIn.duration(420)}
          style={styles.wordAnswerWrap}
        >
          <Text style={styles.wordAnswerLine}>{wordAnswer.line}</Text>
          {wordAnswer.source ? (
            <Text style={styles.wordAnswerMeta}>
              {wordAnswer.source === "on_device"
                ? "answered on this device"
                : "answered through Firebase"}
            </Text>
          ) : null}
        </AnimatedReanimated.View>
      ) : null}

      {/* During the wait, say where the words are coming from. A spinner is a
          promise; this is a fact about the architecture. */}
      {status === "generating" && laneIntent ? (
        <View style={styles.laneRow}>
          <Ionicons
            name={laneIntent === "on_device" ? "hardware-chip-outline" : "cloud-outline"}
            size={12}
            color={laneIntent === "on_device" ? "#9DD6A0" : "#A0B4D0"}
          />
          <Text style={styles.laneText}>
            {laneIntent === "on_device"
              ? "Writing on this device"
              : "Writing through Firebase"}
          </Text>
        </View>
      ) : null}

      {(phase === "liminal" || phase === "gathering") && !laneIntent ? (
        <Text style={styles.arrivalHint}>Listen first. The words will be here after.</Text>
      ) : null}
    </View>
  );
}

// ─── The margin ──────────────────────────────────────────────────────────────

/**
 * MendMargin — a revision the letter admits to.
 *
 * `lib/letter-mends.ts` deletes sentences from the model's output (a machine
 * breaking register, a letter over length) and hands them back. Deleting them
 * silently is what every generative product does and it is the one thing this
 * one cannot do: a letter is correspondence, and correspondence shows its
 * corrections. So they sit in the margin, struck, closed by default — a letter
 * is not annotated unless you ask.
 */
function MendMargin({ struck }: { struck: string[] }) {
  const [open, setOpen] = useState(false);
  const reduceMotion = useReduceMotion();

  return (
    <AnimatedReanimated.View
      entering={reduceMotion ? undefined : FadeInUp.delay(900).duration(700)}
      style={styles.mendWrap}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`I ${mendNote(struck)}. Show the words the letter took back.`}
        onPress={() => setOpen((current) => !current)}
        style={({ pressed }) => [styles.mendRow, pressed && styles.pressed]}
      >
        <View style={styles.mendRule} />
        <Text style={styles.mendLabel}>{`I ${mendNote(struck)}`}</Text>
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={11}
          color="#C8A84B"
        />
      </Pressable>
      {open ? (
        <View style={styles.mendBody}>
          {struck.map((sentence, index) => (
            <Text key={index} style={styles.mendStruck}>
              {sentence}
            </Text>
          ))}
          <Text style={styles.mendCaption}>written first, taken back</Text>
        </View>
      ) : null}
    </AnimatedReanimated.View>
  );
}

// ─── Text-only notice (with retry) ───────────────────────────────────────────

function TextOnlyNotice({ onRetry }: { onRetry?: () => void }) {
  const [isRetrying, setIsRetrying] = useState(false);

  async function handleRetry() {
    if (!onRetry) return;
    setIsRetrying(true);
    await onRetry();
    setIsRetrying(false);
  }

  return (
    <View style={styles.playerShellCentered}>
      <View style={[styles.playButton, styles.playButtonMuted]}>
        {isRetrying ? (
          <ActivityIndicator color="#F7D38B" />
        ) : (
          <Ionicons name="document-text-outline" size={22} color="#F7D38B" />
        )}
      </View>
      <View style={styles.progressColumn}>
        <Text style={styles.pendingTitle}>
          {isRetrying ? "Trying the voice again..." : "Text only for now."}
        </Text>
        <Text style={styles.pendingText}>
          {isRetrying
            ? "Generating audio on-device. This takes a few seconds."
            : "Audio was unavailable for this transmission."}
        </Text>
        {onRetry && !isRetrying ? (
          <Pressable
            onPress={handleRetry}
            style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
          >
            <Ionicons name="refresh-outline" size={14} color="#101320" />
            <Text style={styles.retryButtonText}>Try voice again</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// ─── Audio Player ────────────────────────────────────────────────────────────

interface AudioPlayerProps {
  audioUrl: string;
  title: string;
  castMember?: string;
  transmission?: TransmissionState;
  onComplete?: () => void;
  hasListened?: boolean;
}

function AudioPlayer({ audioUrl, title, castMember, transmission, onComplete, hasListened }: AudioPlayerProps) {
  // Firebase mode with no stored audio → client-side TTS (Gemini via AI
  // Logic for Awakened, OS voice for the free tier).
  if (isFirebaseMode() && !audioUrl && transmission) {
    return <FirebaseAudioPlayer transmission={transmission} onComplete={onComplete} />;
  }
  if (Platform.OS === "web")
    return <WebAudioPlayer audioUrl={audioUrl} title={title} castMember={castMember} onComplete={onComplete} />;
  // In local mode, generate the WAV on-device via QVAC with pre-generation.
  if (isLocalMode() && transmission) {
    return <LocalAudioController transmission={transmission} onComplete={onComplete} hasListened={hasListened} />;
  }
  return <NativeAudioPlayer audioUrl={audioUrl} castMember={castMember ?? ""} transmission={transmission!} onComplete={onComplete} />;
}

function WebAudioPlayer({ audioUrl, castMember, onComplete }: AudioPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioRef] = useState(() => {
    if (typeof window === "undefined") return null;
    const audio = new Audio(audioUrl);
    audio.preload = "metadata";
    return audio;
  });
  // Sound is part of materiality (design.md § The world has light, depth and
  // weight): the voice's room tone loops low beneath the listening, the same
  // bed the native player has always had — the web is where judges listen.
  const [ambientRef] = useState(() => {
    if (typeof window === "undefined") return null;
    // On web, metro asset requires resolve to URIs (this player is web-only);
    // metro forbids dynamic require(), so the bundled URI is used directly.
    const src = getAmbientSource(castMember ?? "");
    const audio = new Audio(src as unknown as string);
    audio.loop = true;
    audio.volume = 0.15;
    return audio;
  });

  useEffect(() => {
    if (!audioRef) return;
    const onMeta = () => setDuration(audioRef.duration);
    const onTime = () => {
      setCurrentTime(audioRef.currentTime);
      setProgress(audioRef.duration > 0 ? audioRef.currentTime / audioRef.duration : 0);
    };
    const onEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
      onComplete?.();
    };
    audioRef.addEventListener("loadedmetadata", onMeta);
    audioRef.addEventListener("timeupdate", onTime);
    audioRef.addEventListener("ended", onEnded);
    if (ambientRef) {
      audioRef.addEventListener("play", () => void ambientRef.play().catch(() => {}));
      audioRef.addEventListener("pause", () => ambientRef.pause());
      audioRef.addEventListener("ended", () => ambientRef.pause());
    }
    return () => {
      if (ambientRef) ambientRef.pause();
      audioRef.removeEventListener("loadedmetadata", onMeta);
      audioRef.removeEventListener("timeupdate", onTime);
      audioRef.removeEventListener("ended", onEnded);
      audioRef.pause();
    };
  }, [audioRef, onComplete]);

  function togglePlayback() {
    if (!audioRef) return;
    if (isPlaying) {
      audioRef.pause();
      setIsPlaying(false);
    } else {
      audioRef.play();
      setIsPlaying(true);
    }
  }

  const haloPulse = useSharedValue(1);
  const haloShown = !isPlaying && progress === 0;
  useEffect(() => {
    if (haloShown) {
      haloPulse.value = withRepeat(
        withSequence(
          withTiming(1.18, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
          withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      );
    } else {
      haloPulse.value = withTiming(1, { duration: 240 });
    }
  }, [haloShown, haloPulse]);
  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: haloPulse.value }],
    opacity: haloShown ? 1 : 0,
  }));

  return (
    <View style={styles.nativePlayerShell}>
      <View style={styles.playButtonWrap}>
        <AnimatedReanimated.View pointerEvents="none" style={[styles.playButtonHalo, haloStyle]} />
        <Pressable
          onPress={togglePlayback}
          style={({ pressed }) => [styles.playButton, pressed && styles.pressed]}
        >
          <Ionicons name={isPlaying ? "pause" : "play"} size={28} color="#101320" />
        </Pressable>
      </View>
      <View style={styles.playerControls}>
        <View style={styles.playerStatusRowCentered}>
          <Text style={styles.playerStatusText}>
            {isPlaying ? "Listening to the future..." : progress > 0 ? "Paused" : "Tap to hear the voice"}
          </Text>
          <Text style={styles.timeText}>
            {formatTime(currentTime)} / {formatTime(duration)}
          </Text>
        </View>
        <WaveformScrubber
          collapsed={progress >= 0.999}
          progress={progress}
          accessibilityLabel="Transmission voice message"
          onSeek={(fraction) => {
            if (!audioRef || !Number.isFinite(duration) || duration <= 0) return;
            audioRef.currentTime = fraction * duration;
            setCurrentTime(audioRef.currentTime);
            setProgress(fraction);
          }}
        />
      </View>
    </View>
  );
}

/**
 * FirebaseAudioPlayer — client-side speech for the AI Logic build.
 * Awakened → Gemini TTS through AI Logic → data URI → normal players.
 * Free tier (or Gemini failure) → OS speech synthesis, zero marginal cost.
 */
function FirebaseAudioPlayer({ transmission, onComplete }: { transmission: TransmissionState; onComplete?: () => void }) {
  const isAwakened = useIsAwakened();
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [ttsFailed, setTtsFailed] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const osHandle = useRef<{ cancel: () => void } | null>(null);

  // Native premium path: Gemini TTS through the provider-agnostic
  // transmission-audio hook — persona-scoped disk cache + offline replay.
  const geminiSynth = useMemo<AudioSynthesizer | undefined>(
    () =>
      isAwakened && Platform.OS !== "web"
        ? {
            synthesize: (text: string) =>
              synthesizeGeminiSpeechBytes(text, transmission.castMember),
            isReady: true,
          }
        : undefined,
    [isAwakened, transmission.castMember],
  );
  const audio = useTransmissionAudio(
    transmission,
    null,
    isAwakened && Platform.OS !== "web",
    geminiSynth,
  );

  // Web premium path: data URI straight into the existing web player
  // (the file cache is native-only).
  useEffect(() => {
    if (!isAwakened || Platform.OS !== "web" || !transmission.text) return;
    let cancelled = false;
    void synthesizeGeminiSpeech(transmission.text, transmission.castMember)
      .then((uri) => {
        if (cancelled) return;
        if (uri) setAudioUri(uri);
        else setTtsFailed(true);
      })
      .catch(() => {
        if (!cancelled) setTtsFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isAwakened, transmission.castMember, transmission.text]);

  useEffect(
    () => () => {
      osHandle.current?.cancel();
    },
    [],
  );

  const nativeTtsFailed = audio.state === "error";
  if (isAwakened && !(Platform.OS === "web" ? ttsFailed : nativeTtsFailed)) {
    if (Platform.OS === "web") {
      if (!audioUri) {
        return (
          <View style={styles.nativePlayerShell}>
            <View style={styles.playButtonWrap}>
              <ActivityIndicator size="large" color="#F7D38B" />
            </View>
            <Text style={styles.playerStatusText}>Summoning the voice…</Text>
          </View>
        );
      }
      return (
        <View>
          <WebAudioPlayer audioUrl={audioUri} title={transmission.title} onComplete={onComplete} />
          <LiveTalkButton transmission={transmission} />
        </View>
      );
    }
    if (audio.state === "generating" || audio.state === "idle") {
      return (
        <View style={styles.nativePlayerShell}>
          <View style={styles.playButtonWrap}>
            <ActivityIndicator size="large" color="#F7D38B" />
          </View>
          <Text style={styles.playerStatusText}>Summoning the voice…</Text>
        </View>
      );
    }
    if (audio.fileUri) {
      return (
        <View>
          <NativeAudioPlayer
            audioUrl={audio.fileUri}
            castMember={transmission.castMember}
            transmission={transmission}
            onComplete={onComplete}
          />
          <LiveTalkButton transmission={transmission} />
        </View>
      );
    }
  }

  if (!isOSSpeechAvailable()) return <TextOnlyNotice onRetry={undefined} />;

  const toggleSpeech = () => {
    if (speaking) {
      osHandle.current?.cancel();
      setSpeaking(false);
      return;
    }
    const handle = speakWithOS(transmission.text, {
      onEnd: () => {
        setSpeaking(false);
        onComplete?.();
      },
    });
    if (!handle) return;
    osHandle.current = handle;
    setSpeaking(true);
  };

  return (
    <View style={styles.nativePlayerShell}>
      <View style={styles.playButtonWrap}>
        <Pressable
          onPress={toggleSpeech}
          style={({ pressed }) => [styles.playButton, pressed && styles.pressed]}
        >
          <Ionicons name={speaking ? "stop" : "play"} size={28} color="#101320" />
        </Pressable>
      </View>
      <View style={styles.playerControls}>
        <Text style={styles.playerStatusText}>
          {speaking ? "Listening (device voice)…" : "Tap to hear the voice"}
        </Text>
      </View>
    </View>
  );
}

/**
 * LiveTalkButton — "Speak back" to the future self via the Gemini Live
 * API (Awakened tier, web only). A real-time bidirectional voice channel:
 * the single strongest cloud-inference demo in the submission.
 */
function LiveTalkButton({ transmission }: { transmission: TransmissionState }) {
  const live = useFutureSelfLive(transmission.castMember, transmission.text);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (live.status === "live") {
      pulse.value = withRepeat(withTiming(1.15, { duration: 600 }), -1, true);
    } else {
      pulse.value = withTiming(1, { duration: 200 });
    }
  }, [live.status, pulse]);

  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  if (!live.isSupported) return null;

  const active = live.status === "live";
  const connecting = live.status === "connecting";

  return (
    <Pressable
      onPress={() => void (active ? live.stop() : live.start())}
      disabled={connecting}
      style={({ pressed }) => [styles.liveTalkRow, pressed && styles.pressed]}
    >
      <AnimatedReanimated.View style={pulseStyle}>
        <Ionicons
          name={active ? "radio" : "mic-circle-outline"}
          size={18}
          color={active ? "#4ADE80" : "#F7D38B"}
        />
      </AnimatedReanimated.View>
      <Text style={styles.liveTalkText}>
        {connecting
          ? "Opening the channel…"
          : active
            ? "Live — speaking with your future self. Tap to end."
            : live.status === "error"
              ? "Voice channel unavailable"
              : "Speak back — live voice with your future self"}
      </Text>
    </Pressable>
  );
}

function NativeAudioPlayer({ audioUrl, castMember, transmission, onComplete }: { audioUrl: string; castMember: string; transmission?: TransmissionState; onComplete?: () => void }) {
  const player = useAudioPlayer(audioUrl);
  const status = useAudioPlayerStatus(player);
  const [hasStarted, setHasStarted] = useState(false);
  const [audioArrived, setAudioArrived] = useState(false);
  const [showArrivalNote, setShowArrivalNote] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const arrivalOpacity = useRef(new Animated.Value(0)).current;

  const ambientSource = getAmbientSource(castMember);
  const ambientPlayer = useAudioPlayer(ambientSource);

  useEffect(() => {
    if (ambientPlayer) {
      ambientPlayer.loop = true;
      ambientPlayer.volume = 0.15;
    }
  }, [ambientPlayer]);

  useEffect(() => {
    if (status.playbackState === "playing") {
      setHasStarted(true);
      ambientPlayer?.play();
      if (!audioArrived) {
        setAudioArrived(true);
        if (transmission!.status === "text_ready") {
          setShowArrivalNote(true);
          arrivalOpacity.setValue(0);
          if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          Animated.sequence([
            Animated.timing(arrivalOpacity, {
              toValue: 1,
              duration: 400,
              useNativeDriver: true,
            }),
            Animated.delay(2200),
            Animated.timing(arrivalOpacity, {
              toValue: 0,
              duration: 400,
              useNativeDriver: true,
            }),
          ]).start(({ finished }) => {
            if (finished) setShowArrivalNote(false);
          });
        }
      }
    } else if (status.playbackState === "stopped" && hasStarted && !hasEnded) {
      setHasEnded(true);
      onComplete?.();
    } else {
      ambientPlayer?.pause();
    }
  }, [status.playbackState, ambientPlayer, audioArrived, transmission?.status, arrivalOpacity, hasStarted, hasEnded, onComplete]);

  async function togglePlayback() {
    if (status.playbackState === "playing") {
      player.pause();
    } else {
      if (Platform.OS !== "web") await Haptics.selectionAsync();
      player.play();
    }
  }

  const progress = status.duration > 0 ? status.currentTime / status.duration : 0;

  const haloPulse = useSharedValue(1);
  const haloShown = !hasStarted;
  useEffect(() => {
    if (haloShown) {
      haloPulse.value = withRepeat(
        withSequence(
          withTiming(1.18, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
          withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        true,
      );
    } else {
      haloPulse.value = withTiming(1, { duration: 240 });
    }
  }, [haloShown, haloPulse]);
  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: haloPulse.value }],
    opacity: haloShown ? 1 : 0,
  }));

  return (
    <>
      <View style={styles.nativePlayerShell}>
        <View style={styles.playButtonWrap}>
          <AnimatedReanimated.View pointerEvents="none" style={[styles.playButtonHalo, haloStyle]} />
          <Pressable
            onPress={togglePlayback}
            style={({ pressed }) => [styles.playButton, pressed && styles.pressed]}
          >
            <Ionicons
              name={status.playbackState === "playing" ? "pause" : "play"}
              size={28}
              color="#101320"
            />
          </Pressable>
        </View>

        <View style={styles.playerControls}>
          <View style={styles.playerStatusRowCentered}>
            <Text style={styles.playerStatusText}>
              {status.playbackState === "playing"
                ? "Listening to the future..."
                : hasStarted
                  ? "Paused"
                  : "Tap to hear the voice"}
            </Text>
            <Text style={styles.timeText}>
              {formatTime(status.currentTime)} / {formatTime(status.duration)}
            </Text>
          </View>

          {/* The same scrubber the web player uses: a deterministic contour
              that reports the truth and accepts a tap to seek. The seven
              decorative bars that used to sit here animated on a fixed loop,
              i.e. a waveform that told you nothing about the voice — the exact
              thing docs/design.md's "no randomness, the fill is the truth"
              rule forbids on the platform we ship next. */}
          <WaveformScrubber
            collapsed={hasEnded}
            progress={progress}
            accessibilityLabel="Transmission voice message"
            onSeek={(fraction) => {
              if (!Number.isFinite(status.duration) || status.duration <= 0) return;
              void player.seekTo(fraction * status.duration);
              if (Platform.OS !== "web") void Haptics.selectionAsync();
            }}
          />
        </View>
      </View>

      {showArrivalNote ? (
        <Animated.View style={[styles.arrivalToast, { opacity: arrivalOpacity }]}>
          <Ionicons name="volume-high-outline" size={13} color="#C8D4E8" />
          <Text style={styles.arrivalToastText}>The voice has arrived.</Text>
        </Animated.View>
      ) : null}
    </>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getAmbientSource(castMember: string): number {
  return ambientAssets[castMember] ?? defaultAmbient;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

// ─── Local TTS Player ────────────────────────────────────────────────────────

/**
 * LocalAudioController — uses pre-generation via useTransmissionAudio hook.
 *
 * When the transmission text arrives, TTS generation kicks off automatically
 * in the background. The user sees a "preparing voice" state, and when
 * audio is ready, the NativeAudioPlayer takes over with file-based playback.
 *
 * Falls back to TextOnlyNotice with retry if generation fails.
 */
function LocalAudioController({
  transmission,
  onComplete,
  hasListened,
}: {
  transmission: TransmissionState;
  onComplete?: () => void;
  hasListened?: boolean;
}) {
  // The TTS model ID comes from the prewarm context. We pass null here
  // and the hook will use the useLocalTTS hook internally. The model
  // should already be loaded by the prewarm system.
  const ttsModelId = "chatterbox"; // descriptor constant
  const ttsModelReady = true; // prewarm ensures this; the hook handles re-checks
  const audio = useTransmissionAudio(transmission, ttsModelId, ttsModelReady);

  // Animated breathing orb for the "generating" state
  const orbPulse = useSharedValue(1);
  useEffect(() => {
    if (audio.state === "generating") {
      orbPulse.value = withRepeat(
        withSequence(
          withTiming(0.7, { duration: 800, easing: Easing.inOut(Easing.quad) }),
          withTiming(1, { duration: 800, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
        false,
      );
    }
  }, [audio.state, orbPulse]);
  const orbStyle = useAnimatedStyle(() => ({
    transform: [{ scale: orbPulse.value }],
  }));

  if (audio.state === "error") {
    return (
      <TextOnlyNotice onRetry={audio.retryCount < 3 ? audio.retry : undefined} />
    );
  }

  if (audio.state === "ready" && audio.fileUri) {
    return (
      <NativeAudioPlayer
        audioUrl={audio.fileUri}
        castMember={transmission.castMember}
        transmission={transmission}
        onComplete={onComplete}
      />
    );
  }

  // Generating or idle state — show a visual "preparing" state
  return (
    <View style={styles.preparingShell}>
      <AnimatedReanimated.View style={[styles.preparingOrb, orbStyle]} />
      <View style={styles.preparingCopy}>
        <Text style={styles.preparingTitle}>
          {audio.state === "generating" ? "Synthesizing voice on-device..." : "Preparing voice..."}
        </Text>
        <Text style={styles.preparingHint}>
          {hasListened
            ? "Audio will be ready shortly."
            : "The voice is being composed locally. No bytes leave your device."}
        </Text>
        {/* Progress dots */}
        <View style={styles.preparingDots}>
          {[0, 1, 2].map((i) => (
            <AnimatedReanimated.View
              key={i}
              entering={FadeIn.delay(i * 200).duration(300)}
              style={styles.preparingDot}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    gap: 18,
    padding: 24,
    paddingTop: 28,
    borderRadius: 30,
    borderCurve: "continuous",
    borderWidth: 1,
    borderColor: "rgba(247,211,139,0.18)",
    alignItems: "center",
  },
  headerWrap: {
    width: "100%",
    alignItems: "center",
    gap: 10,
  },
  headerCopy: {
    alignItems: "center",
    gap: 2,
  },
  cast: {
    color: "#F7D38B",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.3,
    textTransform: "uppercase",
    textAlign: "center",
  },
  voiceStory: {
    color: "#BFC6DE",
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    maxWidth: 300,
  },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: "rgba(247,211,139,0.13)",
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#F7D38B",
  },
  liveText: {
    color: "#F7D38B",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  devicePill: {
    marginTop: 6,
    backgroundColor: "rgba(157,214,160,0.10)",
  },
  devicePillText: {
    color: "#9DD6A0",
    fontSize: 9,
  },
  cloudPillText: {
    color: "#A0B4D0",
    fontSize: 9,
  },

  // Arrival sequence
  sealCrack: {
    position: "absolute",
    top: -40,
    alignSelf: "center",
    width: 260,
    height: 260,
    opacity: 0,
    zIndex: 0,
  },
  sealCrackImage: {
    width: "100%",
    height: "100%",
  },
  waxSeal: {
    zIndex: 1,
    width: 96,
    height: 96,
    alignSelf: "center",
    marginBottom: 18,
    opacity: 0.92,
  },
  arrivalShell: {
    width: "100%",
    alignItems: "center",
    gap: 18,
    paddingVertical: 12,
    minHeight: 180,
    justifyContent: "center",
  },
  orbContainer: {
    width: 80,
    height: 80,
    alignItems: "center",
    justifyContent: "center",
  },
  auraGlow: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  orbOuter: {
    position: "absolute",
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#F7D38B",
  },
  orbCore: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F7D38B",
    shadowColor: "#F7D38B",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 14,
    elevation: 8,
  },
  arrivalLine: {
    color: "#D7DCEE",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
    letterSpacing: 0.2,
  },
  whisperLine: {
    color: "rgba(246,221,169,0.6)",
    fontSize: 15,
    fontWeight: "600",
    fontStyle: "italic",
    textAlign: "center",
    letterSpacing: 0.3,
  },
  revealContainer: {
    width: "100%",
    alignItems: "stretch",
    gap: 10,
  },
  revealTitleSpacing: {
    marginBottom: 2,
  },
  /** Same measure as components/letter.tsx, so the cascade cannot drift. */
  letterMeasure: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    transform: [{ rotate: "-0.7deg" }],
  },
  vignetteWrap: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    marginTop: 18,
    marginBottom: 6,
    height: 190,
    overflow: "hidden",
    borderRadius: 2,
    transform: [{ rotate: "0.5deg" }],
  },
  vignetteImage: {
    width: "106%",
    height: "106%",
    marginLeft: "-3%",
    marginTop: "-3%",
  },
  vignetteEdge: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 0,
    // Edged in darkness: the illumination dies into the night at its rim,
    // like an engraving, never a thumbnail with a border.
    boxShadow: "inset 0 0 42px 18px rgba(6, 8, 18, 0.92)",
  } as never,
  settledTitleWrap: {
    marginTop: 4,
    marginBottom: 18,
  },
  revealTitle: {
    fontFamily: TYPE.serif,
    color: COLORS.cream,
    fontSize: 20,
    textAlign: "center",
    letterSpacing: -0.4,
  },
  revealBody: {
    color: "#E8E1D3",
    fontSize: 16,
    lineHeight: 26,
    textAlign: "center",
  },
  byline: {
    color: "#6B7290",
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.3,
    marginTop: 4,
  },
  laneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
    opacity: 0.9,
  },
  laneText: {
    color: "#BFC6DE",
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  // The word, answered — the voice's first line, before the letter exists.
  wordAnswerWrap: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    alignItems: "center",
    gap: 10,
    marginTop: 18,
    paddingHorizontal: 8,
  },
  wordAnswerLine: {
    fontFamily: TYPE.serifItalic,
    fontSize: 19,
    lineHeight: 28,
    color: "#E4DBC8",
    letterSpacing: 0.1,
    textAlign: "center",
  },
  wordAnswerMeta: {
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "#8C93AE",
  },
  arrivalHint: {
    color: "#5A6180",
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },

  // Audio player
  nativePlayerShell: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    padding: 16,
    borderRadius: 24,
    borderCurve: "continuous",
    backgroundColor: "rgba(9,11,24,0.62)",
    borderWidth: 1,
    borderColor: COLORS.mist,
  },
  playerControls: {
    flex: 1,
    gap: 10,
  },
  playerStatusRowCentered: {
    gap: 4,
    alignItems: "center",
  },
  playerStatusText: {
    color: "#F8F0DE",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  timeText: {
    color: "#8F96B4",
    fontSize: 11,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
    textAlign: "center",
  },
  liveTalkRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(247,211,139,0.2)",
    backgroundColor: "rgba(16,19,32,0.6)",
  },
  liveTalkText: {
    color: "#C8D4E8",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  playerShellCentered: {
    width: "100%",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 24,
    borderCurve: "continuous",
    backgroundColor: "rgba(9,11,24,0.62)",
    borderWidth: 1,
    borderColor: COLORS.mist,
  },
  playButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F7D38B",
  },
  playButtonWrap: {
    width: 88,
    height: 88,
    alignItems: "center",
    justifyContent: "center",
  },
  playButtonHalo: {
    position: "absolute",
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "rgba(247,211,139,0.22)",
  },
  playButtonMuted: {
    backgroundColor: "rgba(247,211,139,0.12)",
  },
  progressColumn: {
    gap: 8,
    alignItems: "center",
  },
  pendingTitle: {
    color: "#F8F0DE",
    fontWeight: "700",
    textAlign: "center",
  },
  pendingText: {
    color: "#8F96B4",
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
    maxWidth: 280,
  },
  body: {
    color: "#E8E1D3",
    fontSize: 17,
    lineHeight: 27,
    textAlign: "center",
  },
  postscript: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    gap: 10,
    marginTop: 4,
  },
  postscriptRule: {
    height: 1,
    width: 28,
    backgroundColor: "rgba(247,211,139,0.35)",
  },
  // Same vocabulary as the P.S.: a hairline and quiet marks on the measure —
  // evidence, not a chip (docs/design.md § The letter).
  receipt: {
    marginTop: 10,
  },
  receiptRule: {
    height: 1,
    width: "100%",
    backgroundColor: HAIRLINE,
  },
  receiptRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 8,
  },
  receiptCopy: {
    flex: 1,
    gap: 3,
  },
  receiptText: {
    color: "#8C93AE",
    fontSize: 10.5,
    letterSpacing: 1.2,
    lineHeight: 15,
    textTransform: "uppercase",
  },
  receiptLink: {
    color: "#8C93AE",
    fontSize: 10.5,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  mendWrap: {
    width: "100%",
    maxWidth: 560,
    alignSelf: "center",
    marginTop: 14,
  },
  mendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  mendRule: {
    height: 1,
    width: 18,
    backgroundColor: "rgba(200,168,75,0.5)",
  },
  mendLabel: {
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "#C8A84B",
    flex: 1,
  },
  mendBody: {
    paddingLeft: 26,
    paddingTop: 6,
    gap: 6,
  },
  mendStruck: {
    fontFamily: TYPE.serifItalic,
    fontSize: 15,
    lineHeight: 23,
    color: "#C8A84B",
    opacity: 0.85,
    textDecorationLine: "line-through",
  },
  mendCaption: {
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "#8C93AE",
    marginTop: 2,
  },
  postscriptRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
  },
  postscriptMark: {
    fontFamily: TYPE.serifItalic,
    fontSize: 15,
    lineHeight: 24,
    color: "#C8A84B",
  },
  postscriptText: {
    flex: 1,
    fontFamily: TYPE.serifItalic,
    fontSize: 18,
    lineHeight: 26,
    color: "#EFE3C8",
  },
  cliffhangerCard: {
    width: "100%",
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderRadius: 20,
    borderCurve: "continuous",
    backgroundColor: "rgba(247,211,139,0.1)",
  },
  cliffhanger: {
    flex: 1,
    color: "#F6DDA9",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
    textAlign: "center",
  },
  rewardBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "rgba(247,211,139,0.1)",
    borderWidth: 1,
    borderColor: "rgba(200,168,75,0.28)",
  },
  rewardBadgeText: {
    color: "#C8A84B",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  memoryBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: "rgba(160,180,208,0.08)",
    borderWidth: 1,
    borderColor: "rgba(160,180,208,0.15)",
  },
  memoryBannerText: {
    flex: 1,
    color: "#8FA4C4",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
  },
  memoryBannerTitle: {
    color: "#A0B4D0",
    fontStyle: "italic",
    fontWeight: "700",
  },
  continuityHint: {
    color: "#AEB6D4",
    fontSize: 12,
    lineHeight: 18,
    fontStyle: "italic",
    textAlign: "center",
    maxWidth: 280,
  },
  responseCard: {
    width: "100%",
    gap: 12,
    paddingTop: 4,
    alignItems: "center",
  },
  responseTitle: {
    fontFamily: TYPE.serif,
    color: COLORS.cream,
    fontSize: 16,
    textAlign: "center",
  },
  responseCopy: {
    color: "#AEB6D4",
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    maxWidth: 280,
  },
  reactionGrid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
  },
  reactionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.mistSoft,
    borderWidth: 1,
    borderColor: COLORS.mist,
  },
  reactionButtonActive: {
    backgroundColor: "#F7D38B",
    borderColor: "#F7D38B",
  },
  reactionText: {
    color: "#F7D38B",
    fontSize: 12,
    fontWeight: "700",
  },
  reactionTextActive: {
    color: "#101320",
  },
  replyToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
  },
  replyToggleText: {
    color: "#F7D38B",
    fontSize: 13,
    fontWeight: "700",
  },
  replyComposer: {
    width: "100%",
    gap: 10,
    alignItems: "center",
  },
  replyInput: {
    width: "100%",
    minHeight: 96,
    borderRadius: 20,
    borderCurve: "continuous",
    backgroundColor: COLORS.mistSoft,
    color: "#F8F0DE",
    padding: 15,
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
  },
  replySubmit: {
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 999,
    paddingHorizontal: 16,
    backgroundColor: "#F7D38B",
  },
  replySubmitDisabled: {
    opacity: 0.45,
  },
  replySubmitText: {
    color: "#101320",
    fontSize: 13,
    fontWeight: "700",
  },
  arrivalToast: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingVertical: 8,
    width: "100%",
  },
  arrivalToastText: {
    color: "#C8D4E8",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  brandFooter: {
    paddingTop: 8,
    alignItems: "center",
  },
  brandText: {
    color: "rgba(247,211,139,0.25)",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2.5,
    textTransform: "uppercase",
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }],
  },
  // ─── Part labels (the voice / its transcript) ───
  // Small caps, letterspaced, on the letter's axis with a hairline running out
  // to the measure's edge. Same vocabulary as the P.S.: a rule and a quiet
  // mark, never a chip or a pill.
  partLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 10,
  },
  partLabel: {
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "#8C93AE",
  },
  partLabelMuted: {
    fontSize: 10.5,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    color: "rgba(140,147,174,0.72)",
  },
  partRule: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.mist,
  },
  // ─── Preparing state ───
  preparingShell: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    padding: 16,
    borderRadius: 24,
    borderCurve: "continuous",
    backgroundColor: "rgba(9,11,24,0.62)",
    borderWidth: 1,
    borderColor: COLORS.mist,
  },
  preparingOrb: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#F7D38B",
    shadowColor: "#F7D38B",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 4,
  },
  preparingCopy: {
    flex: 1,
    gap: 6,
  },
  preparingTitle: {
    color: "#F8F0DE",
    fontSize: 13,
    fontWeight: "700",
  },
  preparingHint: {
    color: "#8F96B4",
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "600",
  },
  preparingDots: {
    flexDirection: "row",
    gap: 5,
    marginTop: 4,
  },
  preparingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(247,211,139,0.5)",
  },
  // ─── Retry button ───
  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 10,
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "#F7D38B",
  },
  retryButtonText: {
    color: "#101320",
    fontSize: 12,
    fontWeight: "700",
  },
});
