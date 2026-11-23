import type { Choice } from "../../domain/src";

export interface ChoiceOutcome {
  summary: string;
  detail: string;
  stabilityImpact: string;
  voiceShift: string;
  threadImpact?: string;
}

export interface ChoiceCounts {
  towardCount: number;
  steadyCount: number;
  releaseCount: number;
  repairCount: number;
}

export function choiceRequiresThreadTarget(choice: Choice): boolean {
  return choice === "repair" || choice === "release";
}

/**
 * How each move moves the line, in both directions.
 *
 * Until now every delta was ≤ 0, so play could only *settle* the line and the
 * only way divergence rose was neglect (`getCheckInProgressionUpdate`). That
 * made the far end of the scale — and therefore the Shadow, which needs
 * divergence ≥ 5 — unreachable through play, so the warning voice was scenery.
 *
 * The rising path is **release**, because the product already says it is:
 * `components/divergence-gauge.tsx`'s tooltip reads "Release: softens, invites
 * strange voices", `buildChoiceOutcome` says the field "stays a little
 * stranger", and the cast's voice-shift note says release "can make stranger
 * voices more audible". The UI was making a claim the score did not honour.
 *
 * So the model is now Reigns' two-ended one: `toward` and `repair` converge,
 * `steady` holds, `release` diverges, and a missed day diverges on its own.
 * One point per release, not two: releasing consumes an open thread, so the
 * rate is limited by how many threads the player has, and five of them (or a
 * mix with neglect) is what should make a strange voice audible.
 *
 * MIRROR: `CHOICE_DELTA` in `apps/default/components/futureself-home-sections.tsx`
 * must match this exactly — the band that redraws on a choice is a claim about
 * the score, and a claim that drifts from the server is a lie the user can catch.
 */
export function getChoiceDivergenceDelta(choice: Choice): number {
  if (choice === "toward") return -2;
  if (choice === "repair") return -1;
  if (choice === "release") return 1;
  return 0;
}

export function getNextChoiceCounts(
  counts: ChoiceCounts,
  previousChoice: Choice | null,
  nextChoice: Choice,
): ChoiceCounts {
  const nextCounts = { ...counts };

  if (previousChoice) {
    const previousKey = getChoiceCountKey(previousChoice);
    nextCounts[previousKey] = Math.max(0, nextCounts[previousKey] - 1);
  }

  const nextKey = getChoiceCountKey(nextChoice);
  nextCounts[nextKey] += 1;

  return nextCounts;
}

export function buildChoiceOutcome(
  choice: Choice,
  threadTitle?: string | null,
): ChoiceOutcome {
  switch (choice) {
    case "toward":
      return {
        summary: "You moved the line forward.",
        detail: threadTitle
          ? `You aimed today's effort at \"${threadTitle}\" instead of waiting for a clearer mood.`
          : "You chose motion over hesitation, which makes tomorrow easier to answer.",
        stabilityImpact: "The timeline settled a little.",
        voiceShift:
          "Future Self and Future Mentor tend to draw closer after a visible move toward the hard thing.",
        threadImpact: threadTitle
          ? `\"${threadTitle}\" stays open, but now carries more momentum.`
          : undefined,
      };
    case "repair":
      return {
        summary: "You repaired a live thread.",
        detail: threadTitle
          ? `\"${threadTitle}\" has been resolved for now, which changes what the next transmission can tug on.`
          : "You chose repair over avoidance, and the system will answer that directly.",
        stabilityImpact: "The timeline settled slightly.",
        voiceShift:
          "Future Partner and Future Best Friend respond more strongly when you repair something real.",
        threadImpact: threadTitle
          ? `\"${threadTitle}\" is no longer an open thread.`
          : undefined,
      };
    case "release":
      return {
        summary: "You quieted one thread.",
        detail: threadTitle
          ? `\"${threadTitle}\" has been set down instead of carried forward unchanged.`
          : "You released something instead of gripping it tighter, which changes the emotional weather of the line.",
        stabilityImpact:
          "The timeline softened, but the field stays a little stranger.",
        voiceShift:
          "Release can make stranger voices more audible because it changes what the system thinks you're willing to let go of.",
        threadImpact: threadTitle
          ? `\"${threadTitle}\" has gone quiet.`
          : undefined,
      };
    case "steady":
    default:
      return {
        summary: "You held the current line.",
        detail: threadTitle
          ? `You kept \"${threadTitle}\" in view without forcing a repair before it was ready.`
          : "You protected continuity today, even if you didn't create a dramatic shift.",
        stabilityImpact: "The timeline held where it was.",
        voiceShift:
          "Steady protects the line, but it usually invites slower, more cautious voices forward.",
        threadImpact: threadTitle
          ? `\"${threadTitle}\" remains open and waiting for a more decisive move.`
          : undefined,
      };
  }
}

function getChoiceCountKey(choice: Choice): keyof ChoiceCounts {
  if (choice === "toward") return "towardCount";
  if (choice === "repair") return "repairCount";
  if (choice === "release") return "releaseCount";
  return "steadyCount";
}
