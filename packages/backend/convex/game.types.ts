import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import {
  arcValidator,
  archetypeValidator,
  castMemberValidator,
  choiceValidator,
  timelineValidator,
} from "./validators";
import type {
  Arc,
  Archetype,
  CastMember,
  Choice,
  Timeline,
} from "../../domain/src";

export const personaReturnValidator = v.object({
  id: v.id("personas"),
  name: v.string(),
  age: v.optional(v.string()),
  city: v.string(),
  currentChapter: v.string(),
  primaryArc: arcValidator,
  miraculousYear: v.string(),
  avoiding: v.string(),
  afraidWontHappen: v.string(),
  draining: v.string(),
  timeline: timelineValidator,
  archetype: archetypeValidator,
  firstVoice: castMemberValidator,
  selectedVoiceId: v.string(),
  selectedVoiceName: v.string(),
  selectedVoiceDescription: v.string(),
  futureChildOptIn: v.boolean(),
  themes: v.array(v.string()),
  wounds: v.array(v.string()),
  goals: v.array(v.string()),
  peopleMentioned: v.array(v.string()),
  significantDates: v.array(v.string()),
  streak: v.number(),
  // Streak freeze tokens remaining (always present; defaults to 1 for
  // existing personas). `streakFrozenDateKey` is the date of the most recent
  // freeze consumption, so the client can report "a freeze caught the line."
  streakFreezeCount: v.number(),
  streakFrozenDateKey: v.optional(v.string()),
  lastCheckInDateKey: v.optional(v.string()),
  lastTransmissionDateKey: v.optional(v.string()),
  timelineDivergenceScore: v.number(),
  towardCount: v.number(),
  steadyCount: v.number(),
  releaseCount: v.number(),
  repairCount: v.number(),
  unchosenVoices: v.array(castMemberValidator),
  skinTone: v.optional(v.string()),
  hairStyle: v.optional(v.string()),
  distinguishing: v.optional(v.string()),
});

export const checkInReturnValidator = v.object({
  id: v.id("checkIns"),
  dateKey: v.string(),
  word: v.string(),
  note: v.optional(v.string()),
  createdAt: v.number(),
});

export const transmissionResponseReturnValidator = v.object({
  id: v.id("transmissionResponses"),
  transmissionId: v.id("transmissions"),
  dateKey: v.string(),
  reaction: v.optional(
    v.union(
      v.literal("landed"),
      v.literal("not_quite"),
      v.literal("did_it"),
      v.literal("keep_close"),
    ),
  ),
  replyNote: v.optional(v.string()),
  createdAt: v.number(),
});

export const transmissionContinuityReturnValidator = v.union(
  v.object({
    callbackLine: v.optional(v.string()),
    responseEcho: v.optional(v.string()),
    rewardLabel: v.optional(v.string()),
    audioArrivalNote: v.optional(v.string()),
    /** What the letter is answering, in the user's words — quoted above it. */
    epigraphQuote: v.optional(v.string()),
    epigraphLabel: v.optional(v.string()),
  }),
  v.null(),
);

export const transmissionMemoryReturnValidator = v.union(
  v.object({
    resurfacedTransmissionId: v.optional(v.id("transmissions")),
    resurfacedTitle: v.optional(v.string()),
    resurfacedReason: v.optional(v.string()),
  }),
  v.null(),
);

export const transmissionReturnValidator = v.object({
  id: v.id("transmissions"),
  dateKey: v.string(),
  castMember: castMemberValidator,
  title: v.string(),
  text: v.string(),
  actionPrompt: v.string(),
  cliffhanger: v.string(),
  audioUrl: v.union(v.string(), v.null()),
  status: v.union(
    v.literal("generating"),
    v.literal("text_ready"),
    v.literal("ready"),
    v.literal("failed"),
  ),
  inferenceSource: v.union(v.string(), v.null()),
  response: v.union(transmissionResponseReturnValidator, v.null()),
  continuity: transmissionContinuityReturnValidator,
  memory: transmissionMemoryReturnValidator,
  createdAt: v.number(),
});

