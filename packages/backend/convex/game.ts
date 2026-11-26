import { v, type Infer } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { authAction, authMutation, authQuery } from "./functions";
import { internalMutation, internalQuery } from "./_generated/server";
import {
  arcValidator,
  timelineValidator,
  archetypeValidator,
  castMemberValidator,
  choiceValidator,
} from "./validators";
import {
  buildChoiceOutcome,
  choiceRequiresThreadTarget,
} from "./choice_effects";
import type { VoicePreset } from "./voice";
import { chooseCastMember, buildConstellation, detectNewlyUnlocked } from "./cast";
import {
  buildEmptyState,
  buildGenerationContext,
  buildStateReturn,
} from "./game.state";
import { toCheckInReturn, toPersonaReturn, toTransmissionReturn } from "./game.mappers";
import {
  choiceOutcomeReturnValidator,
  generationContextValidator,
  stateReturnValidator,
  transmissionResponseReturnValidator,
} from "./game.types";
import type { GenerationContext } from "./game.types";
import {
  fallbackTransmission,
  generateSignalText,
  synthesizeTransmissionAudio,
} from "./game.transmission";
import { buildOnboardingPayload } from "./game.onboarding";
import {
  applyStreakFreeze,
  getCheckInProgressionUpdate,
  getChoiceProgressionUpdate,
  getFreezeMilestoneGrant,
  MAX_STREAK_FREEZES,
} from "./game.progression";
import { detectVoicemailMilestone } from "./voicemail.milestones";

export const completeOnboarding = authMutation({
  args: {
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
    voicePreset: v.union(
      v.literal("ember"),
      v.literal("atlas"),
      v.literal("sol"),
    ),
    futureChildOptIn: v.boolean(),
    significantDates: v.array(v.string()),
    skinTone: v.optional(v.string()),
    hairStyle: v.optional(v.string()),
    // The reader's local day. The server must never derive "today" for a user:
    // UTC is the wrong calendar for most of the planet, and a day filed under
    // the wrong key is a first letter that arrives on the wrong night.
    dateKey: v.optional(v.string()),
    distinguishing: v.optional(v.string()),
  },
  returns: v.id("personas"),
  handler: async (ctx, args) => {
    const now = Date.now();
    const preset = args.voicePreset as VoicePreset;
    const existing = await ctx.db
      .query("personas")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .unique();
    const payload = buildOnboardingPayload({
      args,
      preset,
      now,
      existing,
      userId: ctx.user._id,
    });
    if (existing) {
      await ctx.db.patch(existing._id, payload);
      // Auto-create first check-in so transmission can generate immediately
      const todayKey = args.dateKey ?? new Date().toISOString().split("T")[0];
      const existingCheckIn = await ctx.db
        .query("checkIns")
        .withIndex("by_userId_and_dateKey", (q) =>
          q.eq("userId", ctx.user._id).eq("dateKey", todayKey),
        )
        .unique();
      if (!existingCheckIn) {
        await ctx.db.insert("checkIns", {
          userId: ctx.user._id,
          dateKey: todayKey,
          word: "beginning",
          createdAt: now,
          updatedAt: now,
        });
      }
      return existing._id;
    }
    const personaId = await ctx.db.insert("personas", payload);
    // Auto-create first check-in so transmission can generate immediately
    const todayKey = args.dateKey ?? new Date().toISOString().split("T")[0];
    await ctx.db.insert("checkIns", {
      userId: ctx.user._id,
      dateKey: todayKey,
      word: "beginning",
      createdAt: now,
      updatedAt: now,
    });
    return personaId;
  },
});

