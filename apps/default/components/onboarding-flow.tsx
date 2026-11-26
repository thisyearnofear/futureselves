import { useCallback, useEffect, useRef, useState } from "react";
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useAudioPlayer } from "expo-audio";
import { useRouter } from "expo-router";
import Animated, {
  SlideInRight,
  SlideOutLeft,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
  interpolate,
  Extrapolation,
} from "react-native-reanimated";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { OnboardingDraft } from "@/lib/futureself";
import {
  arcLabels,
  arcValues,
  firstVoiceCastMembers,
  firstVoiceLabels,
  getLocalDateKey,
  type FirstVoiceCastMember,
} from "@/lib/futureself";
import { getLetterShape, LetterBody } from "@/components/letter";
import { AvatarReveal } from "@/components/avatar-reveal";
import { PrimaryButton } from "@/components/ui/primary-button";
import {
  COLORS,
  FONT_SIZE,
  LETTER_SPACING,
  PRESS_SCALE,
  TYPE,
} from "@/lib/design-tokens";

const bgAudio = require("@/assets/audio/spacious-hum.mp3");

// Fallback avatars for the voice-picker morph (bundled, no Convex needed)
const VOICE_AVATARS: Record<string, number> = {
  future_self: require("@/assets/images/avatars/future_self.webp"),
  future_partner: require("@/assets/images/avatars/future_partner.webp"),
  future_mentor: require("@/assets/images/avatars/future_mentor.webp"),
};

const initialDraft: OnboardingDraft = {
  name: "",
  age: "",
  city: "",
  currentChapter: "",
  primaryArc: "purpose",
  miraculousYear: "",
  avoiding: "",
  afraidWontHappen: "",
  draining: "",
  timeline: "5_years",
  archetype: "wise",
  firstVoice: "future_self",
  voicePreset: "ember",
  futureChildOptIn: false,
  significantDates: [],
  skinTone: "",
  hairStyle: "",
  distinguishing: "",
};

// Suggestion prompts — tapping one fills the field and auto-advances,
// making suggestions the primary path (not typing).
const chapterNudges = {
  currentChapter: [
    "I'm rebuilding after a change.",
    "I'm circling a decision I keep postponing.",
    "I'm ready for a bigger life, but moving carefully.",
  ],
  miraculousYear: [
    "I trust myself again and my days feel lighter.",
    "My work has more meaning, more momentum, and more room to breathe.",
    "The relationship I want feels honest, mutual, and safe.",
  ],
  avoiding: [
    "The conversation I know would change the room.",
    "The first public step because it makes the dream real.",
    "Admitting what I actually want before I know how to get it.",
  ],
};

// ── Step definitions: each step is one field, one screen — except the
// interleaf, which is the product arriving early (ux-direction.md Pass 9). ──
interface Step {
  id: string;
  title: string;
  subtitle: string;
  field?: keyof OnboardingDraft;
  type: "text" | "tap" | "voice" | "letter";
  placeholder?: string;
  multiline?: boolean;
  suggestions?: string[];
}

const STEPS: Step[] = [
  {
    id: "name",
    title: "Someone is trying to reach you.",
    subtitle: "Give it just enough to recognize you.",
    field: "name",
    type: "text",
    placeholder: "Your name",
  },
  {
    id: "city",
    title: "Where are you right now?",
    subtitle: "A city is enough. Tonight's letter is written from where you are.",
    field: "city",
    type: "text",
    placeholder: "City",
  },
  // The interleaf: once the line has a name and a city, a letter arrives
  // through them. Everything after this reads as an answer to it.
  {
    id: "interleaf",
    title: "",
    subtitle: "",
    type: "letter",
  },
  {
    id: "chapter",
    title: "What scene are you living through?",
    subtitle: "The voice asked. Answer it, or write your own.",
    field: "currentChapter",
    type: "tap",
    multiline: true,
    placeholder: "A transition, a rebuild, a quiet beginning...",
    suggestions: chapterNudges.currentChapter,
  },
  {
    id: "arc",
    title: "What should tonight's letter bend toward?",
    subtitle: "Pick the pull your future should answer to.",
    type: "tap",
  },
  {
    id: "miraculous",
    title: "If a year from now worked, what would be different?",
    subtitle: "The sentence your future would be proud to say.",
    field: "miraculousYear",
    type: "tap",
    multiline: true,
    placeholder: "The sentence your future would be proud to say.",
    suggestions: chapterNudges.miraculousYear,
  },
  {
    id: "avoiding",
    title: "What door are you not opening?",
    subtitle: "Name it gently — it stays on your own line.",
    field: "avoiding",
    type: "tap",
    multiline: true,
    placeholder: "The thing you keep sidestepping.",
    suggestions: chapterNudges.avoiding,
  },
  {
    id: "voice",
    title: "Choose your first voice.",
    subtitle: "Who should hold this line first.",
    type: "voice",
  },
];

