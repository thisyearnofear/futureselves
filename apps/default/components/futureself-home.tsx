import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAction, useConvex, useMutation } from "convex/react";
import * as Haptics from "expo-haptics";
import {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useAuthActions } from "@convex-dev/auth/react";
import { useRouter } from "expo-router";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type {
  CastMember,
  Choice,
  ChoiceOutcome,
  FirstVoiceCastMember,
  GameState,
  PersonaState,
  VoicePreset,
} from "@/lib/futureself";
import type { ReminderPreferences } from "@/lib/reminder-preferences";
import {
  buildSignalLink,
  formatCastMember,
  getLocalDateKey,
  inferVoicePresetFromSelectedVoice,
} from "@/lib/futureself";
import {
  ChoiceSection,
  DayClose,
  FlareOverlay,
  HeroSection,
  MilestoneOverlay,
  ReceiveSignalSection,
  SessionArc,
  SundayLetter,
  VoiceUnlockOverlay,
  RitualRefinementPrompt,
  TransmissionSection,
  YesterdayMoment,
} from "@/components/futureself-home-sections";
import { FutureselfProfileSheet } from "@/components/futureself-profile-sheet";
import { FutureselfSettingsSheet } from "@/components/futureself-settings-sheet";
import { TransmissionShareCard } from "@/components/transmission-share-card";
import { MemoryReadout } from "@/components/memory-readout";
import { BottomNav } from "@/components/bottom-nav";
import { styles } from "@/components/futureself-home.styles";
import { isSoundArmed, playCue, useRitualSound } from "@/lib/sound";
import { YouSheet } from "@/components/you-sheet";
import { isFirebaseMode, isLocalMode } from "@/lib/ai";
import { generateLocalTransmission } from "@/lib/local-llm";
import {
  answerWord,
  FirebaseInferenceError,
  generateFirebaseTransmission,
  reflectConfessionLocally,
} from "@/lib/firebase-ai";
import { generateAvatarImageBytes } from "@/lib/firebase-image";
import { mendLetter } from "@/lib/letter-mends";
import { useIsAwakened } from "@/lib/revenuecat";
import {
  demoCancelGenerating,
  demoCommitGeneratedTransmission,
  demoRecordChoice,
  demoSaveResponse,
  demoSetGenerating,
  demoStageFreshTransmission,
  exitDemoTimeline,
} from "@/lib/demo-timeline";
import { openInferencePanel } from "@/lib/inference-telemetry";
import {
  GENERATION_TIMEOUT_MS,
  withTimeout,
} from "@/lib/inference-timeout";
import { setTierOverride, useTierOverride } from "@/lib/tier-override";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import { QVAC_MODELS } from "@/hooks/use-qvac-prewarm";

interface FutureselfHomeProps {
  state: GameState;
  dateKey: string;
  reminderPreferences: ReminderPreferences;
  saveReminderPreferences: (preferences: ReminderPreferences) => Promise<void>;
  /** Judge mode: seeded Day-30 store, same screens and same live inference. */
  demoMode?: boolean;
}

const choiceCopy: Record<Choice, string> = {
  toward: "Move toward it",
  steady: "Keep faith",
  release: "Release one thing",
  repair: "Repair a thread",
};

const choiceColors: Record<Choice, string> = {
  toward: "#F7D38B",
  steady: "#AEB6D4",
  release: "#FF9A9A",
  repair: "#A9F7B5",
};

const wordNudges = ["threshold", "brave", "lighter"];
const noteNudges = [
  "I almost did the hard thing today.",
  "There is one conversation I keep replaying.",
  "I want the next version of me to feel less defended.",
];

const actionNudges: Array<{
  label: string;
  choice: Choice;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  {
    label: "Send one honest text",
    choice: "repair",
    icon: "chatbubble-ellipses-outline",
  },
  {
    label: "Open the thing for five minutes",
    choice: "toward",
    icon: "arrow-forward-circle-outline",
  },
  {
    label: "Remove one small drain",
    choice: "release",
    icon: "close-circle-outline",
  },
];

const demoCastOptions: Array<{ castMember: CastMember; label: string }> = [
  { castMember: "future_partner", label: "Future Partner" },
  { castMember: "future_mentor", label: "Future Mentor" },
  { castMember: "alternate_self", label: "Alternate Self" },
  { castMember: "shadow", label: "The Shadow" },
  { castMember: "the_ghost", label: "The Ghost" },
];

const isDebugMode = process.env.EXPO_PUBLIC_DEBUG_MODE === "true";