export const saveCheckIn = authMutation({
  args: {
    dateKey: v.string(),
    word: v.string(),
    note: v.optional(v.string()),
  },
  returns: v.id("checkIns"),
  handler: async (ctx, args) => {
    const now = Date.now();
    const word = args.word.trim().slice(0, 40);
    if (!word) throw new Error("Check-in word is required");
    const existing = await ctx.db
      .query("checkIns")
      .withIndex("by_userId_and_dateKey", (q) =>
        q.eq("userId", ctx.user._id).eq("dateKey", args.dateKey),
      )
      .unique();
    const persona = await ctx.db
      .query("personas")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .unique();
    if (!persona) throw new Error("Complete onboarding before checking in");

    if (existing) {
      await ctx.db.patch(existing._id, {
        word,
        note: args.note?.trim() || undefined,
        updatedAt: now,
      });
      return existing._id;
    }

    const previousChoice = persona.lastTransmissionDateKey
      ? await ctx.db
          .query("choices")
          .withIndex("by_userId_and_dateKey", (q) =>
            q
              .eq("userId", ctx.user._id)
              .eq("dateKey", persona.lastTransmissionDateKey!),
          )
          .unique()
      : null;
    const rawProgression = getCheckInProgressionUpdate({
      streak: persona.streak as unknown as number,
      lastCheckInDateKey: persona.lastCheckInDateKey as unknown as string | undefined,
      lastTransmissionDateKey: persona.lastTransmissionDateKey as unknown as string | undefined,
      timelineDivergenceScore: persona.timelineDivergenceScore as unknown as number,
      dateKey: args.dateKey,
      previousChoiceExists: Boolean(previousChoice),
    });
    // Streak freeze: a missed day consumes a token instead of resetting the
    // line (see game.progression.ts). Milestone crossings *also* grant tokens
    // (first crossing of day 7 / 30), so the shield is earned, not default.
    const freeze = applyStreakFreeze({
      rawStreak: rawProgression.streak,
      priorStreak: persona.streak as unknown as number,
      // Default matches toPersonaReturn (existing personas get 1 token), so
      // the shield is never silently missing for documents created before
      // this field existed.
      freezeCount: (persona.streakFreezeCount as unknown as number | undefined) ?? 1,
      frozenDateKey: persona.streakFrozenDateKey as unknown as string | undefined,
      dateKey: args.dateKey,
    });
    const freezeMilestoneGrant = getFreezeMilestoneGrant(
      persona.streak as unknown as number,
      freeze.streak,
    );
    const progression = {
      ...rawProgression,
      streak: freeze.streak,
    };
    // Detect newly unlocked cast members before updating persona
    const personaWithDefaults = {
      ...persona,
      towardCount: persona.towardCount ?? 0,
      steadyCount: persona.steadyCount ?? 0,
      releaseCount: persona.releaseCount ?? 0,
      repairCount: persona.repairCount ?? 0,
      unchosenVoices: persona.unchosenVoices ?? [],
    };
    const previousConstellation = buildConstellation(personaWithDefaults);

    const nextFreezeCount = Math.max(
      0,
      Math.min(
        MAX_STREAK_FREEZES,
        freeze.freezeRemaining + freezeMilestoneGrant,
      ),
    );
    await ctx.db.patch(persona._id, {
      streak: progression.streak,
      lastCheckInDateKey: args.dateKey,
      timelineDivergenceScore: progression.timelineDivergenceScore,
      streakFreezeCount: nextFreezeCount,
      streakFrozenDateKey: freeze.freezeConsumed ? args.dateKey : undefined,
      updatedAt: now,
    });

    // Check for newly unlocked cast members and trigger avatar generation
    const updatedPersona = {
      ...persona,
      ...progression,
      towardCount: persona.towardCount ?? 0,
      steadyCount: persona.steadyCount ?? 0,
      releaseCount: persona.releaseCount ?? 0,
      repairCount: persona.repairCount ?? 0,
      unchosenVoices: persona.unchosenVoices ?? [],
    };
    const currentConstellation = buildConstellation(updatedPersona);
    const newlyUnlocked = detectNewlyUnlocked(previousConstellation, currentConstellation);

    for (const castMember of newlyUnlocked) {
      await ctx.scheduler.runAfter(0, internal.face.generateAvatarForUnlock, {
        userId: ctx.user._id as unknown as string,
        castMember,
      });
    }

    // Check for voicemail milestone (uses the post-freeze streak so a
    // shield-held line still reaches its rewards)
    const previousStreak = persona.streak as unknown as number;
    const voicemailMilestone = detectVoicemailMilestone(previousStreak, progression.streak);
    if (voicemailMilestone) {
      const currentCredits = (persona.voicemailCredits as unknown as number | undefined) ?? 0;
      await ctx.db.patch(persona._id as any, {
        voicemailCredits: currentCredits + voicemailMilestone.credits,
        voicemailUnlockedAt: (persona.voicemailUnlockedAt as unknown as number | undefined) ?? now,
      });
      console.log(
        `[Milestone] Voicemail unlocked: ${voicemailMilestone.label} (+${voicemailMilestone.credits} ${voicemailMilestone.tier} credits)`,
      );
    }

    return await ctx.db.insert("checkIns", {
      userId: ctx.user._id,
      dateKey: args.dateKey,
      word,
      note: args.note?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const recordChoice = authMutation({
  args: {
    dateKey: v.string(),
    choice: choiceValidator,
    prompt: v.string(),
    targetThreadId: v.optional(v.id("narrativeThreads")),
  },
  returns: v.object({
    choiceId: v.id("choices"),
    outcome: choiceOutcomeReturnValidator,
  }),
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("choices")
      .withIndex("by_userId_and_dateKey", (q) =>
        q.eq("userId", ctx.user._id).eq("dateKey", args.dateKey),
      )
      .unique();
    const persona = await ctx.db
      .query("personas")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .unique();

    const selectedThread = args.targetThreadId
      ? await ctx.db.get(args.targetThreadId)
      : null;

    if (
      selectedThread &&
      (selectedThread.userId !== ctx.user._id ||
        selectedThread.status !== "open")
    ) {
      throw new Error("That thread is no longer available.");
    }

    if (choiceRequiresThreadTarget(args.choice) && !selectedThread) {
      throw new Error("Choose a thread to aim that move at.");
    }

    if (selectedThread && args.choice === "repair") {
      await ctx.db.patch(selectedThread._id, {
        status: "resolved",
        updatedAt: now,
      });
    }
    if (selectedThread && args.choice === "release") {
      await ctx.db.patch(selectedThread._id, {
        status: "quiet",
        updatedAt: now,
      });
    }
    if (persona) {
      // Detect newly unlocked cast members before updating persona
      const personaWithDefaults = {
        ...persona,
        towardCount: persona.towardCount ?? 0,
        steadyCount: persona.steadyCount ?? 0,
        releaseCount: persona.releaseCount ?? 0,
        repairCount: persona.repairCount ?? 0,
        unchosenVoices: persona.unchosenVoices ?? [],
      };
      const previousConstellation = buildConstellation(personaWithDefaults);

      const progression = getChoiceProgressionUpdate({
        towardCount: persona.towardCount ?? 0,
        steadyCount: persona.steadyCount ?? 0,
        releaseCount: persona.releaseCount ?? 0,
        repairCount: persona.repairCount ?? 0,
        timelineDivergenceScore: persona.timelineDivergenceScore,
        previousChoice: existing?.choice ?? null,
        nextChoice: args.choice,
      });
      await ctx.db.patch(persona._id, {
        timelineDivergenceScore: progression.timelineDivergenceScore,
        towardCount: progression.towardCount,
        steadyCount: progression.steadyCount,
        releaseCount: progression.releaseCount,
        repairCount: progression.repairCount,
        updatedAt: now,
      });

      // Check for newly unlocked cast members and trigger avatar generation
      const updatedPersona = {
        ...persona,
        ...progression,
        towardCount: progression.towardCount,
        steadyCount: progression.steadyCount,
        releaseCount: progression.releaseCount,
        repairCount: progression.repairCount,
        unchosenVoices: persona.unchosenVoices ?? [],
      };
      const currentConstellation = buildConstellation(updatedPersona);
      const newlyUnlocked = detectNewlyUnlocked(previousConstellation, currentConstellation);

      for (const castMember of newlyUnlocked) {
        await ctx.scheduler.runAfter(0, internal.face.generateAvatarForUnlock, {
          userId: ctx.user._id as unknown as string,
          castMember,
        });
      }
    }

    const outcome = buildChoiceOutcome(args.choice, selectedThread?.title);

    if (existing) {
      await ctx.db.patch(existing._id, {
        choice: args.choice,
        prompt: args.prompt,
        targetThreadId: args.targetThreadId,
        createdAt: now,
      });
      return { choiceId: existing._id, outcome };
    }
    const choiceId = await ctx.db.insert("choices", {
      userId: ctx.user._id,
      dateKey: args.dateKey,
      choice: args.choice,
      prompt: args.prompt,
      targetThreadId: args.targetThreadId,
      createdAt: now,
    });
    return { choiceId, outcome };
  },
});

export const saveTransmissionResponse = authMutation({
  args: {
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
  },
  returns: transmissionResponseReturnValidator,
  handler: async (ctx, args) => {
    const now = Date.now();
    const transmission = await ctx.db.get(args.transmissionId);
    if (!transmission || transmission.userId !== ctx.user._id) {
      throw new Error("That signal is no longer available.");
    }

    const existing = await ctx.db
      .query("transmissionResponses")
      .withIndex("by_userId_and_transmissionId", (q) =>
        q.eq("userId", ctx.user._id).eq("transmissionId", args.transmissionId),
      )
      .unique();

    // Partial saves are the rule, not the exception: the reply composer sends a
    // reaction, the day's close sends a note, and a patch that writes `undefined`
    // for the field it wasn't handed silently erases what the other entry point
    // saved. Only fields actually present in the args are written.
    const fields: {
      reaction?: "landed" | "not_quite" | "did_it" | "keep_close";
      replyNote?: string;
    } = {};
    if (args.reaction !== undefined) fields.reaction = args.reaction;
    // An explicit empty string still clears the note — that is a deliberate
    // edit, not an omission.
    if (args.replyNote !== undefined) {
      fields.replyNote = args.replyNote.trim() || undefined;
    }

    const responseId = existing
      ? (await ctx.db.patch(existing._id, { updatedAt: now, ...fields }), existing._id)
      : await ctx.db.insert("transmissionResponses", {
          userId: ctx.user._id,
          transmissionId: args.transmissionId,
          dateKey: args.dateKey,
          createdAt: now,
          updatedAt: now,
          ...fields,
        });

    if (args.reaction) {
      const persona = await ctx.db
        .query("personas")
        .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
        .unique();
      if (persona) {
        const prev = persona.reactionStreaks ?? {
          keepCloseCount: 0,
          didItCount: 0,
          landedCount: 0,
        };
        const isSameDay = persona.reactionStreaks?.lastReactionDateKey === args.dateKey;
        if (!isSameDay) {
          const updatedStreaks = {
            keepCloseCount:
              args.reaction === "keep_close"
                ? prev.keepCloseCount + 1
                : prev.keepCloseCount,
            didItCount:
              args.reaction === "did_it" ? prev.didItCount + 1 : prev.didItCount,
            landedCount:
              args.reaction === "landed" ? prev.landedCount + 1 : prev.landedCount,
            lastReactionDateKey: args.dateKey,
            lastReactionType: args.reaction,
          };
          await ctx.db.patch(persona._id, { reactionStreaks: updatedStreaks });
        }
      }
    }

    const saved = await ctx.db.get(responseId);
    if (!saved) throw new Error("Could not save your response.");

    return {
      id: saved._id,
      transmissionId: saved.transmissionId,
      dateKey: saved.dateKey,
      reaction: saved.reaction,
      replyNote: saved.replyNote,
      createdAt: saved.createdAt,
    };
  },
});

export const getState = authQuery({
  args: {
    dateKey: v.string(),
  },
  returns: stateReturnValidator,
  // Annotated to break self-referential inference: the handler calls helpers
  // that take the same state shape, and unannotated it collapses to `any`.
  handler: async (ctx, args): Promise<Infer<typeof stateReturnValidator>> => {
    const personaDoc = await ctx.db
      .query("personas")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .unique();
    if (!personaDoc) return buildEmptyState();
    const persona = toPersonaReturn(personaDoc);
    const todayCheckInDoc = await ctx.db
      .query("checkIns")
      .withIndex("by_userId_and_dateKey", (q) =>
        q.eq("userId", ctx.user._id).eq("dateKey", args.dateKey),
      )
      .unique();
    const todayTransmissionDoc = await ctx.db
      .query("transmissions")
      .withIndex("by_userId_and_dateKey", (q) =>
        q.eq("userId", ctx.user._id).eq("dateKey", args.dateKey),
      )
      .unique();
    const recentTransmissionDocs = await ctx.db
      .query("transmissions")
      .withIndex("by_userId_and_createdAt", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .take(12);
    const recentResponseDocs = await ctx.db
      .query("transmissionResponses")
      .withIndex("by_userId_and_createdAt", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .take(12);
    const responseByTransmissionId = new Map(
      recentResponseDocs.map((response) => [response.transmissionId, response]),
    );
    const openThreadDocs = await ctx.db
      .query("narrativeThreads")
      .withIndex("by_userId_and_status", (q) =>
        q.eq("userId", ctx.user._id).eq("status", "open"),
      )
      .take(3);
    const recentChoiceDocs = await ctx.db
      .query("choices")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .take(6);
    const synthesisDoc = await ctx.db
      .query("syntheses")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .order("desc")
      .first();

    function mapResponse(transmissionId: Id<"transmissions">) {
      const r = responseByTransmissionId.get(transmissionId);
      if (!r) return null;
      return {
        id: r._id,
        transmissionId: r.transmissionId,
        dateKey: r.dateKey,
        reaction: r.reaction,
        replyNote: r.replyNote,
        createdAt: r.createdAt,
      };
    }

    return buildStateReturn({
      persona,
      todayCheckIn: todayCheckInDoc ? toCheckInReturn(todayCheckInDoc) : null,
      todayTransmission: todayTransmissionDoc
        ? await toTransmissionReturn(ctx, {
            ...todayTransmissionDoc,
            response: mapResponse(todayTransmissionDoc._id),
          })
        : null,
      recentTransmissions: await Promise.all(
        recentTransmissionDocs.map((transmission) =>
          toTransmissionReturn(ctx, {
            ...transmission,
            response: mapResponse(transmission._id),
          }, { skipAudioUrl: true }),
        ),
      ),
      openThreads: openThreadDocs,
      recentChoices: recentChoiceDocs.map((choice) => ({
        choice: choice.choice,
        dateKey: choice.dateKey,
      })),
      // One row per user per dateKey (see `recordChoice`), so a match on today's
      // key is the whole answer and no extra read is needed.
      todayChoice:
        recentChoiceDocs.find((choice) => choice.dateKey === args.dateKey)?.choice ?? null,
      reactionStreaks: personaDoc.reactionStreaks ?? null,
      currentSynthesis: synthesisDoc ? {
        id: synthesisDoc._id,
        weekStartDateKey: synthesisDoc.weekStartDateKey,
        summary: synthesisDoc.summary,
        actionItems: synthesisDoc.actionItems,
        createdAt: synthesisDoc.createdAt,
      } : null,
    });
  },
});

export const getGenerationContext = internalQuery({
  args: {
    userId: v.id("users"),
    dateKey: v.string(),
  },
  returns: v.union(generationContextValidator, v.null()),
  handler: async (ctx, args) => {
    const personaDoc = await ctx.db
      .query("personas")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .unique();
    if (!personaDoc) return null;
    const persona = toPersonaReturn(personaDoc);
    const checkInDoc = await ctx.db
      .query("checkIns")
      .withIndex("by_userId_and_dateKey", (q) =>
        q.eq("userId", args.userId).eq("dateKey", args.dateKey),
      )
      .unique();
    const todayTransmissionDoc = await ctx.db
      .query("transmissions")
      .withIndex("by_userId_and_dateKey", (q) =>
        q.eq("userId", args.userId).eq("dateKey", args.dateKey),
      )
      .unique();
    const recentTransmissionDocs = await ctx.db
      .query("transmissions")
      .withIndex("by_userId_and_createdAt", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(5);
    const recentChoiceDocs = await ctx.db
      .query("choices")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(10);
    const recentResponseDocs = await ctx.db
      .query("transmissionResponses")
      .withIndex("by_userId_and_createdAt", (q) => q.eq("userId", args.userId))
      .order("desc")
      .take(6);
    const openThreadDocs = await ctx.db
      .query("narrativeThreads")
      .withIndex("by_userId_and_status", (q) =>
        q.eq("userId", args.userId).eq("status", "open"),
      )
      .take(3);
    return buildGenerationContext({
      persona,
      checkIn: checkInDoc ? toCheckInReturn(checkInDoc) : null,
      recentTransmissions: await Promise.all(
        recentTransmissionDocs.map((transmission) =>
          toTransmissionReturn(ctx, transmission, { skipAudioUrl: true }),
        ),
      ),
      recentChoices: recentChoiceDocs.map((choice) => ({
        dateKey: choice.dateKey,
        choice: choice.choice,
        prompt: choice.prompt,
      })),
      recentResponses: recentResponseDocs.map((response) => ({
        reaction: response.reaction,
        replyNote: response.replyNote,
        createdAt: response.createdAt,
      })),
      openThreads: openThreadDocs.map((thread) => ({
        title: thread.title,
        seed: thread.seed,
        castMember: thread.castMember,
      })),
      existingTransmissionId: todayTransmissionDoc?._id ?? null,
    });
  },
});

export const beginTransmissionGeneration = internalMutation({
  args: {
    userId: v.id("users"),
    dateKey: v.string(),
    castMember: castMemberValidator,
  },
  returns: v.id("transmissions"),
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("transmissions")
      .withIndex("by_userId_and_dateKey", (q) =>
        q.eq("userId", args.userId).eq("dateKey", args.dateKey),
      )
      .unique();
    const payload = {
      userId: args.userId,
      dateKey: args.dateKey,
      castMember: args.castMember,
      title: "Tuning the signal",
      text: "Your signal is arriving now. Read first. The voice can catch up in a moment.",
      actionPrompt: "",
      cliffhanger: "The next line is almost here.",
      status: "generating" as const,
      updatedAt: now,
    };
    if (existing) {
      await ctx.db.patch(existing._id, payload);
      return existing._id;
    }
    return await ctx.db.insert("transmissions", {
      ...payload,
      createdAt: now,
    });
  },
});

/**
 * Client-callable wrapper for the QVAC on-device build. The local
 * pipeline runs the LLM on the client, then calls this action to
 * create the transmission record (status: "generating") so the UI
 * shows the arrival sequence. The client then calls
 * `attachLocalTransmission` to fill in the text once the LLM returns.
 */
export const beginTransmissionGenerationLocal = authMutation({
  args: {
    dateKey: v.string(),
    castMember: castMemberValidator,
  },
  returns: v.id("transmissions"),
  handler: async (ctx, args): Promise<Id<"transmissions">> => {
    return await ctx.runMutation(internal.game.beginTransmissionGeneration, {
      userId: ctx.user._id,
      dateKey: args.dateKey,
      castMember: args.castMember,
    });
  },
});

export const storeGeneratedTransmission = internalMutation({
  args: {
    userId: v.id("users"),
    dateKey: v.string(),
    castMember: castMemberValidator,
    title: v.string(),
    text: v.string(),
    actionPrompt: v.string(),
    cliffhanger: v.string(),
  },
  returns: v.id("transmissions"),
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("transmissions")
      .withIndex("by_userId_and_dateKey", (q) =>
        q.eq("userId", args.userId).eq("dateKey", args.dateKey),
      )
      .unique();
    const payload = {
      userId: args.userId,
      dateKey: args.dateKey,
      castMember: args.castMember,
      title: args.title,
      text: args.text,
      actionPrompt: args.actionPrompt,
      cliffhanger: args.cliffhanger,
      status: "text_ready" as const,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    const persona = await ctx.db
      .query("personas")
      .withIndex("by_userId", (q) => q.eq("userId", args.userId))
      .unique();
    if (persona) {
      await ctx.db.patch(persona._id, {
        lastTransmissionDateKey: args.dateKey,
        updatedAt: now,
      });
    }
    if (existing) {
      const wasGenerating = existing.status === "generating";
      await ctx.db.patch(existing._id, payload);
      if (wasGenerating) {
        await ensureNarrativeThread(ctx, args.userId, args.castMember, args.title, args.cliffhanger, now);
      }
      return existing._id;
    }
    const transmissionId = await ctx.db.insert("transmissions", payload);
    await ensureNarrativeThread(ctx, args.userId, args.castMember, args.title, args.cliffhanger, now);
    return transmissionId;
  },
});

export const attachTransmissionAudio = internalMutation({
  args: {
    transmissionId: v.id("transmissions"),
    audioStorageId: v.id("_storage"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await ctx.db.patch(args.transmissionId, {
      audioStorageId: args.audioStorageId,
      status: "ready",
      updatedAt: Date.now(),
    });
    return null;
  },
});

export const markTransmissionAudioFailed = internalMutation({
  args: {
    transmissionId: v.id("transmissions"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const transmission = await ctx.db.get(args.transmissionId);
    if (!transmission) return null;
    if (transmission.status === "text_ready") {
      return null;
    }
    await ctx.db.patch(args.transmissionId, {
      status: "failed",
      updatedAt: Date.now(),
    });
    return null;
  },
});

/**
 * Public, client-callable attach for client-side generation paths
 * (QVAC local, Firebase AI Logic hybrid). Must be an `authMutation`
 * (not `internalMutation`) because the client calls it directly —
 * internal functions are rejected at the client boundary.
 * Ownership is enforced against `ctx.user`, same as
 * `cancelLocalTransmission`.
 */
export const attachLocalTransmission = authMutation({
  args: {
    transmissionId: v.id("transmissions"),
    title: v.string(),
    text: v.string(),
    actionPrompt: v.string(),
    cliffhanger: v.string(),
    inferenceSource: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const transmission = await ctx.db.get(args.transmissionId);
    if (!transmission || transmission.userId !== ctx.user._id) {
      return null;
    }
    await ctx.db.patch(args.transmissionId, {
      title: args.title,
      text: args.text,
      actionPrompt: args.actionPrompt,
      cliffhanger: args.cliffhanger,
      ...(args.inferenceSource ? { inferenceSource: args.inferenceSource } : {}),
      status: "text_ready",
      updatedAt: Date.now(),
    });
    return null;
  },
});

/**
 * Cancel a stub transmission that the QVAC on-device pipeline created
 * (status: "generating") but failed to fill in. Used by the client when
 * the on-device LLM throws between beginTransmissionGenerationLocal and
 * attachLocalTransmission — without this, an empty row would persist
 * and the chamber would show the "Tuning the signal" stub forever.
 *
 * Safety: only deletes transmissions owned by the caller AND only when
 * the status is still "generating". If attachLocalText has already
 * promoted the row to "text_ready", this is a no-op.
 */
export const cancelLocalTransmission = authMutation({
  args: {
    transmissionId: v.id("transmissions"),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const t = await ctx.db.get(args.transmissionId);
    if (!t || t.userId !== ctx.user._id) return null;
    if (t.status !== "generating") return null;
    await ctx.db.delete(args.transmissionId);
    return null;
  },
});

export const generateDailyTransmission = authAction({
  args: {
    dateKey: v.string(),
    localNow: v.string(),
    forcedCastMember: v.optional(castMemberValidator),
  },
  returns: v.object({
    transmissionId: v.union(v.id("transmissions"), v.null()),
    generated: v.boolean(),
  }),
  handler: async (
    ctx,
    args,
  ): Promise<{
    transmissionId: Id<"transmissions"> | null;
    generated: boolean;
  }> => {
    const context: GenerationContext | null = await ctx.runQuery(
      internal.game.getGenerationContext,
      {
        userId: ctx.userId,
        dateKey: args.dateKey,
      },
    );
    if (!context)
      throw new Error("Complete onboarding before generating a transmission");
    if (context.existingTransmissionId) {
      return {
        transmissionId: context.existingTransmissionId,
        generated: false,
      };
    }
    const elevenLabsKey = process.env.ELEVENLABS_API_KEY;

    if (args.forcedCastMember && !process.env.DEBUG_MODE) {
      throw new Error("Forced demo voices are disabled in production");
    }

    const castMember = args.forcedCastMember ?? chooseCastMember(context);
    const transmissionId = await ctx.runMutation(
      internal.game.beginTransmissionGeneration,
      {
        userId: ctx.userId,
        dateKey: args.dateKey,
        castMember,
      },
    );

    let generated;
    try {
      generated = await generateSignalText({
        context,
        castMember,
        localNow: args.localNow,
      });
    } catch {
      generated = fallbackTransmission(context, castMember);
    }

    await ctx.runMutation(internal.game.storeGeneratedTransmission, {
      userId: ctx.userId,
      dateKey: args.dateKey,
      castMember,
      title: generated.title,
      text: generated.text,
      actionPrompt: generated.actionPrompt,
      cliffhanger: generated.cliffhanger,
    });

    if (elevenLabsKey) {
      try {
        const generatedAudioStorageId = await synthesizeTransmissionAudio({
          context,
          castMember,
          generated,
          elevenLabsKey,
          storeAudio: async (audio) => ctx.storage.store(audio),
        });
        if (generatedAudioStorageId) {
          await ctx.runMutation(internal.game.attachTransmissionAudio, {
            transmissionId,
            audioStorageId: generatedAudioStorageId,
          });
        }
      } catch {
        await ctx.runMutation(internal.game.markTransmissionAudioFailed, {
          transmissionId,
        });
      }
    }

    return { transmissionId, generated: true };
  },
});

export const debugResetPersona = authMutation({
  args: {},
  handler: async (ctx) => {
    if (!process.env.DEBUG_MODE)
      throw new Error("Debug mutations are disabled in production");
    const persona = await ctx.db
      .query("personas")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .unique();
    if (persona) {
      await ctx.db.delete(persona._id);
      const checkIns = await ctx.db
        .query("checkIns")
        .filter((q) => q.eq(q.field("userId"), ctx.user._id))
        .collect();
      for (const c of checkIns) await ctx.db.delete(c._id);
      const transmissions = await ctx.db
        .query("transmissions")
        .filter((q) => q.eq(q.field("userId"), ctx.user._id))
        .collect();
      for (const t of transmissions) await ctx.db.delete(t._id);
      const responses = await ctx.db
        .query("transmissionResponses")
        .filter((q) => q.eq(q.field("userId"), ctx.user._id))
        .collect();
      for (const response of responses) await ctx.db.delete(response._id);
      const threads = await ctx.db
        .query("narrativeThreads")
        .filter((q) => q.eq(q.field("userId"), ctx.user._id))
        .collect();
      for (const th of threads) await ctx.db.delete(th._id);
      const choices = await ctx.db
        .query("choices")
        .filter((q) => q.eq(q.field("userId"), ctx.user._id))
        .collect();
      for (const ch of choices) await ctx.db.delete(ch._id);
    }
  },
});

export const debugSetGameState = authMutation({
  args: {
    streak: v.optional(v.number()),
    divergence: v.optional(v.number()),
    clearToday: v.optional(v.boolean()),
    dateKey: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (!process.env.DEBUG_MODE)
      throw new Error("Debug mutations are disabled in production");
    const persona = await ctx.db
      .query("personas")
      .withIndex("by_userId", (q) => q.eq("userId", ctx.user._id))
      .unique();
    if (!persona) return;

    await ctx.db.patch(persona._id, {
      streak: args.streak ?? persona.streak,
      timelineDivergenceScore:
        args.divergence ?? persona.timelineDivergenceScore,
      lastTransmissionDateKey: args.clearToday
        ? undefined
        : persona.lastTransmissionDateKey,
      lastCheckInDateKey: args.clearToday
        ? undefined
        : persona.lastCheckInDateKey,
    });

    if (args.clearToday) {
      const dateKey = args.dateKey ?? new Date().toISOString().split("T")[0];
      const todayT = await ctx.db
        .query("transmissions")
        .withIndex("by_userId_and_dateKey", (q) =>
          q.eq("userId", ctx.user._id).eq("dateKey", dateKey),
        )
        .unique();
      if (todayT) await ctx.db.delete(todayT._id);
      const todayResponse = todayT
        ? await ctx.db
            .query("transmissionResponses")
            .withIndex("by_userId_and_transmissionId", (q) =>
              q.eq("userId", ctx.user._id).eq("transmissionId", todayT._id),
            )
            .unique()
        : null;
      if (todayResponse) await ctx.db.delete(todayResponse._id);
      const todayC = await ctx.db
        .query("checkIns")
        .withIndex("by_userId_and_dateKey", (q) =>
          q.eq("userId", ctx.user._id).eq("dateKey", dateKey),
        )
        .unique();
      if (todayC) await ctx.db.delete(todayC._id);
    }
  },
});

async function ensureNarrativeThread(
  ctx: {
    db: {
      query: Function;
      insert: Function;
    };
  },
  userId: Id<"users">,
  castMember: Id<"users"> extends never ? never : any,
  title: string,
  cliffhanger: string,
  now: number,
) {
  const existingThread = await ctx.db
    .query("narrativeThreads")
    .withIndex("by_userId_and_createdAt", (q: any) => q.eq("userId", userId))
    .order("desc")
    .take(1);

  if (existingThread[0]?.seed === cliffhanger && existingThread[0]?.title === title) {
    return;
  }

  await ctx.db.insert("narrativeThreads", {
    userId,
    title,
    status: "open",
    castMember,
    seed: cliffhanger,
    createdAt: now,
    updatedAt: now,
  });
}