export const constellationReturnValidator = v.object({
  castMember: castMemberValidator,
  label: v.string(),
  state: v.union(
    v.literal("lit"),
    v.literal("dim"),
    v.literal("locked"),
    v.literal("quiet"),
  ),
  unlockHint: v.string(),
  emotionalRegister: v.string(),
});

export const choiceOutcomeReturnValidator = v.object({
  summary: v.string(),
  detail: v.string(),
  stabilityImpact: v.string(),
  voiceShift: v.string(),
  threadImpact: v.optional(v.string()),
});

export const stateSignalsReturnValidator = v.object({
  stabilityTitle: v.string(),
  stabilityNote: v.string(),
  voicePressureTitle: v.string(),
  voicePressureNote: v.string(),
  threadPressureTitle: v.string(),
  threadPressureNote: v.string(),
  approachingEventTitle: v.string(),
  approachingEventNote: v.string(),
  approachingEventTone: v.union(
    v.literal("warning"),
    v.literal("rare"),
    v.literal("opportunity"),
  ),
});

export const synthesisReturnValidator = v.object({
  id: v.id("syntheses"),
  weekStartDateKey: v.string(),
  summary: v.string(),
  actionItems: v.array(v.string()),
  createdAt: v.number(),
});

export const stateReturnValidator = v.object({
  persona: v.union(personaReturnValidator, v.null()),
  todayCheckIn: v.union(checkInReturnValidator, v.null()),
  todayTransmission: v.union(transmissionReturnValidator, v.null()),
  // Today's recorded move, or null if the day's third beat is still open.
  // The close (`DayClose`) reads it so a reload shows the day as finished
  // instead of re-asking the question it already answered.
  todayChoice: v.union(choiceValidator, v.null()),
  recentChoices: v.array(
    v.object({
      choice: choiceValidator,
      dateKey: v.string(),
    }),
  ),
  recentTransmissions: v.array(transmissionReturnValidator),
  constellation: v.array(constellationReturnValidator),
  openThreads: v.array(
    v.object({
      id: v.id("narrativeThreads"),
      title: v.string(),
      seed: v.string(),
      castMember: castMemberValidator,
    }),
  ),
  systemSignals: stateSignalsReturnValidator,
  reactionStreaks: v.union(
    v.object({
      keepCloseCount: v.number(),
      didItCount: v.number(),
      landedCount: v.number(),
      lastReactionDateKey: v.optional(v.string()),
      lastReactionType: v.optional(
        v.union(
          v.literal("landed"),
          v.literal("not_quite"),
          v.literal("did_it"),
          v.literal("keep_close"),
        ),
      ),
    }),
    v.null(),
  ),
  // Declared because `getState` returns it and the home screen renders it
  // (`SynthesisPanel`). It was missing from this validator, which means the
  // weekly synthesis could never survive validation — a live bug that only the
  // restored Convex typing could surface.
  currentSynthesis: v.union(synthesisReturnValidator, v.null()),
  yesterdayAccountability: v.union(
    v.object({
      actionPrompt: v.string(),
      reaction: v.optional(
        v.union(
          v.literal("landed"),
          v.literal("not_quite"),
          v.literal("did_it"),
          v.literal("keep_close"),
        ),
      ),
      followedThrough: v.boolean(),
    }),
    v.null(),
  ),
});

export const generationContextValidator = v.object({
  persona: personaReturnValidator,
  checkIn: v.union(checkInReturnValidator, v.null()),
  recentTransmissions: v.array(transmissionReturnValidator),
  recentChoices: v.array(
    v.object({
      dateKey: v.string(),
      choice: choiceValidator,
      prompt: v.string(),
    }),
  ),
  recentResponses: v.array(
    v.object({
      reaction: v.optional(
        v.union(
          v.literal("landed"),
          v.literal("not_quite"),
          v.literal("did_it"),
          v.literal("keep_close"),
        ),
      ),
      replyNote: v.optional(v.string()),
      createdAt: v.number(),
    }),
  ),
  openThreads: v.array(
    v.object({
      title: v.string(),
      seed: v.string(),
      castMember: castMemberValidator,
    }),
  ),
  constellation: v.array(constellationReturnValidator),
  existingTransmissionId: v.union(v.id("transmissions"), v.null()),
});

