/**
 * memory.ts — "what the line remembers".
 *
 * The craft research (docs/design-research.md §5 item 6) named the gap precisely:
 * Rosebud surfaces what it remembers, and we computed continuity on every
 * request but never let anyone *browse* it. Continuity that is only visible one
 * letter at a time reads as amnesia — the product looks like it starts fresh
 * every morning even though it is carrying four kinds of memory.
 *
 * This query is the browse surface: the notes the player wrote back (their own
 * words, in order), the threads the line is still carrying or has set down, and
 * which voices have spoken. It is deliberately *not* a dashboard: no scores, no
 * counts presented as achievements. The counts exist as small print — how many
 * letters, how many threads — because a memory surface that keeps score turns
 * reflection into a game of numbers.
 *
 * Limits are fixed `.take()`s rather than pagination: a player can only look at
 * their own line, the volume is a handful of rows per day, and an unbounded
 * archive read would be the one query that eventually costs money.
 */

import { v, type Infer } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { authQuery } from "./functions";
import { castMemberValidator } from "./validators";

const MAX_NOTES = 40;
const MAX_THREADS = 60;
const MAX_TRANSMISSIONS = 120;

const memoryNoteValidator = v.object({
  responseId: v.id("transmissionResponses"),
  transmissionId: v.id("transmissions"),
  dateKey: v.string(),
  castMember: castMemberValidator,
  title: v.string(),
  note: v.string(),
  createdAt: v.number(),
});

const memoryThreadValidator = v.object({
  threadId: v.id("narrativeThreads"),
  title: v.string(),
  status: v.union(
    v.literal("open"),
    v.literal("resolved"),
    v.literal("quiet"),
  ),
  castMember: castMemberValidator,
  seed: v.string(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

const memoryVoiceValidator = v.object({
  castMember: castMemberValidator,
  count: v.number(),
  lastDateKey: v.string(),
});

/**
 * Kept as a named validator even though `returns` is not wired up below — see
 * the note on the handler. When the project's Convex generic typing is fixed
 * (the 150-odd pre-existing tsc errors are all one root cause: `query()`
 * resolving to `GenericDataModel`), this becomes `returns: memoryLedgerReturnValidator`
 * with no other change.
 */
export const memoryLedgerReturnValidator = v.object({
  notes: v.array(memoryNoteValidator),
  threads: v.array(memoryThreadValidator),
  voices: v.array(memoryVoiceValidator),
  totals: v.object({
    letters: v.number(),
    notes: v.number(),
    openThreads: v.number(),
    quietThreads: v.number(),
  }),
});

type MemoryLedger = Infer<typeof memoryLedgerReturnValidator>;
type CastMemberId = Infer<typeof castMemberValidator>;

export const getMemoryLedger = authQuery({
  args: {},
  // NOTE: `returns` is intentionally omitted. In this repo every `returns:` —
  // even `v.object({ id: v.id("transmissions") })` — fails to type-check
  // because `query()` resolves to `GenericDataModel` (the same root cause as
  // the pre-existing errors across `game.ts`). Adding it here would add errors
  // that mask new ones; the validator above is exported and ready.
  handler: async (ctx): Promise<MemoryLedger> => {
    const responseDocs = (await ctx.db
      .query("transmissionResponses")
      .withIndex("by_userId_and_createdAt", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .take(MAX_NOTES * 2)) as Doc<"transmissionResponses">[];

    const noteDocs = responseDocs
      .filter((response) => Boolean(response.replyNote?.trim()))
      .slice(0, MAX_NOTES);

    const transmissionDocs = (await ctx.db
      .query("transmissions")
      .withIndex("by_userId_and_createdAt", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .take(MAX_TRANSMISSIONS)) as Doc<"transmissions">[];

    // Keyed by string id: the generated query types collapse `_id` to
    // `Id<string>` in this repo, so keying on the literal table id would not
    // type-check (see the handler note).
    const transmissionById = new Map<string, Doc<"transmissions">>(
      transmissionDocs.map((transmission) => [String(transmission._id), transmission]),
    );

    // A note can reference a letter older than the transmission window; fetch
    // those individually rather than widening the window for everyone.
    const missingIds = noteDocs
      .map((response) => String(response.transmissionId))
      .filter((transmissionId) => !transmissionById.has(transmissionId));
    const missingDocs = await Promise.all(
      Array.from(new Set(missingIds)).map((transmissionId) =>
        ctx.db.get(transmissionId as Id<"transmissions">),
      ),
    );
    for (const doc of missingDocs as Array<Doc<"transmissions"> | null>) {
      if (doc) transmissionById.set(String(doc._id), doc);
    }

    const notes = noteDocs.flatMap((response) => {
      const transmission = transmissionById.get(String(response.transmissionId));
      if (!transmission) return [];
      return [
        {
          responseId: response._id,
          transmissionId: response.transmissionId,
          dateKey: response.dateKey,
          castMember: transmission.castMember,
          title: transmission.title,
          note: (response.replyNote ?? "").trim(),
          createdAt: response.createdAt,
        },
      ];
    }) as MemoryLedger["notes"];

    const threadDocs = (await ctx.db
      .query("narrativeThreads")
      .withIndex("by_userId_and_createdAt", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .take(MAX_THREADS)) as Doc<"narrativeThreads">[];

    const threads = threadDocs.map((thread) => ({
      threadId: thread._id,
      title: thread.title,
      status: thread.status,
      castMember: thread.castMember,
      seed: thread.seed,
      createdAt: thread.createdAt,
      updatedAt: thread.updatedAt,
    })) as MemoryLedger["threads"];

    // Which voices have spoken, most frequent first. Derived from the
    // transmissions we already read, so this costs nothing extra. The window is
    // ordered newest-first, so the first row seen for a voice is its latest.
    const voiceMap = new Map<
      CastMemberId,
      { count: number; lastDateKey: string }
    >();
    for (const transmission of transmissionDocs) {
      const existing = voiceMap.get(transmission.castMember);
      if (existing) {
        existing.count += 1;
        continue;
      }
      voiceMap.set(transmission.castMember, {
        count: 1,
        lastDateKey: transmission.dateKey,
      });
    }

    const voices = Array.from(voiceMap.entries())
      .map(([castMember, value]) => ({
        castMember,
        count: value.count,
        lastDateKey: value.lastDateKey,
      }))
      .sort(
        (a, b) => b.count - a.count || b.lastDateKey.localeCompare(a.lastDateKey),
      ) as MemoryLedger["voices"];

    return {
      notes,
      threads,
      voices,
      totals: {
        letters: transmissionDocs.length,
        notes: notes.length,
        openThreads: threads.filter((thread) => thread.status === "open").length,
        quietThreads: threads.filter((thread) => thread.status === "quiet").length,
      },
    };
  },
});
