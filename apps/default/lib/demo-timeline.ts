/**
 * demo-timeline.ts — "Step into Day 30": a lived-in timeline for judges.
 *
 * The #BuildHybridAI judging surface has a problem: the product is a ritual,
 * and a ritual is day 30, not minute 3 — but a judge cannot sign up and live
 * thirty days of it. This store answers that honestly. It seeds one fully
 * crafted timeline (Maya, London, a 30-day streak, a constellation with six
 * voices on the line, seven archived letters, three open threads, a Sunday
 * letter still current) and then hands it to the REAL screens — no mock
 * components, no canned letters beyond the archive itself.
 *
 * What is fake and what is not:
 * - The seeded history is written content, exactly like a real archive.
 * - Every inference path is 100% real: `generateFirebaseTransmission`,
 *   `answerWord`, `reflectConfessionLocally`, the TTS lanes, the Live API.
 *   `demoStageFreshTransmission` exists so a judge can generate a brand-new
 *   live letter at any moment — the day's "already arrived" state is a
 *   choice, never a lock.
 * - Persistence is session-local: choices, notes back and new letters update
 *   this store, not Convex, because there is no account to write to.
 *
 * Activates automatically on web with `?demo=day30` in the URL, or via
 * `enterDemoTimeline()` (the auth screen's "Step into Day 30" button).
 */

import { useSyncExternalStore } from "react";
import type { Id } from "@/convex/_generated/dataModel";
import type {
  CastMember,
  Choice,
  ChoiceOutcome,
  GameState,
  MemoryLedger,
  TransmissionState,
} from "@/lib/futureself";
import { getLocalDateKey } from "@/lib/futureself";

// ─── The seeded timeline ─────────────────────────────────────────────────────

const DAY_MS = 24 * 60 * 60 * 1000;

function dayKeyAgo(daysAgo: number): string {
  return getLocalDateKey(new Date(Date.now() - daysAgo * DAY_MS));
}

function timeAgo(daysAgo: number, hour = 6): number {
  const d = new Date(Date.now() - daysAgo * DAY_MS);
  d.setHours(hour, 12, 0, 0);
  return d.getTime();
}

function threadId(n: number): Id<"narrativeThreads"> {
  return `demo_thread_${n}` as Id<"narrativeThreads">;
}

function archivedTransmission(fields: {
  n: number;
  daysAgo: number;
  castMember: CastMember;
  title: string;
  text: string;
  actionPrompt: string;
  cliffhanger: string;
  inferenceSource: "on_device" | "in_cloud";
  inferenceModel: string;
  inferenceLatencyMs: number;
  epigraphQuote?: string;
  epigraphLabel?: string;
  reaction?: "landed" | "not_quite" | "did_it" | "keep_close";
  replyNote?: string;
}): TransmissionState {
  const createdAt = timeAgo(fields.daysAgo);
  const dateKey = dayKeyAgo(fields.daysAgo);
  return {
    id: `demo_t_${fields.n}`,
    dateKey,
    castMember: fields.castMember,
    title: fields.title,
    text: fields.text,
    actionPrompt: fields.actionPrompt,
    cliffhanger: fields.cliffhanger,
    audioUrl: null,
    status: "ready",
    inferenceSource: fields.inferenceSource,
    inferenceModel: fields.inferenceModel,
    inferenceLatencyMs: fields.inferenceLatencyMs,
    response:
      fields.reaction || fields.replyNote
        ? {
            id: `demo_r_${fields.n}`,
            transmissionId: `demo_t_${fields.n}`,
            dateKey,
            reaction: fields.reaction,
            replyNote: fields.replyNote,
            createdAt: createdAt + 45 * 60 * 1000,
          }
        : null,
    continuity: fields.epigraphQuote
      ? {
          epigraphQuote: fields.epigraphQuote,
          epigraphLabel: fields.epigraphLabel ?? "you wrote back",
        }
      : null,
    memory: null,
    createdAt,
  };
}

const todayKey = getLocalDateKey();

