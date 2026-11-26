import type { Id } from "./_generated/dataModel";
import { buildConstellation } from "./cast";
import { buildStateSignals } from "./state_signals";
import type {
  CheckInReturn,
  ConstellationReturn,
  GenerationContext,
  PersonaReturn,
  TransmissionReturn,
} from "./game.types";
import type { Choice } from "../../domain/src";

export function buildEmptyState() {
  return {
    persona: null,
    currentSynthesis: null,
    todayCheckIn: null,
    todayTransmission: null,
    todayChoice: null,
    recentChoices: [],
    recentTransmissions: [],
    constellation: [],
    openThreads: [],
    systemSignals: {
      stabilityTitle: "The line is waiting",
      stabilityNote: "Complete onboarding to establish the first signal.",
      voicePressureTitle: "No voice pressure yet",
      voicePressureNote:
        "Once the ritual begins, the cast will start reacting to your choices.",
      threadPressureTitle: "No live threads yet",
      threadPressureNote:
        "Threads begin forming after the first transmissions land.",
      approachingEventTitle: "No event approaching yet",
      approachingEventNote:
        "The ritual has not accumulated enough state for a major event.",
      approachingEventTone: "opportunity" as const,
    },
    reactionStreaks: null,
    yesterdayAccountability: null,
  };
}

export function buildStateReturn(params: {
  persona: PersonaReturn;
  todayCheckIn: CheckInReturn | null;
  todayTransmission: TransmissionReturn | null;
  recentTransmissions: Array<TransmissionReturn>;
  openThreads: Array<{
    _id: Id<"narrativeThreads">;
    title: string;
    seed: string;
    castMember: ConstellationReturn["castMember"];
  }>;
  // Recent moves with their day, newest first. The home screen used to reach for
  // this through a cast (`(state as unknown as {recentChoices})`); the pattern
  // panel needs it, so it is part of the contract now.
  recentChoices: Array<{ choice: Choice; dateKey: string }>;
  // The move recorded for *today*, so the day can be shown as closed after a
  // reload. Without it the only record of "you already answered" is client
  // state, and a refresh politely asks the user to answer again.
  todayChoice: Choice | null;
  reactionStreaks: {
    keepCloseCount: number;
    didItCount: number;
    landedCount: number;
  } | null;
  currentSynthesis?: {
    id: Id<"syntheses">;
    weekStartDateKey: string;
    summary: string;
    actionItems: string[];
    createdAt: number;
  } | null;
}) {
  const enhancedRecentTransmissions = enrichTransmissionsWithContinuity(
    params.recentTransmissions,
    params.reactionStreaks,
  );
  const todayTransmission = params.todayTransmission
    ? enhanceTransmission(params.todayTransmission, enhancedRecentTransmissions, params.reactionStreaks)
    : null;

  // "Yesterday" must not be today. `recentTransmissions` is newest-first and
  // includes today's letter, so taking `[0]` made a first-day account report
  // *its own* freshly written letter as yesterday's unanswered one — a banner
  // accusing a brand-new reader of a failure they could not have committed.
  const todayDateKey =
    params.todayTransmission?.dateKey ?? params.todayCheckIn?.dateKey;
  const yesterdayTransmission =
    params.recentTransmissions.find((t) => t.dateKey !== todayDateKey) ?? null;
  const yesterdayResponse = yesterdayTransmission?.response;
  const yesterdayAccountability = yesterdayTransmission
    ? {
        actionPrompt: yesterdayTransmission.actionPrompt,
        reaction: yesterdayResponse?.reaction,
        followedThrough: yesterdayResponse?.reaction === "did_it",
      }
    : null;

  return {
    persona: params.persona,
    todayCheckIn: params.todayCheckIn,
    todayTransmission,
    todayChoice: params.todayChoice,
    recentChoices: params.recentChoices.slice(0, 12),
    recentTransmissions: enhancedRecentTransmissions,
    constellation: buildConstellation(params.persona),
    openThreads: params.openThreads.map((thread) => ({
      id: thread._id,
      title: thread.title,
      seed: thread.seed,
      castMember: thread.castMember,
    })),
    reactionStreaks: params.reactionStreaks,
    currentSynthesis: params.currentSynthesis ?? null,
    yesterdayAccountability,
    systemSignals: buildStateSignals({
      persona: params.persona,
      openThreadsCount: params.openThreads.length,
      recentChoiceCounts: {
        toward: params.recentChoices.filter((c) => c.choice === "toward").length,
        repair: params.recentChoices.filter((c) => c.choice === "repair").length,
        release: params.recentChoices.filter((c) => c.choice === "release").length,
        steady: params.recentChoices.filter((c) => c.choice === "steady").length,
      },
    }),
  };
}

export function buildGenerationContext(params: {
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
    castMember: ConstellationReturn["castMember"];
  }>;
  existingTransmissionId: GenerationContext["existingTransmissionId"];
}): GenerationContext {
  return {
    persona: params.persona,
    checkIn: params.checkIn,
    recentTransmissions: params.recentTransmissions,
    recentChoices: params.recentChoices,
    recentResponses: params.recentResponses,
    openThreads: params.openThreads,
    constellation: buildConstellation(params.persona),
    existingTransmissionId: params.existingTransmissionId,
  };
}

function enrichTransmissionsWithContinuity(
  transmissions: Array<TransmissionReturn>,
  reactionStreaks: { keepCloseCount: number; didItCount: number; landedCount: number } | null,
): Array<TransmissionReturn> {
  return transmissions.map((transmission, index) => {
    const olderTransmissions = transmissions.slice(index + 1);
    return enhanceTransmission(transmission, olderTransmissions, reactionStreaks);
  });
}