interface OnboardingFlowProps {
  onCompleted?: () => void;
}

export function OnboardingFlow({ onCompleted }: OnboardingFlowProps) {
  const completeOnboarding = useMutation(api.game.completeOnboarding);
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState<OnboardingDraft>(initialDraft);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Background atmospheric audio. design.md § Sound and weight: "web arms on
  // the first gesture" — browsers refuse audio before interaction, so the hum
  // starts on the first Continue press rather than pretending to play on
  // mount. Native may start immediately.
  const player = useAudioPlayer(bgAudio);
  const audioArmed = useRef(false);
  const armAudio = useCallback(() => {
    if (audioArmed.current) return;
    audioArmed.current = true;
    try {
      player.loop = true;
      player.play();
    } catch {
      // Decoration only — silence is a valid outcome.
    }
  }, [player]);
  useEffect(() => {
    if (Platform.OS !== "web") armAudio();
    return () => {
      try {
        player.pause();
      } catch {
        // noop
      }
    };
  }, [armAudio, player]);

  const step = STEPS[stepIndex]!;
  const isLast = stepIndex === STEPS.length - 1;
  const canGoBack = stepIndex > 0 && !isSubmitting;

  const moveBack = useCallback(async () => {
    if (!canGoBack) return;
    setError(null);
    if (Platform.OS !== "web") await Haptics.selectionAsync();
    setStepIndex((c) => Math.max(0, c - 1));
  }, [canGoBack]);

  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canGoBack) return false;
      setError(null);
      setStepIndex((c) => Math.max(0, c - 1));
      return true;
    });
    return () => sub.remove();
  }, [canGoBack]);

  function updateDraft<K extends keyof OnboardingDraft>(key: K, value: OnboardingDraft[K]) {
    setDraft((c) => ({ ...c, [key]: value }));
  }

  function canContinue(): boolean {
    if (!step.field) return true;
    const val = draft[step.field];
    return Boolean(typeof val === "string" && val.trim());
  }

  async function moveNext() {
    setError(null);
    if (!canContinue()) {
      setError("One more line before you turn the page.");
      return;
    }
    armAudio(); // first real gesture — the web may now play the hum
    Keyboard.dismiss();
    if (stepIndex < STEPS.length - 1) {
      setStepIndex((c) => c + 1);
      return;
    }
    setIsSubmitting(true);
    try {
      await completeOnboarding({
        dateKey: getLocalDateKey(),
        ...draft,
        age: draft.age.trim() || undefined,
        afraidWontHappen: "",
        draining: "",
        significantDates: draft.significantDates.filter(Boolean),
        skinTone: undefined,
        hairStyle: undefined,
        distinguishing: undefined,
      });
      onCompleted?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setIsSubmitting(false);
    }
  }

  // The interleaf — a short note through the name and city just given. It is
  // scripted, not generated: onboarding must not fire an AI call mid-flow.
  // Shape is derived like every letter (getLetterShape → whisper): a note,
  // not a letter, so it shouldn't make you wait like one.
  const interleafText = `${draft.name.trim() || "You"} — I found you in ${
    draft.city.trim() || "your city"
  }, and the line opened. I am a little further down the years than you. Before I tell you what they held, answer me this: what scene are you living through?`;
  const interleafShape = getLetterShape(interleafText);

  // ── Progress: a thin gold line, a fact — no counter. ──
  const progress = useSharedValue(stepIndex / (STEPS.length - 1));
  useEffect(() => {
    progress.value = withTiming(stepIndex / (STEPS.length - 1), { duration: 600, easing: Easing.out(Easing.quad) });
  }, [stepIndex]);

  const progressStyle = useAnimatedStyle(() => ({
    width: `${interpolate(progress.value, [0, 1], [12, 100], Extrapolation.CLAMP)}%`,
    backgroundColor: COLORS.gold,
  }));

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.root}
    >
      {/* ── Progress: a thin line, nothing to count ── */}
      <View style={styles.progressRow}>
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, progressStyle]} />
        </View>
      </View>

      {/* ── Step content with sliding transition ── */}
      <View style={styles.contentArea}>
        <Animated.View
          key={step.id}
          entering={Platform.OS === "web" ? undefined : SlideInRight.duration(400).springify().damping(22)}
          exiting={Platform.OS === "web" ? undefined : SlideOutLeft.duration(300)}
          layout={Platform.OS === "web" ? undefined : LinearTransition.springify().damping(18)}
          style={styles.stepContainer}
        >
          {step.type === "letter" ? (
            /* Pass 9: the product arrives early — a real letter through the
               name and city just given, in the letter's own object shape
               (hairline → micro-label → the line). The questions that follow
               read as answers to it. */
            <View style={styles.interleaf}>
              <View style={styles.interleafRule} />
              <Text style={styles.interleafLabel}>a letter finds you</Text>
              <LetterBody text={interleafText} shape={interleafShape} />
            </View>
          ) : (
            <>
              {step.type !== "voice" ? (
                <View style={styles.stepVoiceRow}>
                  <AvatarReveal castMember="future_self" size={40} />
                  <Text style={styles.stepVoiceStory}>A future you is listening — this is what tonight's letter is written from.</Text>
                </View>
              ) : null}
              <Text style={styles.title}>{step.title}</Text>
              <Text style={styles.subtitle}>{step.subtitle}</Text>
            </>
          )}

          {step.type === "text" && step.field ? (
            <TextInput
              style={styles.input}
              placeholder={step.placeholder}
              placeholderTextColor={COLORS.subtle}
              value={draft[step.field] as string}
              onChangeText={(v) => updateDraft(step.field!, v)}
              autoFocus
              returnKeyType="next"
              onSubmitEditing={moveNext}
            />
          ) : null}

          {step.type === "tap" && step.id === "arc" ? (
            <View style={styles.arcStack}>
              {arcValues.map((arc) => {
                const isSelected = draft.primaryArc === arc;
                return (
                  <Pressable
                    key={arc}
                    onPress={() => {
                      updateDraft("primaryArc", arc);
                      if (Platform.OS !== "web") void Haptics.selectionAsync();
                    }}
                    style={({ pressed }) => [styles.arcRow, pressed && styles.pressed]}
                  >
                    <View style={[styles.rowMark, isSelected && styles.rowMarkActive]} />
                    <Text style={[styles.arcLabel, isSelected && styles.arcLabelActive]}>
                      {arcLabels[arc]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {step.type === "tap" && step.field && step.suggestions ? (
            <View style={styles.suggestionStack}>
              {step.suggestions.map((sug) => {
                const isSelected = draft[step.field!] === sug;
                return (
                  <Pressable
                    key={sug}
                    onPress={() => {
                      updateDraft(step.field!, sug);
                      if (Platform.OS !== "web") void Haptics.selectionAsync();
                    }}
                    style={({ pressed }) => [
                      styles.suggestionRow,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={[styles.rowMark, isSelected && styles.rowMarkActive]} />
                    <Text style={[styles.suggestionText, isSelected && styles.suggestionTextActive]}>
                      {sug}
                    </Text>
                  </Pressable>
                );
              })}
              <View style={styles.ownRow}>
                <TextInput
                  style={styles.ownInput}
                  placeholder="Or write your own…"
                  placeholderTextColor={COLORS.subtle}
                  value={(draft[step.field!] as string) || ""}
                  onChangeText={(v) => updateDraft(step.field!, v)}
                  multiline={step.multiline}
                />
              </View>
            </View>
          ) : null}

          {step.type === "voice" ? (
            <VoicePicker
              selected={draft.firstVoice}
              onSelect={(v) => {
                updateDraft("firstVoice", v);
                if (Platform.OS !== "web") void Haptics.selectionAsync();
              }}
            />
          ) : null}

          {step.id === "avoiding" ? (
            /* The most intimate ask carries the trust language in-product —
               the privacy posture exists as a screen (/privacy), not only in docs. */
            <Pressable
              onPress={() => router.push("/privacy" as never)}
              style={styles.privacyRow}
              accessibilityRole="link"
            >
              <Text style={styles.privacyText}>
                What you write stays on your own line.{" "}
                <Text style={styles.privacyLink}>How it is kept</Text>
              </Text>
            </Pressable>
          ) : null}
        </Animated.View>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {/* ── Footer: quiet steps back and forward; the last act gets the one
          special material. ── */}
      <View style={styles.footerRow}>
        <Pressable
          disabled={!canGoBack}
          onPress={moveBack}
          style={({ pressed }) => [styles.backButton, !canGoBack && styles.backDisabled, pressed && styles.pressed]}
        >
          <Ionicons name="chevron-back" size={18} color={canGoBack ? COLORS.muted : COLORS.subtle} />
          <Text style={[styles.backText, !canGoBack && styles.backTextDisabled]}>Back</Text>
        </Pressable>
        {isLast ? (
          <PrimaryButton
            label="Receive the first letter"
            onPress={moveNext}
            loading={isSubmitting}
            style={styles.finalButton}
          />
        ) : (
          <Pressable
            disabled={isSubmitting}
            onPress={moveNext}
            style={({ pressed }) => [styles.nextButton, pressed && styles.pressed]}
          >
            <Text style={styles.nextText}>Continue</Text>
            <Ionicons name="arrow-forward" size={16} color={COLORS.gold} />
          </Pressable>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

// ── Voice picker: morphing avatar crossfade between the 3 first voices ──

/**
 * The picker only offers the three first voices, so its props are the narrow
 * `FirstVoiceCastMember` — the same type `OnboardingDraft.firstVoice` holds. They
 * disagreed (one `string`, one the narrow union) for as long as the picker was
 * untyped, which meant an out-of-list voice could be written into the draft.
 */
interface VoicePickerProps {
  selected: FirstVoiceCastMember;
  onSelect: (voice: FirstVoiceCastMember) => void;
}

function VoicePicker({ selected, onSelect }: VoicePickerProps) {
  const selectedIndex = firstVoiceCastMembers.indexOf(selected as any);
  const morphProgress = useSharedValue(selectedIndex);

  useEffect(() => {
    morphProgress.value = withTiming(selectedIndex, { duration: 600, easing: Easing.out(Easing.quad) });
  }, [selectedIndex]);

  return (
    <View style={styles.voicePickerWrap}>
      {/* Morphing avatar preview */}
      <View style={styles.voiceAvatarWrap}>
        {firstVoiceCastMembers.map((voice, index) => {
          const animatedStyle = useAnimatedStyle(() => {
            const distance = Math.abs(morphProgress.value - index);
            const opacity = interpolate(distance, [0, 0.8], [1, 0], Extrapolation.CLAMP);
            const scale = interpolate(distance, [0, 0.8], [1, 0.92], Extrapolation.CLAMP);
            return { opacity, transform: [{ scale }] };
          });
          const src = VOICE_AVATARS[voice];
          return (
            <Animated.View key={voice} style={[styles.voiceAvatarLayer, animatedStyle]}>
              <Image source={src} style={styles.voiceAvatar} contentFit="cover" />
            </Animated.View>
          );
        })}
      </View>

      {/* Voice selection — quiet rows, same mark as every other choice */}
      <View style={styles.voiceStack}>
        {firstVoiceCastMembers.map((voice) => {
          const isSelected = selected === voice;
          return (
            <Pressable
              key={voice}
              onPress={() => onSelect(voice)}
              style={({ pressed }) => [styles.voiceRow, pressed && styles.pressed]}
            >
              <View style={[styles.rowMark, isSelected && styles.rowMarkActive]} />
              <Text style={[styles.voiceLabel, isSelected && styles.voiceLabelActive]}>
                {firstVoiceLabels[voice]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// ── Styles ──

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "space-between",
    padding: 20,
    paddingTop: 16,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  progressTrack: {
    flex: 1,
    height: 2,
    borderRadius: 999,
    backgroundColor: COLORS.mist,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  contentArea: {
    flex: 1,
    justifyContent: "center",
  },
  stepContainer: {
    alignItems: "center",
    gap: 14,
  },
  stepVoiceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    maxWidth: 420,
  },
  stepVoiceStory: {
    flex: 1,
    color: COLORS.muted,
    fontSize: 13,
    lineHeight: 18,
  },
  // Step titles are the voice's questions — the upright display serif, not a
  // 900-weight system font (design.md § Type: serif is what a voice says).
  title: {
    fontFamily: TYPE.serif,
    color: COLORS.cream,
    fontSize: TYPE.statement.fontSize,
    lineHeight: TYPE.statement.lineHeight,
    letterSpacing: LETTER_SPACING.display,
    textAlign: "center",
    maxWidth: 480,
  },
  subtitle: {
    color: COLORS.muted,
    fontSize: FONT_SIZE.caption,
    fontWeight: "600",
    textAlign: "center",
    marginBottom: 8,
  },
  // The interleaf: the letter's own object shape — 28px gold hairline, then a
  // letterspaced micro-label, then the line. No box, no card.
  interleaf: {
    width: "100%",
    maxWidth: 560,
    alignItems: "flex-start",
  },
  interleafRule: {
    width: 28,
    height: 1,
    backgroundColor: COLORS.goldBorder,
    marginBottom: 14,
  },
  interleafLabel: {
    color: COLORS.subtle,
    fontSize: FONT_SIZE.eyebrow,
    fontWeight: "700",
    letterSpacing: LETTER_SPACING.eyebrow,
    textTransform: "uppercase",
    marginBottom: 20,
  },
  input: {
    width: "100%",
    maxWidth: 440,
    minHeight: 52,
    borderRadius: 18,
    borderCurve: "continuous",
    backgroundColor: COLORS.mist,
    borderWidth: 1,
    borderColor: COLORS.mistLine,
    color: COLORS.cream,
    fontSize: 16,
    paddingHorizontal: 16,
  },
  // Choices are quiet rows: a short gold mark, then the words — never a
  // bordered card, chip or pill (design.md § Composition, § Memory).
  arcStack: {
    width: "100%",
    maxWidth: 440,
    gap: 4,
  },
  arcRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
  },
  rowMark: {
    width: 28,
    height: 1,
    backgroundColor: COLORS.mistLine,
  },
  rowMarkActive: {
    backgroundColor: COLORS.gold,
  },
  arcLabel: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: LETTER_SPACING.eyebrow * 0.5,
    textTransform: "uppercase",
  },
  arcLabelActive: {
    color: COLORS.gold,
  },
  suggestionStack: {
    width: "100%",
    maxWidth: 440,
    gap: 4,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 12,
  },
  // Suggestions are candidate answers to the letter — the reader's own words
  // — so they sit in the italic serif, as whisper lines (ux-direction § 9).
  suggestionText: {
    flex: 1,
    fontFamily: TYPE.serifItalic,
    color: COLORS.muted,
    fontSize: 19,
    lineHeight: 26,
  },
  suggestionTextActive: {
    color: COLORS.cream,
  },
  ownRow: {
    marginTop: 8,
  },
  ownInput: {
    minHeight: 48,
    borderRadius: 16,
    borderCurve: "continuous",
    backgroundColor: COLORS.mistSoft,
    borderWidth: 1,
    borderColor: COLORS.mistLine,
    color: COLORS.cream,
    fontSize: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  voicePickerWrap: {
    alignItems: "center",
    gap: 20,
  },
  voiceAvatarWrap: {
    width: 160,
    height: 160,
    alignItems: "center",
    justifyContent: "center",
  },
  voiceAvatarLayer: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    overflow: "hidden",
  },
  voiceAvatar: {
    width: 160,
    height: 160,
    borderRadius: 80,
  },
  voiceStack: {
    width: "100%",
    maxWidth: 440,
    gap: 4,
  },
  voiceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
  },
  voiceLabel: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: LETTER_SPACING.eyebrow * 0.5,
    textTransform: "uppercase",
  },
  voiceLabelActive: {
    color: COLORS.gold,
  },
  privacyRow: {
    marginTop: 10,
    paddingVertical: 6,
  },
  privacyText: {
    color: COLORS.subtle,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  privacyLink: {
    color: COLORS.gold,
  },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 4,
  },
  backButton: {
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 8,
  },
  backDisabled: {
    opacity: 0.4,
  },
  backText: {
    color: COLORS.muted,
    fontSize: FONT_SIZE.body,
    fontWeight: "700",
  },
  backTextDisabled: {
    color: COLORS.subtle,
  },
  nextButton: {
    flex: 1,
    minHeight: 54,
    alignItems: "center",
    justifyContent: "flex-end",
    flexDirection: "row",
    gap: 8,
    paddingRight: 8,
  },
  nextText: {
    color: COLORS.gold,
    fontSize: 16,
    fontWeight: "700",
  },
  finalButton: {
    flex: 1,
  },
  error: {
    color: COLORS.error,
    fontSize: 13,
    textAlign: "center",
    paddingBottom: 4,
  },
  pressed: {
    transform: [{ scale: PRESS_SCALE }],
  },
});