const DAY30_TRANSMISSION: TransmissionState = {
  id: "demo_today",
  dateKey: todayKey,
  castMember: "future_self",
  title: "The door you keep walking past",
  text: "Maya — you wrote tired again on a Tuesday, which is still the most honest day of your week.\n\nThirty days on the line and the shape of it is clear: you do not lack discipline, you lack one threshold crossed before the day starts taking. The studio is not far. It was never far. What is far is the version of you who keeps deciding tomorrow is a better day to begin.\n\nToday, open the file before you open anything else. Five minutes. That is the whole ask.",
  actionPrompt: "Open the project file for five minutes before noon.",
  cliffhanger:
    "Tomorrow the mentor writes about what a five-minute start becomes in a month. Stay close.",
  audioUrl: null,
  status: "ready",
  inferenceSource: null,
  response: null,
  continuity: {
    epigraphQuote: "I want the next version of me to feel less defended.",
    epigraphLabel: "you wrote back",
  },
  memory: null,
  createdAt: timeAgo(0, 6),
};

function buildDemoState(): GameState {
  return {
    persona: {
      id: "demo_persona_maya",
      name: "Maya",
      age: "34",
      city: "London",
      currentChapter: "Between the safe job and the work that is actually hers",
      primaryArc: "purpose",
      miraculousYear: "A year where the studio work paid the rent and she stopped apologising for wanting it",
      avoiding: "Showing the work to anyone who could say no to it",
      afraidWontHappen: "That she spends another decade being almost",
      draining: "Meetings that produce minutes, not work",
      timeline: "5_years",
      archetype: "builder",
      firstVoice: "future_self",
      selectedVoiceId: "ember",
      selectedVoiceName: "Ember",
      selectedVoiceDescription: "warm, intimate, certain",
      futureChildOptIn: false,
      themes: ["unfinished work", "courage in small doses", "the studio"],
      wounds: ["a decade of almost"],
      goals: ["finish the first real project", "show it to one person"],
      peopleMentioned: ["Daniel", "her sister"],
      significantDates: ["the day she rented the studio"],
      streak: 30,
      streakFreezeCount: 1,
      timelineDivergenceScore: 2,
      towardCount: 14,
      steadyCount: 7,
      releaseCount: 5,
      repairCount: 4,
      unchosenVoices: ["the_ghost", "the_ceiling"],
    },
    todayCheckIn: {
      id: "demo_checkin_today",
      dateKey: todayKey,
      word: "threshold",
      note: "The studio door again. I keep walking past it.",
      createdAt: timeAgo(0, 7),
    },
    todayTransmission: { ...DAY30_TRANSMISSION },
    todayChoice: null,
    recentChoices: [
      { choice: "toward", dateKey: dayKeyAgo(1) },
      { choice: "steady", dateKey: dayKeyAgo(2) },
      { choice: "toward", dateKey: dayKeyAgo(3) },
      { choice: "repair", dateKey: dayKeyAgo(4) },
      { choice: "toward", dateKey: dayKeyAgo(5) },
      { choice: "release", dateKey: dayKeyAgo(6) },
      { choice: "steady", dateKey: dayKeyAgo(7) },
      { choice: "toward", dateKey: dayKeyAgo(8) },
    ],
    recentTransmissions: [
      archivedTransmission({
        n: 1,
        daysAgo: 1,
        castMember: "future_best_friend",
        title: "Same kitchen, braver hands",
        text: "Maya. You almost sent the draft to Daniel last night — I watched you hover over the button the way you used to hover at the edge of the pool at Langdon Road.\n\nHere is what I know from where I am: the version of the work you are protecting people from is kinder than the version in your head. Send the messy one. The people worth showing things to have always preferred the door left open.",
        actionPrompt: "Send Daniel the draft — the unfinished one, as it stands.",
        cliffhanger: "He replies faster than you expect. I remember the night it lands.",
        inferenceSource: "on_device",
        inferenceModel: "Gemini Nano",
        inferenceLatencyMs: 240,
        reaction: "keep_close",
        replyNote: "Still haven't sent it. Tomorrow, I think.",
      }),
      archivedTransmission({
        n: 2,
        daysAgo: 2,
        castMember: "future_self",
        title: "The forty minutes",
        text: "You gave the studio forty minutes yesterday and they were the best forty of your week. That is not a small thing — that is the whole thing.\n\nThe work does not need your best day. It needs your Tuesdays.",
        actionPrompt: "Give the studio forty minutes again — same time, no ceremony.",
        cliffhanger: "The mentor noticed the streak too. She writes soon.",
        inferenceSource: "in_cloud",
        inferenceModel: "gemini-3.8-flash",
        inferenceLatencyMs: 1400,
        reaction: "did_it",
      }),
      archivedTransmission({
        n: 3,
        daysAgo: 4,
        castMember: "future_mentor",
        title: "What your hours already believe",
        text: "Maya, I have read your month like a syllabus. Fourteen times you chose toward; you are no longer someone circling a decision — you are someone mid-crossing.\n\nOne note, because it is the only one that matters: you still book the draining meetings before the studio hours. Move the order. The work goes first, or the work goes never.",
        actionPrompt: "Move tomorrow's studio hour to before your first meeting.",
        cliffhanger: "Your shadow has an opinion about this. It will come when the line drifts.",
        inferenceSource: "on_device",
        inferenceModel: "Gemini Nano",
        inferenceLatencyMs: 310,
        reaction: "landed",
      }),
      archivedTransmission({
        n: 4,
        daysAgo: 7,
        castMember: "future_partner",
        title: "The person who stayed",
        text: "Maya — it is Sunday evening here and the flat smells like the pasta you only make when the week went well.\n\nYou keep waiting to become someone who deserves the quiet life you are building. You are already her. You were her the night you stopped performing tired and just went to bed.",
        actionPrompt: "Cook the slow dinner tonight — no phone on the counter.",
        cliffhanger: "Next week the letters get stranger. One of them you will need.",
        inferenceSource: "in_cloud",
        inferenceModel: "gemini-3.8-flash",
        inferenceLatencyMs: 1200,
        replyNote: "Made the pasta. He noticed.",
      }),
      archivedTransmission({
        n: 5,
        daysAgo: 12,
        castMember: "shadow",
        title: "The arithmetic you avoid",
        text: "Maya. I am the version of you that keeps the receipts you will not read.\n\nEleven years of almost is not bad luck — it is a system that works perfectly. Every day you spend preparing to begin is a day the system wins. You already know this. I only say it because you asked the line for honesty.",
        actionPrompt: "Name one thing you have been calling 'almost ready' for a year.",
        cliffhanger: "I will come back if the drift returns. I always do.",
        inferenceSource: "on_device",
        inferenceModel: "Gemini Nano",
        inferenceLatencyMs: 280,
        reaction: "not_quite",
      }),
      archivedTransmission({
        n: 6,
        daysAgo: 18,
        castMember: "alternate_self",
        title: "The road with the other name",
        text: "Maya — on my line you took the permanent contract in 2019. The pension is real. So is the flat with the good light. So is the two-degrees-of-quiet you feel at 3pm on weekdays.\n\nI do not write to warn you. I write to tell you the door you are standing at is the door I would trade a decade to reach. Walk through yours so I can stop looking at mine.",
        actionPrompt: "Write down what the safe version of this year would cost.",
        cliffhanger: "The friend on your line heard this too. She writes tomorrow.",
        inferenceSource: "in_cloud",
        inferenceModel: "gemini-3.8-flash",
        inferenceLatencyMs: 1600,
      }),
      archivedTransmission({
        n: 7,
        daysAgo: 29,
        castMember: "future_self",
        title: "Day one, said properly",
        text: "Maya — you set down one word tonight and it was threshold, of all the words in the language.\n\nYou do not know yet what this line becomes. That is fine. Thresholds do not ask to be understood before they are crossed.",
        actionPrompt: "Tomorrow, give the day a word again. That is the whole ritual.",
        cliffhanger: "In a month you will not believe this was day one.",
        inferenceSource: "in_cloud",
        inferenceModel: "gemini-3.8-flash",
        inferenceLatencyMs: 1300,
      }),
    ],
    constellation: [
      {
        castMember: "future_self",
        label: "Future Self",
        state: "lit",
        unlockHint: "The first voice — always on the line.",
        emotionalRegister: "warm, certain",
      },
      {
        castMember: "future_best_friend",
        label: "Future Best Friend",
        state: "lit",
        unlockHint: "Unlocked by honest answers.",
        emotionalRegister: "tender, unflinching",
      },
      {
        castMember: "future_mentor",
        label: "Future Mentor",
        state: "lit",
        unlockHint: "Draws close as the streak grows.",
        emotionalRegister: "precise, kind",
      },
      {
        castMember: "future_partner",
        label: "Future Partner",
        state: "dim",
        unlockHint: "Visits on quiet Sundays.",
        emotionalRegister: "domestic, steady",
      },
      {
        castMember: "alternate_self",
        label: "Alternate Self",
        state: "dim",
        unlockHint: "Arrives when the line holds two roads.",
        emotionalRegister: "wistful, lucid",
      },
      {
        castMember: "shadow",
        label: "The Shadow",
        state: "dim",
        unlockHint: "Only speaks when the line drifts.",
        emotionalRegister: "cold, honest",
      },
      {
        castMember: "future_child",
        label: "Future Child",
        state: "locked",
        unlockHint: "Far down the line — keep the streak alive.",
        emotionalRegister: "clear, short",
      },
      {
        castMember: "future_stranger",
        label: "Future Stranger",
        state: "locked",
        unlockHint: "A road you have not brushed yet.",
        emotionalRegister: "oblique, brief",
      },
      {
        castMember: "the_ghost",
        label: "The Ghost",
        state: "quiet",
        unlockHint: "Stirs if the streak breaks.",
        emotionalRegister: "faint, accusing",
      },
      {
        castMember: "the_grandfather",
        label: "The Grandfather",
        state: "locked",
        unlockHint: "The far voice — a long line still to walk.",
        emotionalRegister: "patient, far-seeing",
      },
    ],
    openThreads: [
      {
        id: threadId(1),
        title: "The unsent draft",
        seed: "Daniel asked twice for the early version. It sits in a folder named final_v3_actuallyfinal.",
        castMember: "future_best_friend",
      },
      {
        id: threadId(2),
        title: "The meeting that eats the morning",
        seed: "Every Monday the status call swallows the only clear hour. Nobody would notice it gone.",
        castMember: "future_mentor",
      },
      {
        id: threadId(3),
        title: "Her sister's question",
        seed: "'When do I get to see the studio?' — asked kindly, answered vaguely, twice.",
        castMember: "future_partner",
      },
    ],
    systemSignals: {
      stabilityTitle: "The line holds",
      stabilityNote: "Thirty days unbroken — divergence sits at a slight drift, not a break.",
      voicePressureTitle: "The quiet voices are listening",
      voicePressureNote: "The ghost stays quiet while the streak holds. Keep it that way.",
      threadPressureTitle: "The unsent draft is the loudest thread",
      threadPressureNote: "Two voices have pointed at it in ten days.",
      approachingEventTitle: "The grandfather draws closer",
      approachingEventNote: "A far voice — rare, and worth the wait.",
      approachingEventTone: "rare",
    },
    reactionStreaks: {
      keepCloseCount: 3,
      didItCount: 2,
      landedCount: 4,
    },
    yesterdayAccountability: {
      actionPrompt: "Send Daniel the draft — the unfinished one, as it stands.",
      reaction: "keep_close",
      followedThrough: false,
    },
    currentSynthesis: {
      id: "demo_synthesis_1",
      weekStartDateKey: dayKeyAgo(6),
      summary:
        "This week, you stopped rehearsing and started arriving. The studio got your mornings instead of your leftovers, and the letters show it — the voices write to someone who is mid-crossing, not still on the shore.",
      actionItems: [
        "Move the studio hour before the first meeting, every day this week.",
        "Send the unfinished draft to Daniel before Sunday.",
      ],
      createdAt: timeAgo(3, 20),
    },
  };
}