function enhanceTransmission(
  transmission: TransmissionReturn,
  olderTransmissions: Array<TransmissionReturn>,
  reactionStreaks: { keepCloseCount: number; didItCount: number; landedCount: number } | null,
): TransmissionReturn {
  const continuity = buildContinuityMetadata(transmission, olderTransmissions, reactionStreaks);
  const memory = buildMemoryMetadata(transmission, olderTransmissions, reactionStreaks);
  return {
    ...transmission,
    continuity,
    memory,
  };
}

function buildContinuityMetadata(
  transmission: TransmissionReturn,
  olderTransmissions: Array<TransmissionReturn>,
  reactionStreaks: { keepCloseCount: number; didItCount: number; landedCount: number } | null,
): TransmissionReturn["continuity"] {
  const response = transmission.response;
  const previousResponse = olderTransmissions.find((item) => item.response)?.response;

  const callbackLine = response?.replyNote
    ? `Tomorrow can answer the note you sent back: "${trimSnippet(response.replyNote, 72)}"`
    : previousResponse?.replyNote
      ? `The line still remembers what you said back: "${trimSnippet(previousResponse.replyNote, 72)}"`
      : undefined;

  const responseEcho = response?.reaction
    ? reactionEchoMap[response.reaction]
    : previousResponse?.reaction
      ? `Earlier, you told the line: ${reactionEchoMap[previousResponse.reaction]}`
      : undefined;

  const rewardLabel = getRewardLabel(reactionStreaks);

  const audioArrivalNote =
    transmission.status === "text_ready"
      ? "Read now. The voice can settle in after."
      : transmission.audioUrl
        ? "The voice caught up to the words."
        : undefined;

  // The epigraph — what this letter is answering, in the user's own words.
  //
  // `callbackLine` and `responseEcho` are *sentences about* continuity: right
  // inside the reply composer, wrong as furniture above a letter. The client
  // needs the raw material instead: the note they wrote back last time, or the
  // reaction they gave it, so it can be quoted above the next letter and the
  // correspondence becomes visible at the moment it matters
  // (docs/design-research.md §5 item 6: invisible continuity reads as amnesia).
  const epigraphQuote = previousResponse?.replyNote
    ? trimSnippet(previousResponse.replyNote, 88)
    : previousResponse?.reaction
      ? reactionEpigraphMap[previousResponse.reaction]
      : undefined;
  const epigraphLabel = previousResponse?.replyNote
    ? "you wrote back"
    : previousResponse?.reaction
      ? "you said"
      : undefined;

  if (
    !callbackLine &&
    !responseEcho &&
    !rewardLabel &&
    !audioArrivalNote &&
    !epigraphQuote
  ) {
    return null;
  }

  return {
    callbackLine,
    responseEcho,
    rewardLabel,
    audioArrivalNote,
    epigraphQuote,
    epigraphLabel,
  };
}

function buildMemoryMetadata(
  transmission: TransmissionReturn,
  olderTransmissions: Array<TransmissionReturn>,
  reactionStreaks: { keepCloseCount: number; didItCount: number; landedCount: number } | null,
): TransmissionReturn["memory"] {
  const keepCloseResurfaced = olderTransmissions.find(
    (item) => item.response?.reaction === "keep_close",
  );
  const sameVoiceResurfaced = olderTransmissions.find(
    (item) =>
      item.castMember === transmission.castMember &&
      (item.response?.replyNote || item.response?.reaction),
  );
  const milestoneResurfaced =
    reactionStreaks && reactionStreaks.keepCloseCount >= 3
      ? olderTransmissions.find(
          (item) =>
            item.response?.reaction === "keep_close" &&
            item.castMember === transmission.castMember,
        )
      : null;

  const resurfaced = milestoneResurfaced ?? keepCloseResurfaced ?? sameVoiceResurfaced;
  if (!resurfaced) return null;

  const reason =
    resurfaced.response?.reaction === "keep_close"
      ? "You kept this kind of signal close before."
      : "This voice is picking up an older thread again.";

  return {
    resurfacedTransmissionId: resurfaced.id,
    resurfacedTitle: resurfaced.title,
    resurfacedReason: reason,
  };
}

type Reaction = "landed" | "not_quite" | "did_it" | "keep_close";

const reactionEchoMap: Record<Reaction, string> = {
  landed: "this landed.",
  not_quite: "not quite — try again with more truth.",
  did_it: "I did it.",
  keep_close: "keep this one close.",
};

/**
 * The same reactions, written as the user's own sentence rather than as a
 * system echo — used for the epigraph above the next letter, where the line
 * has to be quotable in the first person (see `buildContinuityMetadata`).
 */
const reactionEpigraphMap: Record<Reaction, string> = {
  landed: "This landed.",
  not_quite: "Not quite.",
  did_it: "I did it.",
  keep_close: "Keep this one close.",
};

function getRewardLabel(
  reactionStreaks: { keepCloseCount: number; didItCount: number; landedCount: number } | null,
) {
  const streaks = reactionStreaks ?? { keepCloseCount: 0, didItCount: 0, landedCount: 0 };

  if (streaks.keepCloseCount >= 3) return "Archive instinct strengthening";
  if (streaks.didItCount >= 2) return "Follow-through is compounding";
  if (streaks.landedCount >= 3) return "The line is learning your frequency";

  return undefined;
}

function trimSnippet(value: string, maxLength: number) {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}