export function FutureselfHome({
  state,
  dateKey,
  reminderPreferences,
  saveReminderPreferences,
  demoMode = false,
}: FutureselfHomeProps) {
  const router = useRouter();
  const { signOut } = useAuthActions();

  const completeOnboarding = useMutation(api.game.completeOnboarding);
  const saveCheckIn = useMutation(api.game.saveCheckIn);
  const recordChoice = useMutation(api.game.recordChoice);
  const saveTransmissionResponse = useMutation(api.game.saveTransmissionResponse);
  const generateTransmission = useAction(api.game.generateDailyTransmission);
  const generateAvatar = useAction(api.face.generateAvatar);
  const convexClient = useConvex();
  const generateAvatarUploadUrl = useMutation(api.face.generateAvatarUploadUrl);
  const saveClientAvatar = useMutation(api.face.saveClientAvatar);
  // `convex/voicemailNative.ts`. It was `voicemailNative.ts` before, and Convex
  // skips `*.native.ts` (React Native platform suffix) — so the module was never
  // bundled, never deployed, and this call could only ever throw. Renamed rather
  // than deleted because the Day-1 welcome path was the intent.
  const generateWelcomeVoicemail = useAction(
    api.voicemailNative.generateNativeVoicemail,
  );

  // Debug mutations
  const debugReset = useMutation(api.game.debugResetPersona);
  const debugSetState = useMutation(api.game.debugSetGameState);

  // QVAC local-mode hooks (no-op on web, called in handleReceive when local)
  const localMode = useMemo(() => isLocalMode(), []);
  // Firebase mode: server-side AI actions (Anthropic/ElevenLabs/Replicate)
  // are gated off — all inference must route through Firebase AI Logic.
  const firebaseMode = useMemo(() => isFirebaseMode(), []);
  const noServerAI = localMode || firebaseMode;
  // Firebase AI Logic mode: the Awakened entitlement picks the inference
  // lane — free users run PREFER_ON_DEVICE (Nano / cloud-lite fallback),
  // premium runs PREFER_IN_CLOUD on the quality model.
  const isAwakened = useIsAwakened();
  // beginTransmissionGenerationLocal is an authMutation, so useMutation (not
  // useAction) is the correct hook. useAction is for authAction; calling a
  // mutation through it would invoke action-timeout/retry semantics on a
  // synchronous DB write.
  const beginLocalTransmission = useMutation(api.game.beginTransmissionGenerationLocal);
  // attachLocalTransmission is a public authMutation (client-generated text
  // paths — QVAC local and Firebase AI Logic — both attach through it).
  const attachLocalText = useMutation(api.game.attachLocalTransmission);
  // Cleanup for the local stub row if on-device generation throws between
  // beginLocalTransmission and attachLocalText. Without this, an empty
  // "Tuning the signal" row persists and the chamber shows the stub forever.
  const cancelLocalTransmission = useMutation(api.game.cancelLocalTransmission);

  // On-device speech recognition (Parakeet via QVAC). Only active in local mode.
  const onSpeechResult = useCallback((transcribedText: string) => {
    // Take the first word if the model transcribed a full sentence.
    const firstWord = transcribedText.split(/\s+/)[0] ?? transcribedText;
    setWord(firstWord.toLowerCase());
  }, []);
  // One STT hook, backend picked by provider: QVAC Parakeet when a model id
  // is passed (local mode), otherwise OS-level recognition (firebase mode).
  const speech = useSpeechRecognition({
    sttModelId: localMode ? QVAC_MODELS.stt : null,
    osBackend: firebaseMode,
    onResult: onSpeechResult,
  });

  const [word, setWord] = useState(state.todayCheckIn?.word ?? "");
  const [note, setNote] = useState(state.todayCheckIn?.note ?? "");
  const [showDetailInput, setShowDetailInput] = useState(
    Boolean(state.todayCheckIn?.note),
  );
  const ritualSound = useRitualSound();
  const [isReceiving, setIsReceiving] = useState(false);
  const [isSavingResponse, setIsSavingResponse] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<Choice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showFlare, setShowFlare] = useState(false);
  const [flareColor, setFlareColor] = useState("#F7D38B");
  const [debugTapCount, setDebugTapCount] = useState(0);
  const [celebrateNextTransmission, setCelebrateNextTransmission] =
    useState(false);
  const [showMilestone, setShowMilestone] = useState(false);
  const [newlyUnlockedVoice, setNewlyUnlockedVoice] = useState<{
    label: string;
    emotionalRegister: string;
    castMember: string;
  } | null>(null);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const milestoneShownRef = useRef(false);
  const unlockedRef = useRef<Set<string>>(new Set());
  const [showTransmissionArrival, setShowTransmissionArrival] = useState(false);
  // The voice's reply to tonight's word, written while the letter is still
  // being generated (see `answerWord` — a task-routed, short-surface lane).
  const [wordAnswer, setWordAnswer] = useState<{
    line: string;
    source?: string;
  } | null>(null);
  // The `avoiding` confession's privacy receipt: reflected on-device or held
  // local — never sent to cloud (see `reflectConfessionLocally`).
  const [confessionPrivacy, setConfessionPrivacy] = useState<{
    status: "reflected" | "held_local";
    line?: string;
    reason?: string;
  } | null>(null);
  // A failed inference is shown as a failure — never a canned letter filed
  // under the model's name (docs/design.md § The letter).
  const [inferenceError, setInferenceError] =
    useState<FirebaseInferenceError | null>(null);
  // Judge mode / web lane switch: session tier override ("free" | "awakened").
  const tierOverride = useTierOverride();
  // Sentences the letter took back before filing (see `lib/letter-mends.ts`).
  // Session-only on purpose: the archive holds the letter as filed, and a
  // revision is a fact about the moment it arrived.
  const [struckSentences, setStruckSentences] = useState<string[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [showYouSheet, setShowYouSheet] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [showProfileSheet, setShowProfileSheet] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profilePromptDismissed, setProfilePromptDismissed] = useState(false);
  const [forcedCastMember, setForcedCastMember] = useState<CastMember | null>(
    null,
  );
  const [selectedThreadId, setSelectedThreadId] =
    useState<Id<"narrativeThreads"> | null>(null);
  const [yesterdayMomentDismissed, setYesterdayMomentDismissed] = useState(false);
  const [choiceOutcome, setChoiceOutcome] = useState<ChoiceOutcome | null>(
    null,
  );
  const arrivalPulse = useSharedValue(0);
  const arrivalSweep = useSharedValue(-280);
  const welcomeVoicemailTriggered = useRef(false);
  const shareCardRef = useRef<View>(null);

  const persona = state.persona;
  const transmissionCount = state.recentTransmissions.length;
  const hasTransmissionToday = Boolean(state.todayTransmission);
  const isProfileIncomplete = Boolean(
    persona && (!persona.age || !persona.draining.trim() || persona.significantDates.length === 0),
  );
  const shouldShowRefinementPrompt =
    hasTransmissionToday &&
    transmissionCount <= 2 &&
    Boolean(persona);
  const shouldShowProfilePrompt =
    hasTransmissionToday &&
    transmissionCount >= 3 &&
    isProfileIncomplete &&
    !profilePromptDismissed;
  // Progressive disclosure & Focus Mode Enforcement:
  // If today's transmission hasn't arrived, hide most of the UI to focus on the check-in ritual.
  const isFocusMode = !hasTransmissionToday;
  // Lowered from >= 5 to >= 1 so Day-1 users see their streak/divergence/constellation
  // immediately after their first transmission. The early constellation is sparse on purpose
  // — it visualises future capacity rather than current emptiness.
  const shouldShowSystemDepth = !isFocusMode && transmissionCount >= 1;
  const shouldShowStoryDepth = !isFocusMode && transmissionCount >= 3;

  const transmissionArrivalGlow = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + arrivalPulse.value * 0.08 }],
    opacity: 0.24 + arrivalPulse.value * 0.42,
  }));

  const transmissionArrivalCore = useAnimatedStyle(() => ({
    transform: [{ scale: 0.96 + arrivalPulse.value * 0.06 }],
    opacity: 0.3 + arrivalPulse.value * 0.5,
  }));

  const transmissionArrivalSweep = useAnimatedStyle(() => ({
    transform: [{ translateX: arrivalSweep.value }, { rotate: "18deg" }],
    opacity: 0.14 + arrivalPulse.value * 0.18,
  }));

  useEffect(() => {
    if (
      !celebrateNextTransmission ||
      !state.todayTransmission ||
      state.todayTransmission.status === "generating"
    ) {
      return;
    }

    setShowTransmissionArrival(true);
    arrivalPulse.value = 0;
    arrivalSweep.value = -280;
    arrivalPulse.value = withRepeat(
      withTiming(1, {
        duration: 1100,
        easing: Easing.inOut(Easing.quad),
      }),
      2,
      true,
    );

    arrivalSweep.value = withTiming(280, {
      duration: 1450,
      easing: Easing.out(Easing.cubic),
    });

    // The one moment the product may make a sound on arrival (docs/design.md
    // § Sound). Per-act haptics: notification, because this is news, not a tap.
    playCue("arrival");
    if (Platform.OS !== "web") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }

    const timeout = setTimeout(() => {
      setShowTransmissionArrival(false);
      setCelebrateNextTransmission(false);
    }, 1800);

    return () => clearTimeout(timeout);
  }, [
    arrivalPulse,
    arrivalSweep,
    celebrateNextTransmission,
    state.todayTransmission,
  ]);

  // Streak milestone detection
  const streakMilestones = [3, 7, 14, 30, 60, 100];
  const currentStreak = persona?.streak ?? 0;
  const isMilestone = streakMilestones.includes(currentStreak);

  useEffect(() => {
    // Judge mode lands on a seeded Day-30 streak — the milestone overlay would
    // block the chamber on arrival, so it stays quiet there.
    if (isMilestone && hasTransmissionToday && !milestoneShownRef.current && !demoMode) {
      milestoneShownRef.current = true;
      const timer = setTimeout(() => setShowMilestone(true), 600);
      return () => clearTimeout(timer);
    }
  }, [isMilestone, hasTransmissionToday]);

  // Day 1 Welcome Voicemail: auto-trigger a free voicemail after the very first transmission.
  // Guarded by !localMode because the underlying Convex action (voicemailNative.generateNativeVoicemail)
  // calls Anthropic + ElevenLabs server-side and would break the submission's "zero bytes leave the
  // device" thesis. On-device voicemail synthesis is tracked separately; for now, local mode is
  // strictly cloud-free.
  useEffect(() => {
    if (
      !welcomeVoicemailTriggered.current &&
      !noServerAI &&
      hasTransmissionToday &&
      persona &&
      persona.streak === 1 &&
      state.recentTransmissions.length === 1
    ) {
      welcomeVoicemailTriggered.current = true;
      // Fire-and-forget: generate a welcome voicemail in the background
      void generateWelcomeVoicemail({ castMember: "future_self" }).catch((err: unknown) => {
        console.warn("[Day1Voicemail] Could not generate welcome voicemail:", err);
      });
    }
  }, [hasTransmissionToday, persona, state.recentTransmissions.length, generateWelcomeVoicemail, noServerAI]);

  // Voice unlock detection + avatar generation.
  // The Replicate action is gated off in local/firebase mode. In firebase
  // mode avatars are generated client-side through AI Logic image models
  // (Nano Banana) and persisted via the upload + save mutations — Convex
  // is persistence only, not inference.
  const ensureAvatar = useCallback(
    async (castMember: CastMember) => {
      if (!firebaseMode) {
        void generateAvatar({ castMember }).catch(() => {});
        return;
      }
      // Spark-plan guard: `gemini-3.1-flash-image` requires billing, so the
      // avatar lane stays dark unless it is explicitly enabled. Without this
      // the mount effect fires a doomed billable call on every first render.
      if (process.env.EXPO_PUBLIC_ENABLE_AI_AVATARS !== "true") return;
      try {
        const prompt = await convexClient.query(api.face.getAvatarPrompt, {
          castMember,
        });
        if (!prompt) return;
        const image = await generateAvatarImageBytes(prompt);
        if (!image) return;
        const uploadUrl = await generateAvatarUploadUrl();
        const upload = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": image.mimeType },
          body: image.bytes as unknown as BodyInit,
        });
        const { storageId } = (await upload.json()) as {
          storageId: Id<"_storage">;
        };
        await saveClientAvatar({ castMember, storageId, prompt });
      } catch {
        // avatar generation is best-effort — the static webp remains
      }
    },
    [firebaseMode, generateAvatar, convexClient, generateAvatarUploadUrl, saveClientAvatar],
  );

  useEffect(() => {
    if (!state.constellation.length) return;
    const currentUnlocked = new Set(
      state.constellation
        .filter((star) => star.state === "lit" || star.state === "dim")
        .map((star) => star.castMember),
    );
    const prevUnlocked = unlockedRef.current;
    if (prevUnlocked.size === 0) {
      if (firebaseMode || !noServerAI) {
        // First mount: generate avatars for any already-unlocked cast members
        // (e.g., future_self is always lit). Idempotent — skips if exists.
        for (const castMember of currentUnlocked) {
          void ensureAvatar(castMember as CastMember);
        }
      }
    } else {
      const newlyUnlocked = [...currentUnlocked].filter((v) => !prevUnlocked.has(v));
      if (newlyUnlocked.length > 0 && hasTransmissionToday) {
        const voice = state.constellation.find((s) => s.castMember === newlyUnlocked[0]);
        if (voice) {
          setNewlyUnlockedVoice({
            label: voice.label,
            emotionalRegister: voice.emotionalRegister,
            castMember: voice.castMember,
          });
          // The third and last cue: one held note when a voice opens. A bell,
          // not a fanfare (`docs/design.md` § Sound).
          playCue("unlock");
        }
        if (firebaseMode || !noServerAI) {
          // Fire-and-forget avatar generation for newly unlocked cast members
          for (const castMember of newlyUnlocked) {
            void ensureAvatar(castMember as CastMember);
          }
        }
      }
    }
    unlockedRef.current = currentUnlocked;
  }, [state.constellation, hasTransmissionToday, ensureAvatar, noServerAI, firebaseMode]);

  const handleShare = useCallback(async () => {
    if (!state.todayTransmission || !persona) return;
    const t = state.todayTransmission;
    const teaser = t.text.length > 160 ? `${t.text.slice(0, 157)}...` : t.text;
    const castLabel = formatCastMember(t.castMember);
    const signalLink = buildSignalLink({
      type: "transmission",
      cast: t.castMember,
      from: persona.name,
      streak: persona.streak,
      quote: teaser,
    });
    const shareText = [
      `"${teaser}"`,
      ``,
      `— ${castLabel}, Day ${persona.streak}`,
      ``,
      `My future self left me a voice message today. Hear from yours:`,
      signalLink,
    ].join("\n");

    if (Platform.OS !== "web" && shareCardRef.current) {
      // Native: capture the styled card as an image and share it
      try {
        const { captureRef } = await import("react-native-view-shot");
        const uri = await captureRef(shareCardRef, {
          format: "png",
          quality: 1,
          result: "tmpfile",
        });
        const { Share: RNShare } = await import("react-native");
        await RNShare.share({
          url: uri,
          message: shareText,
          title: `${castLabel} — Future Selves`,
        });
        setShareStatus("Shared");
      } catch {
        // Fallback to text-only if capture fails
        const { Share: RNShare } = await import("react-native");
        try {
          await RNShare.share({ message: shareText, title: `${castLabel} — Future Selves` });
          setShareStatus("Shared");
        } catch {
          setShareStatus(null);
        }
      }
    } else if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${castLabel} — Future Selves`,
          text: shareText,
        });
        setShareStatus("Shared");
      } catch {
        setShareStatus(null);
      }
    } else if (Platform.OS === "web") {
      try {
        await navigator.clipboard.writeText(shareText);
        setShareStatus("Copied to clipboard");
      } catch {
        setShareStatus("Could not share");
      }
    }
    if (shareStatus) setTimeout(() => setShareStatus(null), 2500);
  }, [state.todayTransmission, persona, shareStatus]);

  const handleShareMilestone = useCallback(async () => {
    const signalLink = buildSignalLink({
      type: "milestone",
      from: persona?.name,
      streak: currentStreak,
    });
    const shareText = `${currentStreak} days on the line. The line remembers all of it.\n\n${signalLink}`;
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "Future Selves Streak", text: shareText });
      } catch {
        /* cancelled */
      }
    } else if (Platform.OS === "web") {
      try { await navigator.clipboard.writeText(shareText); } catch { /* noop */ }
    } else {
      const { Share: RNShare } = await import("react-native");
      try { await RNShare.share({ message: shareText }); } catch { /* cancelled */ }
    }
  }, [currentStreak, persona?.name]);

  const handleShareVoiceUnlock = useCallback(async (voiceLabel: string, voiceCastMember?: string) => {
    const signalLink = buildSignalLink({
      type: "unlock",
      cast: voiceCastMember,
      from: persona?.name,
      streak: persona?.streak,
    });
    const shareText = `A new voice arrived on the line: ${voiceLabel}.\n\n${signalLink}`;
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.share) {
      try { await navigator.share({ title: "Future Selves — New Voice", text: shareText }); } catch { /* cancelled */ }
    } else if (Platform.OS === "web") {
      try { await navigator.clipboard.writeText(shareText); } catch { /* noop */ }
    } else {
      const { Share: RNShare } = await import("react-native");
      try { await RNShare.share({ message: shareText }); } catch { /* cancelled */ }
    }
  }, [persona?.name, persona?.streak]);

  async function handleSaveSettings(preferences: {
    timeline: PersonaState["timeline"];
    archetype: PersonaState["archetype"];
    firstVoice: FirstVoiceCastMember;
    voicePreset: VoicePreset;
    futureChildOptIn: boolean;
    reminderEnabled: boolean;
    reminderHour: number;
  }) {
    if (!persona) return;
    setError(null);

    try {
      setIsSavingSettings(true);
      await completeOnboarding({
        dateKey: getLocalDateKey(),
        name: persona.name,
        age: persona.age,
        city: persona.city,
        currentChapter: persona.currentChapter,
        primaryArc: persona.primaryArc,
        miraculousYear: persona.miraculousYear,
        avoiding: persona.avoiding,
        afraidWontHappen: persona.afraidWontHappen,
        draining: persona.draining,
        timeline: preferences.timeline,
        archetype: preferences.archetype,
        firstVoice: preferences.firstVoice,
        voicePreset: preferences.voicePreset,
        futureChildOptIn: preferences.futureChildOptIn,
        significantDates: persona.significantDates,
      });
      await saveReminderPreferences({
        enabled: preferences.reminderEnabled,
        hour: preferences.reminderHour,
        minute: reminderPreferences.minute,
      });
      if (Platform.OS !== "web") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      setShowSettings(false);
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "Could not save your ritual settings just now.";
      setError(message);
    } finally {
      setIsSavingSettings(false);
    }
  }

  async function handleSignOutFromSettings() {
    setShowSettings(false);
    await signOut();
  }

  async function handleSaveProfile(values: {
    age?: string;
    afraidWontHappen?: string;
    draining: string;
    significantDates: Array<string>;
    skinTone?: string;
    hairStyle?: string;
    distinguishing?: string;
  }) {
    if (!persona) return;
    setError(null);

    try {
      setIsSavingProfile(true);
      await completeOnboarding({
        dateKey: getLocalDateKey(),
        name: persona.name,
        age: values.age,
        city: persona.city,
        currentChapter: persona.currentChapter,
        primaryArc: persona.primaryArc,
        miraculousYear: persona.miraculousYear,
        avoiding: persona.avoiding,
        afraidWontHappen: values.afraidWontHappen ?? persona.afraidWontHappen,
        draining: values.draining,
        timeline: persona.timeline,
        archetype: persona.archetype,
        firstVoice: persona.firstVoice as FirstVoiceCastMember,
        voicePreset: inferVoicePresetFromSelectedVoice(persona.selectedVoiceName),
        futureChildOptIn: persona.futureChildOptIn,
        significantDates: values.significantDates,
        skinTone: values.skinTone,
        hairStyle: values.hairStyle,
        distinguishing: values.distinguishing,
      });
      setProfilePromptDismissed(true);
      setShowProfileSheet(false);
      if (Platform.OS !== "web") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "Could not save your profile just now.";
      setError(message);
    } finally {
      setIsSavingProfile(false);
    }
  }

  useEffect(() => {
    if (state.openThreads.length === 0) {
      setSelectedThreadId(null);
      return;
    }

    setSelectedThreadId((current) => {
      if (
        current &&
        state.openThreads.some((thread) => thread.id === current)
      ) {
        return current;
      }
      return state.openThreads[0]?.id ?? null;
    });
  }, [state.openThreads]);

  /**
   * The ceremony's exit is a clock, not a hope. Every lane the letter can
   * take is one promise with no timeout of its own, and a promise that never
   * settles used to leave the reader in a room that went quiet forever. The
   * deadline rejects into the same failure surface as every other honest
   * failure — the Firebase form carries the lane log with it. A letter that
   * lands after the deadline is still filed by the underlying promise: late
   * mail is mail, and the mutations are idempotent.
   */
  function generationTimeoutError(): Error {
    const message =
      "Nothing came back within ninety seconds of asking, so the wait was ended rather than left open";
    return isFirebaseMode()
      ? new FirebaseInferenceError(message, "transmission")
      : new Error(message);
  }

  /**
   * Generate today's transmission.
   *
   * `word` is optional on purpose. The check-in word is the seed for a *day*
   * — but the first letter should not wait for one. Lifeline opens with a
   * message already waiting ("Hello? Is this thing working?"); RevenueCat's
   * data says onboarding is where ~50% of trial starts happen. A new user who
   * finishes onboarding and lands on an empty chamber has seen no product yet.
   * So the first letter generates itself, seeded by the onboarding answers.
   */
  async function runTransmission(options: { word?: string; note?: string }) {
    const trimmedWord = options.word?.trim() ?? "";
    setError(null);
    setInferenceError(null);
    setChoiceOutcome(null);
    // A new letter means a new answer to wait for; never show last night's.
    setWordAnswer(null);
    setCelebrateNextTransmission(true);
    setIsReceiving(true);
    // Track the local stub so we can clean it up if the on-device LLM
    // throws between beginLocalTransmission and attachLocalText.
    let startedLocalStub: Id<"transmissions"> | null = null;
    const castMember = forcedCastMember ?? "future_self";
    try {
      setStruckSentences([]);
      // Judge mode writes to the demo store — the letter itself still comes
      // from the real Firebase AI Logic path below.
      if (demoMode) {
        demoSetGenerating(
          castMember,
          trimmedWord || state.todayCheckIn?.word || "threshold",
          options.note?.trim() || undefined,
        );
      } else if (trimmedWord) {
        await saveCheckIn({
          dateKey,
          word: trimmedWord,
          note: options.note?.trim() || undefined,
        });
      }
      // Answer the day's word now, in parallel with the letter, so the wait has
      // something true and immediate in it. The word may be the one just typed
      // or the one onboarding seeded — the hero already tells the reader the
      // line is answering it, so the line has to answer it. Deliberately not
      // awaited: this must never delay or fail the letter.
      const wordForAnswer =
        trimmedWord || (state.todayCheckIn?.word ?? "").trim();
      if (wordForAnswer && isFirebaseMode()) {
        void answerWord({
          word: wordForAnswer,
          note: options.note?.trim() || undefined,
          premium: isAwakened,
        })
          .then((answer) => {
            if (answer) setWordAnswer(answer);
          })
          .catch(() => {
            // Silence is correct here — the letter is the thing being made.
          });
      }
      // The `avoiding` confession is reflected strictly on-device — never
      // sent to cloud. The receipt reports which of the two honest outcomes
      // happened: a reflection written here, or the confession held local.
      if (isFirebaseMode() && state.persona?.avoiding?.trim()) {
        void reflectConfessionLocally(state.persona.avoiding)
          .then((result) => setConfessionPrivacy(result))
          .catch(() => {
            // The confession lane must never surface as an error — it was
            // already held local by definition of not being attempted.
          });
      }
      const liveContext = (() => {
        const base = buildLocalGenerationContext(state);
        if (!trimmedWord && !options.note?.trim()) return base;
        return {
          ...base,
          checkIn: {
            word: trimmedWord || base.checkIn?.word || "threshold",
            note: options.note?.trim() || base.checkIn?.note,
          },
        };
      })();
      if (demoMode && state.persona) {
        const generated = await withTimeout(
          generateFirebaseTransmission({
            personaId: state.persona.id,
            castMember,
            context: liveContext,
            localNow: new Date().toLocaleString(),
            premium: isAwakened,
          }),
          GENERATION_TIMEOUT_MS,
          generationTimeoutError,
        );
        const mended = mendLetter(generated.text);
        setStruckSentences(mended.struck);
        demoCommitGeneratedTransmission(
          {
            title: generated.title,
            text: mended.text,
            actionPrompt: generated.actionPrompt,
            cliffhanger: generated.cliffhanger,
            inferenceSource:
              "inferenceSource" in generated &&
              typeof generated.inferenceSource === "string"
                ? generated.inferenceSource
                : null,
          },
          castMember,
        );
      } else if (
        !demoMode &&
        (isLocalMode() || isFirebaseMode()) &&
        state.persona
      ) {
        // Client-side path: generate text on-device (QVAC) or through
        // Firebase AI Logic's hybrid lane, attach via public authMutation.
        startedLocalStub = await withTimeout(
          beginLocalTransmission({
            dateKey,
            castMember: forcedCastMember ?? "future_self",
          }),
          GENERATION_TIMEOUT_MS,
          generationTimeoutError,
        );
        const generated = await withTimeout(
          isFirebaseMode()
            ? generateFirebaseTransmission({
                personaId: state.persona.id,
                castMember: forcedCastMember ?? "future_self",
                context: liveContext,
                localNow: new Date().toLocaleString(),
                premium: isAwakened,
              })
            : generateLocalTransmission({
                personaId: state.persona.id,
                modelId: "LLAMA_3_2_1B_INST_Q4_0",
                castMember: forcedCastMember ?? "future_self",
                context: buildLocalGenerationContext(state),
                localNow: new Date().toLocaleString(),
              }),
          GENERATION_TIMEOUT_MS,
          generationTimeoutError,
        );
        // A letter may be repaired before it is filed — a machine breaking
        // register, a letter that runs past the read budget. A repair the
        // reader cannot see is a rewrite, so the struck sentences are kept and
        // shown beside the letter in gold.
        const mended = mendLetter(generated.text);
        setStruckSentences(mended.struck);
        await withTimeout(
          attachLocalText({
            transmissionId: startedLocalStub as any,
            title: generated.title,
            text: mended.text,
            actionPrompt: generated.actionPrompt,
            cliffhanger: generated.cliffhanger,
            inferenceSource:
              "inferenceSource" in generated &&
              typeof generated.inferenceSource === "string"
                ? generated.inferenceSource
                : undefined,
          }),
          GENERATION_TIMEOUT_MS,
          generationTimeoutError,
        );
      } else {
        // Cloud path: existing Convex action.
        await withTimeout(
          generateTransmission({
            dateKey,
            localNow: new Date().toLocaleString(),
            forcedCastMember: forcedCastMember ?? undefined,
          }),
          GENERATION_TIMEOUT_MS,
          generationTimeoutError,
        );
      }
      setForcedCastMember(null);
    } catch (caughtError) {
      // If the local path created a stub row but failed before attach,
      // delete it so the chamber doesn't show a permanent "Tuning the signal"
      // placeholder. Best-effort: a failed cleanup doesn't replace the original
      // error surfacing below.
      if (startedLocalStub) {
        try {
          await cancelLocalTransmission({ transmissionId: startedLocalStub });
        } catch {
          // Swallow — the user-facing error from caughtError is the real signal.
        }
      }
      if (demoMode) {
        demoCancelGenerating();
      }
      setCelebrateNextTransmission(false);
      // An inference failure is shown as a failure — with retry and the live
      // lane log — never as a template quietly filed under the model's name.
      if (caughtError instanceof FirebaseInferenceError) {
        setInferenceError(caughtError);
      }
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not receive today's transmission.",
      );
    } finally {
      setIsReceiving(false);
    }
  }

  /** Manual path: the chamber requires a seed word before it will commit. */
  async function handleReceive() {
    const trimmedWord = word.trim();
    if (!trimmedWord) {
      setError("Give today one word first. It becomes the seed for your transmission.");
      return;
    }
    await runTransmission({ word: trimmedWord, note });
  }

  // The day's first act is an act.
  //
  // This used to generate the first letter unasked, because a new reader
  // landing on an empty chamber had seen no product yet. That reason is gone:
  // onboarding now opens *with* a letter (pass 9), so the artefact is on screen
  // before the ritual begins. What the auto-letter actually cost was the one
  // thing the product is about — giving the day a word — and with it the answer
  // that now comes back before the letter does (pass 17).
  //
  // The chamber is therefore where a first day begins. Onboarding already
  // seeded a word, so the act costs one tap rather than a decision.
  const seededWordRef = useRef(false);
  useEffect(() => {
    if (seededWordRef.current) return;
    const seeded = state.todayCheckIn?.word?.trim();
    if (!seeded) return;
    seededWordRef.current = true;
    setWord((current) => current.trim() || seeded);
  }, [state.todayCheckIn?.word]);

  async function handleSaveTransmissionResponse(payload: {
    reaction?: "landed" | "not_quite" | "did_it" | "keep_close";
    replyNote?: string;
  }) {
    if (!state.todayTransmission) return;

    try {
      setIsSavingResponse(true);
      if (demoMode) {
        demoSaveResponse({
          reaction: payload.reaction,
          replyNote: payload.replyNote?.trim() || undefined,
        });
      } else {
        await saveTransmissionResponse({
          transmissionId: state.todayTransmission.id as Id<"transmissions">,
          dateKey,
          reaction: payload.reaction,
          replyNote: payload.replyNote?.trim() || undefined,
        });
      }
      if (Platform.OS !== "web") {
        if (payload.reaction === "did_it" || payload.reaction === "keep_close") {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        } else {
          void Haptics.selectionAsync();
        }
      }
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "Could not save your note back just now.";
      setError(message);
    } finally {
      setIsSavingResponse(false);
    }
  }

  const yesterdayTransmission = state.recentTransmissions[0];
  // A yesterday written today is not yesterday.
  //
  // Observed on a brand-new account: the home screen opened on "YESTERDAY — did
  // you follow through?" about a letter the reader had never seen, and the
  // chamber only appeared once that prompt was dismissed. Whatever files a
  // first letter under a different dateKey than the one this screen asks for,
  // the account cannot have a yesterday on its first day — so the prompt is
  // gated on the transmission having actually been written on an earlier local
  // day, not merely carrying an earlier key.
  const yesterdayWrittenEarlier = yesterdayTransmission
    ? getLocalDateKey(new Date(yesterdayTransmission.createdAt)) !== dateKey
    : false;
  const showYesterdayMoment =
    !state.todayTransmission &&
    !yesterdayMomentDismissed &&
    yesterdayWrittenEarlier &&
    state.yesterdayAccountability?.actionPrompt &&
    yesterdayTransmission?.id &&
    !yesterdayTransmission.response?.reaction;

  async function handleYesterdayResponse(reaction: "did_it" | "not_quite" | "keep_close") {
    if (!yesterdayTransmission?.id) return;
    // The demo store only models "today" as writable — archive letters keep
    // their seeded responses, so the moment just dismisses in judge mode.
    if (demoMode) {
      setYesterdayMomentDismissed(true);
      return;
    }
    try {
      setIsSavingResponse(true);
      await saveTransmissionResponse({
        transmissionId: yesterdayTransmission.id as Id<"transmissions">,
        dateKey: yesterdayTransmission.dateKey,
        reaction,
      });
      setYesterdayMomentDismissed(true);
      if (Platform.OS !== "web") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch {
      setYesterdayMomentDismissed(true);
    } finally {
      setIsSavingResponse(false);
    }
  }

  async function handleChoice(choice: Choice) {
    if (!state.todayTransmission) return;

    const requiresThreadTarget =
      (choice === "repair" || choice === "release") &&
      state.openThreads.length > 0;

    if (requiresThreadTarget && !selectedThreadId) {
      setError("Choose a thread to aim that move at.");
      return;
    }

    setSelectedChoice(choice);
    setFlareColor(choiceColors[choice]);
    setShowFlare(true);
    setError(null);

    try {
      const outcome = demoMode
        ? demoRecordChoice(choice)
        : (
            await recordChoice({
              dateKey,
              choice,
              prompt: state.todayTransmission.actionPrompt,
              targetThreadId: selectedThreadId ?? undefined,
            })
          ).outcome;
      setChoiceOutcome(outcome);
      // Weight, not reward: a low thud and an impact haptic on commit. Selection
      // haptics stay reserved for scrolling between options.
      playCue("commit");
      if (Platform.OS !== "web") await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setTimeout(() => setShowFlare(false), 2000);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not log choice.",
      );
      setShowFlare(false);
    }
  }

  async function stageDemoCastMember(castMember: CastMember) {
    if (!isDebugMode) return;
    setError(null);
    setForcedCastMember(castMember);
    await debugSetState({ clearToday: true });
    if (Platform.OS === "web") {
      window.alert(
        `Demo voice locked: ${formatCastMember(castMember)}. Today's transmission was cleared so you can receive it now.`,
      );
    }
  }

  function openDemoVoiceMenu() {
    if (!isDebugMode) return;
    if (Platform.OS === "web") {
      const cmd = window.prompt(
        "DEBUG voice: partner | mentor | alternate | shadow | ghost | unlock",
      );
      if (cmd === "partner") void stageDemoCastMember("future_partner");
      if (cmd === "mentor") void stageDemoCastMember("future_mentor");
      if (cmd === "alternate") void stageDemoCastMember("alternate_self");
      if (cmd === "shadow") void stageDemoCastMember("shadow");
      if (cmd === "ghost") void stageDemoCastMember("the_ghost");
      if (cmd === "unlock") setForcedCastMember(null);
      return;
    }

    Alert.alert(
      "Demo Voices",
      "Lock the next transmission to a showcase voice",
      [
        ...demoCastOptions.map((option) => ({
          text: option.label,
          onPress: () => void stageDemoCastMember(option.castMember),
        })),
        ...(forcedCastMember
          ? [
              {
                text: "Release Demo Lock",
                onPress: () => setForcedCastMember(null),
              },
            ]
          : []),
        { text: "Cancel", style: "cancel" },
      ],
    );
  }

  function handleDebugTap() {
    if (!isDebugMode) return;
    const newCount = debugTapCount + 1;
    if (newCount >= 3) {
      setDebugTapCount(0);
      if (Platform.OS === "web") {
        const cmd = window.prompt(
          "DEBUG: reset | streak | shadow | clear | voices",
        );
        if (cmd === "reset") debugReset();
        if (cmd === "streak") debugSetState({ streak: 30 });
        if (cmd === "shadow") debugSetState({ divergence: 6 });
        if (cmd === "clear") debugSetState({ clearToday: true });
        if (cmd === "voices") openDemoVoiceMenu();
      } else {
        Alert.alert("Debug Menu", "Stage the demo recording", [
          { text: "Reset Persona", onPress: () => debugReset() },
          {
            text: "Force 30-Day Streak",
            onPress: () => debugSetState({ streak: 30 }),
          },
          {
            text: "Force Shadow Mode",
            onPress: () => debugSetState({ divergence: 6 }),
          },
          {
            text: "Stage Demo Voice",
            onPress: openDemoVoiceMenu,
          },
          {
            text: "Clear Today",
            onPress: () => debugSetState({ clearToday: true }),
          },
          { text: "Cancel", style: "cancel" },
        ]);
      }
    } else {
      setDebugTapCount(newCount);
      setTimeout(() => setDebugTapCount(0), 2000);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      {/* Memory readout chip — only visible on native + local mode */}
      <MemoryReadout />
      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
      >
        {/*
          Judge mode chrome: a quiet bar naming the preview, switching the
          inference lane exactly as a real tier switch would (the entitlement
          IS the inference mode), and one tap back to a live chamber.
        */}
        {demoMode ? (
          <View style={styles.judgeBar}>
            <View style={styles.judgeBarHeader}>
              <Text style={styles.judgeBarTitle}>Day 30 preview</Text>
              <View style={styles.judgeBarSegment}>
                {(["free", "awakened"] as const).map((tier) => {
                  const active = (tierOverride ?? "free") === tier;
                  return (
                    <Pressable
                      key={tier}
                      onPress={() => setTierOverride(tier)}
                      style={[
                        styles.judgeBarSegmentButton,
                        active && styles.judgeBarSegmentActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.judgeBarSegmentText,
                          active && styles.judgeBarSegmentTextActive,
                        ]}
                      >
                        {tier === "free" ? "Free · Device first" : "Awakened · Cloud first"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={styles.judgeBarRow}>
              <Pressable
                onPress={demoStageFreshTransmission}
                style={styles.judgeBarButton}
              >
                <Ionicons name="create-outline" size={14} color="#BFC6DE" />
                <Text style={styles.judgeBarButtonText}>Write live letter</Text>
              </Pressable>
              <Pressable
                onPress={openInferencePanel}
                style={styles.judgeBarButton}
              >
                <Ionicons name="pulse-outline" size={14} color="#BFC6DE" />
                <Text style={styles.judgeBarButtonText}>Inference log</Text>
              </Pressable>
              <Pressable
                onPress={exitDemoTimeline}
                style={styles.judgeBarButton}
              >
                <Ionicons name="exit-outline" size={14} color="#BFC6DE" />
                <Text style={styles.judgeBarButtonText}>Exit</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <HeroSection
          divergenceScore={persona?.timelineDivergenceScore ?? 0}
          forcedCastMember={forcedCastMember}
          isDebugMode={isDebugMode}
          onDebugTap={handleDebugTap}
          onOpenSettings={() => setShowYouSheet(true)}
          onOpenVoicemail={() => router.push("/voicemail" as any)}
          showVoicemail={!firebaseMode}
          persona={persona}
          todayCastMember={state.todayTransmission?.castMember ?? null}
          todayWord={state.todayCheckIn?.word ?? null}
          isFirstRun={state.recentTransmissions.length === 0}
        />

        {/*
          The Sunday letter sits above the day, not below it: the week is the
          frame the day is read in (docs/ux-direction.md pass 13). It renders
          only while its own week is the current week, so it visits and leaves.
        */}
        {/*
          The act in progress takes the stage (docs/design.md § Progressive
          disclosure): while the ceremony runs — word committed, letter being
          written — the periphery recedes entirely. No weekly letter, no arc,
          nothing competing with the seal.
        */}
        {state.currentSynthesis && !isReceiving ? (
          <SundayLetter
            dateKey={dateKey}
            synthesis={state.currentSynthesis}
            transmissions={state.recentTransmissions}
          />
        ) : null}

        {!isReceiving ? (
          <SessionArc
            hasCheckIn={Boolean(state.todayCheckIn)}
            hasChoice={Boolean(state.todayChoice ?? null)}
            hasTransmission={hasTransmissionToday}
          />
        ) : null}

        {/*
          A failed generation states itself plainly: which lane was asked,
          why nothing arrived, retry and the log. The letter never silently
          substitutes a canned template for AI output.
        */}
        {inferenceError ? (
          <View style={styles.inferenceErrorCard}>
            <Text style={styles.inferenceErrorTitle}>
              The line could not write just now
            </Text>
            <Text style={styles.inferenceErrorBody}>
              {inferenceError.message} — no letter was filed, so nothing below
              pretends to be the model's words.
            </Text>
            {/* Attestation failures are environmental, not a broken build:
                reCAPTCHA Enterprise scores the browser, and automation or
                datacenter egress reads as bot traffic. A judge hitting this
                in a scored environment needs the fact and the door that is
                still open — not a raw Firebase string. */}
            {/attestation|app ?check/i.test(inferenceError.message) ? (
              <Text style={styles.inferenceErrorBody}>
                This browser could not prove it is a real browser — automation
                and proxied networks are often turned away. Ordinary desktop
                Chrome passes; the archived letters below carry their lane
                receipts either way.
              </Text>
            ) : null}
            <View style={styles.inferenceErrorActions}>
              <Pressable
                onPress={() => void handleReceive()}
                style={styles.judgeBarButton}
              >
                <Ionicons name="refresh-outline" size={14} color="#BFC6DE" />
                <Text style={styles.judgeBarButtonText}>Try again</Text>
              </Pressable>
              <Pressable
                onPress={openInferencePanel}
                style={styles.judgeBarButton}
              >
                <Ionicons name="pulse-outline" size={14} color="#BFC6DE" />
                <Text style={styles.judgeBarButtonText}>
                  Inspect inference log
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {state.todayTransmission ? (
          <TransmissionSection
            confessionPrivacy={confessionPrivacy}
            isSavingResponse={isSavingResponse}
            onSaveResponse={handleSaveTransmissionResponse}
            onShare={handleShare}
            shareStatus={shareStatus}
            showTransmissionArrival={showTransmissionArrival}
            transmission={state.todayTransmission}
            struck={struckSentences}
            wordAnswer={wordAnswer}
            yesterdayAccountability={state.yesterdayAccountability}
            transmissionArrivalCoreStyle={transmissionArrivalCore}
            transmissionArrivalGlowStyle={transmissionArrivalGlow}
            transmissionArrivalSweepStyle={transmissionArrivalSweep}
          />
        ) : showYesterdayMoment ? (
          <YesterdayMoment
            actionPrompt={state.yesterdayAccountability!.actionPrompt}
            isResponding={isSavingResponse}
            onDismiss={() => setYesterdayMomentDismissed(true)}
            onRespond={handleYesterdayResponse}
          />
        ) : (
          <ReceiveSignalSection
            isReceiving={isReceiving}
            note={note}
            noteNudges={noteNudges}
            onNoteChange={setNote}
            onReceive={handleReceive}
            onToggleDetail={() => setShowDetailInput((current) => !current)}
            onWordChange={setWord}
            showDetailInput={showDetailInput}
            word={word}
            wordNudges={wordNudges}
            yesterdayCliffhanger={state.recentTransmissions[0]?.cliffhanger}
            onSpeakWord={speech.isAvailable ? (w) => setWord(w.toLowerCase()) : undefined}
            isSpeaking={speech.isRecording || speech.isTranscribing}
            onStartSpeak={speech.isAvailable ? speech.startRecording : undefined}
            onStopSpeak={speech.isAvailable ? speech.stopRecording : undefined}
            speakDuration={speech.durationSeconds}
          />
        )}

        {state.todayTransmission ? (
          <ChoiceSection
            actionNudges={actionNudges}
            choiceCopy={choiceCopy}
            choiceOutcome={choiceOutcome}
            divergenceScore={persona?.timelineDivergenceScore ?? 0}
            onChoice={handleChoice}
            onSelectThread={setSelectedThreadId}
            openThreads={state.openThreads}
            selectedChoice={selectedChoice ?? state.todayChoice ?? null}
            selectedThreadId={selectedThreadId}
            shouldShowStoryDepth={shouldShowStoryDepth}
            shouldShowSystemDepth={shouldShowSystemDepth}
            transmission={state.todayTransmission}
          />
        ) : null}

        {/*
          The day closes here, in the voice (docs/craft-pass.md pass 9).

          Gated on `todayChoice`, not on the local `choiceOutcome`: the move is
          the fact, the outcome prose is client state. Reading it from the state
          query means the close survives a reload instead of the page quietly
          asking the user to answer the same question again.
        */}
        {/*
          Nudges live above the close: they are acts still on the day, so they
          render while the day is open — never beneath the last line, which
          belongs to the voice (docs/convergence-plan.md Phase 3).
        */}
        {shouldShowRefinementPrompt ? (
          <RitualRefinementPrompt onOpenSettings={() => setShowSettings(true)} />
        ) : null}

        {shouldShowProfilePrompt ? (
          <RitualRefinementPrompt
            body="A few extra details make later transmissions feel more grounded. Add what's draining you, the future you almost don't let yourself want, plus one date worth remembering."
            buttonLabel="Complete your profile"
            onOpenSettings={() => setShowProfileSheet(true)}
            title="Ready to deepen the line?"
          />
        ) : null}

        {state.todayTransmission && (state.todayChoice ?? null) ? (
          <DayClose
            keptNote={state.todayTransmission.response?.replyNote ?? null}
            isSaving={isSavingResponse}
            onSaveNote={(note) =>
              handleSaveTransmissionResponse({
                // Send the reaction back so a partial save can never erase it
                // (the mutation now only writes fields it is handed).
                reaction: state.todayTransmission?.response?.reaction,
                replyNote: note,
              })
            }
          />
        ) : null}

        {/*
          Everything that used to follow the close is gone from Today
          (docs/ux-direction.md pass 10, "one act"). The constellation map, the
          divergence gauge, the next unlock, the open threads and the pinned
          letters were a second and third copy of surfaces that already exist as
          tabs: `/constellation` owns the voices, the pattern and the threads;
          `/archive` owns the week and the letters. The weekly reflection moved
          with them, control included (`hooks/use-weekly-synthesis.ts`).

          What is left on Today is the whole job of the screen: one word, one
          letter, one move, and the day closing. Nothing below the close competes
          with it, which is the point — a finished day should look finished.
        */}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <MilestoneOverlay
        currentStreak={currentStreak}
        onDismiss={() => setShowMilestone(false)}
        onShare={handleShareMilestone}
        visible={showMilestone}
      />
      <VoiceUnlockOverlay
        voice={newlyUnlockedVoice}
        onDismiss={() => setNewlyUnlockedVoice(null)}
        onShare={(voiceLabel) => handleShareVoiceUnlock(voiceLabel, newlyUnlockedVoice?.castMember)}
      />
      <FlareOverlay flareColor={flareColor} visible={showFlare} />
      <YouSheet
        onClose={() => setShowYouSheet(false)}
        onOpenMemory={() => router.push("/memory")}
        onOpenSettings={() => setShowSettings(true)}
        persona={persona}
        visible={showYouSheet}
      />
      <FutureselfSettingsSheet
        error={error}
        isSaving={isSavingSettings}
        onClose={() => {
          setShowSettings(false);
          setError(null);
        }}
        onSave={handleSaveSettings}
        onSignOut={handleSignOutFromSettings}
        persona={persona}
        reminderPreferences={reminderPreferences}
        soundArmed={isSoundArmed()}
        soundEnabled={ritualSound.enabled}
        onToggleSound={ritualSound.setEnabled}
        visible={showSettings}
      />
      <FutureselfProfileSheet
        error={error}
        isSaving={isSavingProfile}
        onClose={() => {
          setShowProfileSheet(false);
          setProfilePromptDismissed(true);
          setError(null);
        }}
        onSave={handleSaveProfile}
        persona={persona}
        visible={showProfileSheet}
      />

      {/* Off-screen share card for native image capture */}
      {state.todayTransmission && persona && Platform.OS !== "web" ? (
        <View style={{ position: "absolute", left: -9999, top: -9999 }}>
          <TransmissionShareCard
            ref={shareCardRef}
            text={state.todayTransmission.text}
            castMember={state.todayTransmission.castMember}
            streak={persona.streak}
            title={state.todayTransmission.title}
          />
        </View>
      ) : null}

      <BottomNav />
    </View>
  );
}

/**
 * Build the LLM generation context for the local QVAC path.
 * Mirrors the shape used by `packages/backend/convex/game.transmission.ts`
 * but reads from the React `GameState` instead of running a Convex query.
 */
function buildLocalGenerationContext(state: GameState) {
  const persona = state.persona!;
  const checkInWord = state.todayCheckIn?.word;
  const checkInNote = state.todayCheckIn?.note;
  return {
    persona: {
      name: persona.name,
      city: persona.city,
      currentChapter: persona.currentChapter,
      primaryArc: persona.primaryArc,
      miraculousYear: persona.miraculousYear,
      avoiding: persona.avoiding,
      afraidWontHappen: persona.afraidWontHappen,
      draining: persona.draining,
      streak: persona.streak,
      timelineDivergenceScore: persona.timelineDivergenceScore,
      towardCount: persona.towardCount,
      steadyCount: persona.steadyCount,
      releaseCount: persona.releaseCount,
      repairCount: persona.repairCount,
      selectedVoiceName: persona.selectedVoiceName,
      selectedVoiceDescription: persona.selectedVoiceDescription,
    },
    checkIn:
      checkInWord !== undefined ? { word: checkInWord, note: checkInNote } : null,
    recentTransmissions: state.recentTransmissions.slice(0, 5).map((t) => ({
      dateKey: t.dateKey,
      title: t.title,
      cliffhanger: t.cliffhanger,
      actionPrompt: t.actionPrompt,
      responseReaction: t.response?.reaction,
    })),
    recentChoices: ((state as unknown as { recentChoices?: Array<{ choice: Choice }> }).recentChoices ?? [])
      .slice(0, 10)
      .map((c) => ({
        dateKey: tDateKeyFallback(c),
        choice: c.choice,
        prompt: "",
      })),
    recentResponses: state.recentTransmissions.slice(0, 5).map((t) => ({
      reaction: t.response?.reaction,
      replyNote: t.response?.replyNote,
    })),
    openThreads: state.openThreads.map((th) => ({
      title: th.title,
      seed: th.seed,
      castMember: th.castMember,
    })),
  };
}

function tDateKeyFallback(_c: { choice: string }): string {
  // The lightweight `state.recentChoices` shape only carries the
  // choice, not the date. Use today as a stable fallback for prompt
  // accounting purposes — the LLM doesn't strictly need the per-day
  // date to produce a coherent accountability block.
  return new Date().toISOString().split("T")[0]!;
}