function buildDemoLedger(): MemoryLedger {
  return {
    notes: [
      {
        responseId: "demo_r_1",
        transmissionId: "demo_t_1",
        dateKey: dayKeyAgo(1),
        castMember: "future_best_friend",
        title: "Same kitchen, braver hands",
        note: "Still haven't sent it. Tomorrow, I think.",
        createdAt: timeAgo(1, 22),
      },
      {
        responseId: "demo_r_4",
        transmissionId: "demo_t_4",
        dateKey: dayKeyAgo(7),
        castMember: "future_partner",
        title: "The person who stayed",
        note: "Made the pasta. He noticed.",
        createdAt: timeAgo(7, 21),
      },
      {
        responseId: "demo_r_9",
        transmissionId: "demo_t_9",
        dateKey: dayKeyAgo(10),
        castMember: "future_mentor",
        title: "Order of operations",
        note: "The meetings only win because I let them go first.",
        createdAt: timeAgo(10, 23),
      },
      {
        responseId: "demo_r_12",
        transmissionId: "demo_t_12",
        dateKey: dayKeyAgo(16),
        castMember: "future_self",
        title: "Two honest mornings",
        note: "I want the next version of me to feel less defended.",
        createdAt: timeAgo(16, 22),
      },
      {
        responseId: "demo_r_15",
        transmissionId: "demo_t_15",
        dateKey: dayKeyAgo(24),
        castMember: "future_self",
        title: "The studio key",
        note: "Paid the deposit. No telling anyone until there is work on the walls.",
        createdAt: timeAgo(24, 21),
      },
    ],
    threads: [
      {
        threadId: "demo_thread_1",
        title: "The unsent draft",
        status: "open",
        castMember: "future_best_friend",
        seed: "Daniel asked twice for the early version. It sits in a folder named final_v3_actuallyfinal.",
        createdAt: timeAgo(9),
        updatedAt: timeAgo(1),
      },
      {
        threadId: "demo_thread_2",
        title: "The meeting that eats the morning",
        status: "open",
        castMember: "future_mentor",
        seed: "Every Monday the status call swallows the only clear hour. Nobody would notice it gone.",
        createdAt: timeAgo(11),
        updatedAt: timeAgo(4),
      },
      {
        threadId: "demo_thread_3",
        title: "Her sister's question",
        status: "open",
        castMember: "future_partner",
        seed: "'When do I get to see the studio?' — asked kindly, answered vaguely, twice.",
        createdAt: timeAgo(14),
        updatedAt: timeAgo(7),
      },
      {
        threadId: "demo_thread_4",
        title: "The permanent contract",
        status: "resolved",
        castMember: "alternate_self",
        seed: "The offer in 2019 that the other road took. Answered, finally, by the studio deposit.",
        createdAt: timeAgo(28),
        updatedAt: timeAgo(18),
      },
      {
        threadId: "demo_thread_5",
        title: "The quiet Sunday",
        status: "quiet",
        castMember: "future_self",
        seed: "One day a week with no ritual, on purpose — set down, not abandoned.",
        createdAt: timeAgo(20),
        updatedAt: timeAgo(13),
      },
    ],
    voices: [
      { castMember: "future_self", count: 11, lastDateKey: todayKey },
      { castMember: "future_best_friend", count: 5, lastDateKey: dayKeyAgo(1) },
      { castMember: "future_mentor", count: 4, lastDateKey: dayKeyAgo(4) },
      { castMember: "future_partner", count: 3, lastDateKey: dayKeyAgo(7) },
      { castMember: "alternate_self", count: 2, lastDateKey: dayKeyAgo(18) },
      { castMember: "shadow", count: 1, lastDateKey: dayKeyAgo(12) },
    ],
    totals: {
      letters: 30,
      notes: 5,
      openThreads: 3,
      quietThreads: 1,
    },
  };
}

