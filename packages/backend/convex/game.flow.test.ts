import { convexTest } from "convex-test";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const { mockGenerate } = vi.hoisted(() => ({
  mockGenerate: vi.fn(),
}));

vi.mock("./ai", () => ({
  getAIProvider: () => ({
    generate: mockGenerate,
  }),
}));

async function createAuthUser(t: ReturnType<typeof convexTest>, email: string) {
  const userId = await t.run(async (ctx) => {
    return await ctx.db.insert("users", {
      email,
      name: email.split("@")[0],
    });
  });

  const asUser = t.withIdentity({
    subject: `${userId}|fake-session`,
    issuer: "https://test.convex.dev",
    tokenIdentifier: `https://test.convex.dev|${userId}|fake-session`,
  });

  return { userId, asUser };
}

describe("game flow", () => {
  beforeEach(() => {
    mockGenerate.mockReset();
  });

  it("completes onboarding, saves a check-in, generates a transmission, records a choice, and returns updated state", async () => {
    const modules = (
      import.meta as ImportMeta & {
        glob: (pattern: string) => Record<string, () => Promise<any>>;
      }
    ).glob("./**/*.*s");
    const t = convexTest(schema, modules);
    const { asUser } = await createAuthUser(t, "amani@test.com");

    mockGenerate.mockResolvedValue(
      JSON.stringify({
        title: "A voice from the line",
        text: "Amani, threshold is not the end of the road. It is the place where you stop pretending the next small move does not matter.",
        actionPrompt: "Send the message you have been avoiding.",
        cliffhanger: "Tomorrow I want to tell you what that message changed.",
      }),
    );

    const personaId = await asUser.mutation(api.game.completeOnboarding, {
      name: "Amani",
      age: "29",
      city: "Nairobi",
      currentChapter: "Learning to stop hiding in vague plans",
      primaryArc: "love",
      miraculousYear: "A year where I tell the truth sooner",
      avoiding: "hard conversations",
      afraidWontHappen: "a peaceful, mutual relationship",
      draining: "doomscrolling and overthinking",
      timeline: "5_years",
      archetype: "wise",
      firstVoice: "future_self",
      voicePreset: "ember",
      futureChildOptIn: false,
      significantDates: [],
    });

    expect(personaId).toBeTruthy();

    const checkInId = await asUser.mutation(api.game.saveCheckIn, {
      dateKey: "2026-05-01",
      word: "threshold",
      note: "I know what I need to say",
    });

    expect(checkInId).toBeTruthy();

    const generation = await asUser.action(api.game.generateDailyTransmission, {
      dateKey: "2026-05-01",
      localNow: "2026-05-01T08:00:00+03:00",
    });

    expect(generation.generated).toBe(true);
    expect(generation.transmissionId).toBeTruthy();

    const choice = await asUser.mutation(api.game.recordChoice, {
      dateKey: "2026-05-01",
      choice: "toward",
      prompt: "Send the message you have been avoiding.",
    });

    expect(choice.outcome.summary).toBe("You faced the hard thing.");

    const state = await asUser.query(api.game.getState, {
      dateKey: "2026-05-01",
    });

    expect(state.persona?.name).toBe("Amani");
    expect(state.persona?.lastTransmissionDateKey).toBe("2026-05-01");
    expect(state.todayCheckIn?.word).toBe("threshold");
    expect(state.todayTransmission?.status).toBe("text_ready");
    expect(state.todayTransmission?.title).toBe("A voice from the line");
    expect(state.todayTransmission?.text).toContain("threshold");
    expect(state.recentTransmissions.length).toBeGreaterThan(0);
    expect(state.systemSignals.stabilityTitle.length).toBeGreaterThan(0);
    // The close reads its gate from the state query, so a reload still knows
    // the day is finished (see `DayClose`).
    expect(state.todayChoice).toBe("toward");
    // Today's own letter must never be reported as yesterday's. The state
    // builder used to take `recentTransmissions[0]`, which on a first day is
    // today's letter — so a brand-new account was told it had an unanswered
    // yesterday it could not have written (docs/craft-pass.md, pass 17).
    expect(
      state.recentTransmissions.some((t) => t.dateKey === "2026-05-01"),
    ).toBe(true);
    expect(state.yesterdayAccountability).toBeNull();
  });

  // Pass 9 — the close. Two promises the surface makes to the reader, both
  // checkable here: saving a note from one door must not erase what the other
  // door saved, and the note must be the thing the next letter answers first.
  it("keeps a reaction and a kept note independent, and answers the note tomorrow", async () => {
    const modules = (
      import.meta as ImportMeta & {
        glob: (pattern: string) => Record<string, () => Promise<any>>;
      }
    ).glob("./**/*.*s");
    const t = convexTest(schema, modules);
    const { asUser } = await createAuthUser(t, "amani@test.com");

    mockGenerate.mockResolvedValue(
      JSON.stringify({
        title: "A voice from the line",
        text: "Amani, threshold is not the end of the road.",
        actionPrompt: "Send the message you have been avoiding.",
        cliffhanger: "Tomorrow I want to tell you what that message changed.",
      }),
    );

    await asUser.mutation(api.game.completeOnboarding, {
      name: "Amani",
      age: "29",
      city: "Nairobi",
      currentChapter: "Learning to stop hiding in vague plans",
      primaryArc: "love",
      miraculousYear: "A year where I tell the truth sooner",
      avoiding: "hard conversations",
      afraidWontHappen: "a peaceful, mutual relationship",
      draining: "doomscrolling and overthinking",
      timeline: "5_years",
      archetype: "wise",
      firstVoice: "future_self",
      voicePreset: "ember",
      futureChildOptIn: false,
      significantDates: [],
    });

    const dayOne = "2026-05-01";
    const generation = await asUser.action(api.game.generateDailyTransmission, {
      dateKey: dayOne,
      localNow: "2026-05-01T08:00:00+03:00",
    });
    const transmissionId = generation.transmissionId;
    if (!transmissionId) throw new Error("no transmission");

    // The reply composer's door: a reaction, no note.
    await asUser.mutation(api.game.saveTransmissionResponse, {
      transmissionId,
      dateKey: dayOne,
      reaction: "landed",
    });

    // The close's door: a note, no reaction. The reaction must survive.
    await asUser.mutation(api.game.saveTransmissionResponse, {
      transmissionId,
      dateKey: dayOne,
      replyNote: "I will say the true thing before Friday.",
    });

    const afterNote = await asUser.query(api.game.getState, { dateKey: dayOne });
    expect(afterNote.todayTransmission?.response?.reaction).toBe("landed");
    expect(afterNote.todayTransmission?.response?.replyNote).toBe(
      "I will say the true thing before Friday.",
    );

    // And the other direction: a later reaction must not erase the note.
    await asUser.mutation(api.game.saveTransmissionResponse, {
      transmissionId,
      dateKey: dayOne,
      reaction: "did_it",
    });
    const afterReaction = await asUser.query(api.game.getState, { dateKey: dayOne });
    expect(afterReaction.todayTransmission?.response?.replyNote).toBe(
      "I will say the true thing before Friday.",
    );
    expect(afterReaction.todayTransmission?.response?.reaction).toBe("did_it");

    // Tomorrow: the letter opens by answering what was left for the morning.
    const dayTwo = "2026-05-02";
    await asUser.action(api.game.generateDailyTransmission, {
      dateKey: dayTwo,
      localNow: "2026-05-02T08:00:00+03:00",
    });
    const tomorrow = await asUser.query(api.game.getState, { dateKey: dayTwo });
    expect(tomorrow.todayTransmission?.continuity?.epigraphQuote).toBe(
      "I will say the true thing before Friday.",
    );
    expect(tomorrow.todayTransmission?.continuity?.epigraphLabel).toBe("you wrote back");
    expect(tomorrow.todayChoice).toBeNull();
  });
});