export interface PersonaReturn {
  id: Id<"personas">;
  name: string;
  age?: string;
  city: string;
  currentChapter: string;
  primaryArc: Arc;
  miraculousYear: string;
  avoiding: string;
  afraidWontHappen: string;
  draining: string;
  timeline: Timeline;
  archetype: Archetype;
  firstVoice: CastMember;
  selectedVoiceId: string;
  selectedVoiceName: string;
  selectedVoiceDescription: string;
  futureChildOptIn: boolean;
  themes: Array<string>;
  wounds: Array<string>;
  goals: Array<string>;
  peopleMentioned: Array<string>;
  significantDates: Array<string>;
  streak: number;
  // Streak freeze tokens remaining (see game.progression.ts). Always
  // present — the mapper defaults undefined to 1 for existing personas.
  streakFreezeCount: number;
  // DateKey of the most recent freeze consumption, so the client can report
  // "a freeze caught the line today." Undefined when no freeze used yet.
  streakFrozenDateKey?: string;
  lastCheckInDateKey?: string;
  lastTransmissionDateKey?: string;
  timelineDivergenceScore: number;
  towardCount: number;
  steadyCount: number;
  releaseCount: number;
  repairCount: number;
  unchosenVoices: Array<CastMember>;
  skinTone?: string;
  hairStyle?: string;
  distinguishing?: string;
}

export interface CheckInReturn {
  id: Id<"checkIns">;
  dateKey: string;
  word: string;
  note?: string;
  createdAt: number;
}

export interface TransmissionResponseReturn {
  id: Id<"transmissionResponses">;
  transmissionId: Id<"transmissions">;
  dateKey: string;
  reaction?: "landed" | "not_quite" | "did_it" | "keep_close";
  replyNote?: string;
  createdAt: number;
}

export interface TransmissionContinuityReturn {
  callbackLine?: string;
  responseEcho?: string;
  rewardLabel?: string;
  audioArrivalNote?: string;
  epigraphQuote?: string;
  epigraphLabel?: string;
}

export interface TransmissionMemoryReturn {
  resurfacedTransmissionId?: Id<"transmissions">;
  resurfacedTitle?: string;
  resurfacedReason?: string;
}

export interface TransmissionReturn {
  id: Id<"transmissions">;
  dateKey: string;
  castMember: CastMember;
  title: string;
  text: string;
  actionPrompt: string;
  cliffhanger: string;
  audioUrl: string | null;
  status: "generating" | "text_ready" | "ready" | "failed";
  inferenceSource: string | null;
  response: TransmissionResponseReturn | null;
  continuity: TransmissionContinuityReturn | null;
  memory: TransmissionMemoryReturn | null;
  createdAt: number;
}

export interface ConstellationReturn {
  castMember: CastMember;
  label: string;
  state: "lit" | "dim" | "locked" | "quiet";
  unlockHint: string;
  emotionalRegister: string;
}

export interface GenerationContext {
  persona: PersonaReturn;
  checkIn: CheckInReturn | null;
  recentTransmissions: Array<TransmissionReturn>;
  recentChoices: Array<{
    dateKey: string;
    choice: Choice;
    prompt: string;
  }>;
  recentResponses: Array<{
    reaction?: "landed" | "not_quite" | "did_it" | "keep_close";
    replyNote?: string;
    createdAt: number;
  }>;
  openThreads: Array<{
    title: string;
    seed: string;
    castMember: CastMember;
  }>;
  constellation: Array<ConstellationReturn>;
  existingTransmissionId: Id<"transmissions"> | null;
}

export interface GeneratedTransmission {
  title: string;
  text: string;
  actionPrompt: string;
  cliffhanger: string;
}