// ─── Store ───────────────────────────────────────────────────────────────────

interface DemoStore {
  active: boolean;
  state: GameState;
  ledger: MemoryLedger;
}

let store: DemoStore = {
  active:
    typeof window !== "undefined" &&
    window.location.search.includes("demo=day30"),
  state: buildDemoState(),
  ledger: buildDemoLedger(),
};

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function update(next: Partial<DemoStore>) {
  store = { ...store, ...next };
  emit();
}

function updateState(patch: (state: GameState) => GameState) {
  update({ state: patch(store.state) });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useDemoTimelineActive(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => store.active,
    () => false,
  );
}

export function useDemoGameState(): GameState {
  return useSyncExternalStore(
    subscribe,
    () => store.state,
    () => store.state,
  );
}

export function useDemoMemoryLedger(): MemoryLedger {
  return useSyncExternalStore(
    subscribe,
    () => store.ledger,
    () => store.ledger,
  );
}

export function isDemoTimelineActive(): boolean {
  return store.active;
}

export function enterDemoTimeline(): void {
  update({ active: true });
}

export function exitDemoTimeline(): void {
  update({ active: false });
}

/**
 * Re-open the chamber for a live generation. Clears today's letter and
 * choice and seeds the check-in word — so "Write live letter" always lands
 * a judge one tap from a real AI Logic request, never behind a
 * "reopens in X hours" lock.
 */
