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
        summary: "You faced the hard thing.",
        detail: threadTitle
          ? `You gave \"${threadTitle}\" one honest move instead of circling it. Tomorrow's letter will ask how it went.`
          : "You made one move toward what you've been avoiding. Tomorrow's letter will ask how it went.",
        stabilityImpact: "The line feels steadier tonight.",
        voiceShift:
          "The voices who made it through will sound closer tomorrow — they recognize this move.",
        threadImpact: threadTitle
          ? `\"${threadTitle}\" stays open, but now carries more momentum.`
          : undefined,
      };
    case "repair":
      return {
        summary: "You mended something live.",
        detail: threadTitle
          ? `\"${threadTitle}\" is resolved for now. Tomorrow's letter will notice the repair.`
          : "You reached out instead of avoiding it. Tomorrow's letter will notice.",
        stabilityImpact: "The line feels steadier tonight.",
        voiceShift:
          "The voices who love you will sound warmer tomorrow — repair is what they listen for.",
        threadImpact: threadTitle
          ? `\"${threadTitle}\" is no longer an open thread.`
          : undefined,
      };
    case "release":
      return {
        summary: "You set something down.",
        detail: threadTitle
          ? `\"${threadTitle}\" is set down, not carried forward. Tomorrow's letter will feel the extra room.`
          : "You let go of one thing instead of gripping it. Tomorrow's letter will feel the extra room.",
        stabilityImpact: "The line feels softer, a little stranger.",
        voiceShift:
          "Letting go makes room — some quieter, stranger voices may sound closer tomorrow.",
        threadImpact: threadTitle
          ? `\"${threadTitle}\" has gone quiet.`
          : undefined,
      };
    case "steady":
    default:
      return {
        summary: "You held steady tonight.",
        detail: threadTitle
          ? `You kept \"${threadTitle}\" in view without forcing it. Tomorrow's letter will meet you where you are.`
          : "No big move tonight — you stayed with it. Tomorrow's letter will meet you where you are.",
        stabilityImpact: "The line holds where it is.",
        voiceShift:
          "Holding steady keeps the line calm — the patient voices stay close.",
        threadImpact: threadTitle
          ? `\"${threadTitle}\" remains open for a more decisive move later.`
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