export function demoStageFreshTransmission(): void {
  updateState((state) => ({
    ...state,
    todayTransmission: null,
    todayChoice: null,
    todayCheckIn: {
      id: `demo_checkin_${Date.now()}`,
      dateKey: getLocalDateKey(),
      word: "threshold",
      note: "",
      createdAt: Date.now(),
    },
  }));
}

/**
 * Mark today's letter as in-flight while the REAL `generateFirebaseTransmission`
 * call runs — the arrival cascade is the real component, so it gets a real
 * "generating" record to animate against.
 */
export function demoSetGenerating(
  castMember: CastMember,
  word: string,
  note?: string,
): void {
  updateState((state) => ({
    ...state,
    todayCheckIn: {
      id: `demo_checkin_${Date.now()}`,
      dateKey: getLocalDateKey(),
      word,
      note,
      createdAt: Date.now(),
    },
    todayChoice: null,
    todayTransmission: {
      id: `demo_today_${Date.now()}`,
      dateKey: getLocalDateKey(),
      castMember,
      title: "Tuning the signal",
      text: "",
      actionPrompt: "",
      cliffhanger: "",
      audioUrl: null,
      status: "generating",
      inferenceSource: null,
      response: null,
      continuity: null,
      memory: null,
      createdAt: Date.now(),
    },
  }));
}

/** Attach the real generated letter to today's slot. */
export function demoCommitGeneratedTransmission(
  generated: {
    title: string;
    text: string;
    actionPrompt: string;
    cliffhanger: string;
    inferenceSource?: string | null;
  },
  castMember: CastMember,
): void {
  updateState((state) => {
    const transmission: TransmissionState = {
      id: `demo_today_${Date.now()}`,
      dateKey: getLocalDateKey(),
      castMember,
      title: generated.title,
      text: generated.text,
      actionPrompt: generated.actionPrompt,
      cliffhanger: generated.cliffhanger,
      audioUrl: null,
      status: "ready",
      inferenceSource: generated.inferenceSource ?? null,
      response: null,
      continuity: state.todayTransmission?.continuity ?? null,
      memory: null,
      createdAt: Date.now(),
    };
    return {
      ...state,
      todayTransmission: transmission,
      recentTransmissions: [transmission, ...state.recentTransmissions],
    };
  });
}

/** Clear the in-flight record when the real generation failed. */
export function demoCancelGenerating(): void {
  updateState((state) => ({ ...state, todayTransmission: null }));
}

const DIVERGENCE_DELTAS: Record<Choice, number> = {
  toward: -2,
  repair: -1,
  steady: 0,
  release: 1,
};

const COUNT_KEYS: Record<Choice, "towardCount" | "steadyCount" | "releaseCount" | "repairCount"> = {
  toward: "towardCount",
  steady: "steadyCount",
  release: "releaseCount",
  repair: "repairCount",
};

/** The demo twin of `game.recordChoice` — same outcome shape, local state. */
export function demoRecordChoice(choice: Choice): ChoiceOutcome {
  const countKey = COUNT_KEYS[choice];
  updateState((state) => ({
    ...state,
    todayChoice: choice,
    recentChoices: [
      { choice, dateKey: getLocalDateKey() },
      ...state.recentChoices,
    ].slice(0, 12),
    persona: state.persona
      ? {
          ...state.persona,
          [countKey]: (state.persona[countKey] ?? 0) + 1,
          timelineDivergenceScore:
            state.persona.timelineDivergenceScore + DIVERGENCE_DELTAS[choice],
        }
      : state.persona,
  }));

  const outcomes: Record<Choice, ChoiceOutcome> = {
    toward: {
      summary: "The line steadies.",
      detail:
        "Moving toward it is the loudest signal the line reads. The voices that write about work you actually do will write more often now.",
      stabilityImpact: "Divergence eases — the drift slows.",
      voiceShift: "The mentor and the self draw closer.",
      threadImpact: "The unsent draft feels nearer to done.",
    },
    steady: {
      summary: "The line holds its course.",
      detail:
        "Keeping faith is not standing still — it is choosing the rhythm over the surge. The line reads it as trust in the crossing.",
      stabilityImpact: "Divergence unchanged — steady is its own answer.",
      voiceShift: "The quiet voices stay quiet.",
    },
    release: {
      summary: "Something is set down.",
      detail:
        "Releasing widens the line's field — it makes room, and rooms get filled. A drift is not a loss; it is a rearrangement.",
      stabilityImpact: "Divergence rises — the line rearranges around the space.",
      voiceShift: "The shadow takes a half-step closer.",
      threadImpact: "One thread goes quiet for a while.",
    },
    repair: {
      summary: "A thread is mended.",
      detail:
        "Repair pulls the line back toward centre — the kind of move that never shows on a chart and always shows in the letters.",
      stabilityImpact: "Divergence eases — mending quiets the drift.",
      voiceShift: "The partner and the friend draw closer.",
      threadImpact: "The thread you aimed at feels lighter.",
    },
  };
  return outcomes[choice];
}

/** The demo twin of `game.saveTransmissionResponse` — updates the letter and the ledger. */
export function demoSaveResponse(payload: {
  reaction?: "landed" | "not_quite" | "did_it" | "keep_close";
  replyNote?: string;
}): void {
  const replyNote = payload.replyNote?.trim() || undefined;
  const response = {
    id: `demo_response_${Date.now()}`,
    transmissionId: store.state.todayTransmission?.id ?? "",
    dateKey: getLocalDateKey(),
    reaction:
      payload.reaction ?? store.state.todayTransmission?.response?.reaction,
    replyNote: replyNote ?? store.state.todayTransmission?.response?.replyNote,
    createdAt: Date.now(),
  };
  updateState((state) => {
    if (!state.todayTransmission) return state;
    return {
      ...state,
      todayTransmission: {
        ...state.todayTransmission,
        response,
      },
    };
  });

  if (replyNote && store.state.todayTransmission) {
    const transmission = store.state.todayTransmission;
    update({
      ledger: {
        ...store.ledger,
        notes: [
          {
            responseId: response.id,
            transmissionId: response.transmissionId,
            dateKey: response.dateKey,
            castMember: transmission?.castMember ?? "future_self",
            title: transmission?.title ?? "Today's letter",
            note: replyNote,
            createdAt: response.createdAt,
          },
          ...store.ledger.notes,
        ],
        totals: { ...store.ledger.totals, notes: store.ledger.totals.notes + 1 },
      },
    });
  }
}
