# Design research — game design, product design, UI/UX

Researched 2026-11-23 (Tavily + primary sources). Companion to
`docs/competitive-landscape.md` (who else is out there) and `docs/design.md`
(the spec we build against). This file is *why* the spec says what it says, and
the backlog that follows from it.

The premise: the first build optimised for **proving the AI works**. The
product now needs to optimise for **being returned to**, which is a different
discipline — one that games have been running longer than productivity apps.

---

## 1. Game design: what the medium already solved

### Lifeline (3 Minute Games, 2015) — the closest structural ancestor

A story told entirely through **push notifications from a character who is
waiting for you in real time.** The designer (Jukka Jokela) states the two
pillars: *"short encounters and meaningful choices that can all be made from
the watch, or the phone lockscreen."* The game opens with three lines —
*"Hello? Is this thing working? Can anyone read me?"* — and a choice. No
tutorial, no setup, no empty state.

Why it matters here: our object is the same object (a message from someone who
isn't here), with voice and serialization on top. Lifeline is the proof that
the *waiting* is the mechanic, not the obstacle — reading is asynchronous, and
the pause between beats is what makes the next notification an event.

**Adopted:** the first letter arrives without ceremony (see §4, change 1).
**Still to take:** every beat answerable at the lock screen; the pause treated
as authored pacing rather than latency.

### Reigns (Nerial, 2016) — the best model for our choice mechanic

Its engine is *"two-sided meters between two ditches, fed by double-edged
binary choices."* You do not maximise a meter — **depletion and excess both
kill you**, so the skill is holding a band. Consequences land immediately, as
visible movement.

Our `timelineDivergenceScore` (0–6) is already band-shaped, and the app already
reads it as drift toward a *shadow* future. But the feedback is not as legible
as a Reigns swipe: the player should see the meter *move* at the moment of the
choice, and understand that both ends are dangerous.

**To take:** a per-choice delta readout on the gauge (the code already computes
`choiceOutcome` and divergence deltas — surface them as movement, not as a
number that changed). Reference: Reigns' card → meter nudge → next card, all
in under two seconds.

### Animal Crossing — the daily reset as a design object

Real-world time is load-bearing: the day turns over (5am in New Horizons), the
shop restocks, buildings take a day. The design intent is explicitly to stop
you chewing through content and to **refresh appetite**. Time-gating reads as
generosity when the thing behind the gate is worth waiting for.

**Adopted:** the letter now dates itself (`received 6:04 am`) — a letter that
timestamps is a letter that *arrived*, which is what makes an archive read as
correspondence rather than a log.
**To take:** make the day boundary explicit in the UI (the app already has a
`dateKey` day model): "tomorrow's letter arrives at 6am" rather than an
undifferentiated streak.

### Variable reward schedules — the honest version

The research on streaks is blunt: a bare streak counter is a *fixed* schedule
and behaves like one. What earns returns is **variability layered on a stable
ritual** — one source describes the pattern as "check-ins that arrive as a text
one day and a call the next."

We have the ingredients and don't use them: transmission text, synthesized
voice, the Live conversation, whispers, cliffhangers, cards. Every day resolves
to the same shape.

**To take (highest-value game-design change left):** *arrival format varies by
day* — a plain letter, a letter you can only hear first, a two-line whisper, a
day that opens with a question from a different self. Same ritual, different
object. Cheap to author because the cast and the modes already exist.

### What to *not* import

Points, badges, gem currencies, loss-framed countdowns, "streak freeze for
$0.99". Finch gets away with a pet because the pet *is* the product; our
equivalent is the cast, and the cast should never be reduced to a mascot that
guilts you. The design spec's word for this is silence.

---

## 2. Product design: the numbers that change decisions

| Finding | Source | Consequence |
|---|---|---|
| **~50% of all subscription trial starts happen during onboarding** | RevenueCat data, cited in 2026 paywall guides | Onboarding is not a form, it's the product's first act — and the first letter belongs inside it |
| Paywall *placement* beats paywall *design*; "a plain paywall at the right moment outperforms a beautiful one shown before the moment" | Setgreet / Botsi | We already gate on a real moment (`awakened` → the live voice). Don't add an early paywall to look professional |
| "Onboarding should feel like the product"; build it "like two people talking"; don't add screens | 13 Onboarding Principles (Botsi) | Our one-field-per-screen flow is right in *form*; the problem was that it ended before the payoff |
| "If logging takes more than three seconds, completion rates fall" | Chop Dawg, habit-app guide | Hold-to-commit + word + optional note is at the edge. The note must stay optional and the word must stay one word |
| Stable states designed on purpose: empty states that instruct, skeletons that match final layout, errors that are part of the design | 2026 UI trend surveys | Our empty chamber is the first thing a new user saw. Now the first letter fills it — but the *next* empty state (a failed generation) deserves the same craft |
| Calm interfaces / "end of visual theatrics" | 2026 UX trend reports across surveys | Validates `docs/design.md`'s "silence everywhere else". Do not add ornament to feel modern |
| Material 3 Expressive: bigger shapes, containers that change shape on press | Google, 46 studies / 18k participants | Relevant only for *press* feedback on the commit button — not a licence to restyle the app |

---

## 3. UI/UX craft references

- **Editorial measure.** 50–60 characters per line is the comfortable reading
  measure; on a phone you get that by not setting text below 14–15px. Our
  letter body is 15px body copy inside a padded card — fine — but any
  full-width display line (titles, statements) needs a `maxWidth` so it doesn't
  stretch to the screen edge on a tablet or at desktop width. **This is a real
  gap on web, which is the submission platform.**
- **Haptics as composition.** The good writing on haptics treats it like music:
  one accent per event, no buzzing on every state change. The arrival sequence
  fires a light impact on *every* phase advance (four buzzes before the letter).
  That is rhythm without phrasing.
- **Sound.** Native OS speech is the free-tier voice; there is no other audio
  identity. A single, quiet "seal" sound at the moment a letter lands would do
  more for the "it arrived" feeling than any animation — but only once, and
  only on arrival.
- **Letter objects.** The byline, the serif, the dated archive: the
  correspondence metaphor is the app's strongest visual idea and it was
  under-used (a letter with no timestamp is a document).

---

## 4. What these passes actually changed

Four craft passes have run since this research, each holding to the
`docs/design.md` protocol of **1–2 changes per pass on one surface**. The full
diff for every pass lives in `docs/craft-pass.md`; this section keeps the
research-derived reasoning that produced each one.

| Pass | Surface | Change | Rule it wrote |
|---|---|---|---|
| 1 | arrival | reveal cascade instead of a 12.6s typewriter; the wait names the lane | Motion budget (amended), Wait states |
| 2 | arrival | the first letter arrives unasked; the letter dates itself | first-run rule |
| 3 | letter | the letter becomes an object (`components/letter.tsx`); choices move a band | The letter, Consequence |
| 4 | corpus | teaser = the letter cut off; cliffhanger = a postscript; audio = waveform | The letter (applied to all states) |

Pass 2 in detail, because it is the one this research most directly predicted:


**Change 1 — the first letter arrives unasked.**
Onboarding used to end in an empty chamber that demanded a check-in word
before producing anything. That is the "no product yet" state at exactly the
moment ~50% of trial starts happen, and it contradicts the ancestor design
(Lifeline hands you a message and a choice immediately).
`runTransmission()` is now seed-optional, and a persona with no transmission
history auto-receives its first letter in the client-side AI modes without a
check-in. The check-in word returns for day two, where it belongs: the word is
how *you* answer yesterday's cliffhanger.

**Change 2 — the letter dates itself.**
`received 6:04 am` (or `received nov 22 · 6:04 am` in the archive), set in the
UI face because it is a fact the system states, not something a voice says.
Cheap, and it converts the transmission from a rendered document into
correspondence.

## 5. Backlog, ranked by expected effect per unit of risk

Status as of craft pass 4 — ✅ done, ◐ partial, ○ open.

1. ✅ **Arrival-format variability** (§1): all three forms are live.
   *whisper* (≤320 chars) in pass 3; *hear it first* in pass 5 — not as a seal
   over the text (which would fight item 2's "read fast") but by making the
   voice a named object with the letter as its transcript; *a question from
   another self* in pass 6, as a derived question day (`isQuestionDay`) whose
   prompt is authored identically on both lanes, with the question getting its
   own letter shape and type scale.
2. ✅ **Choice feedback as movement** (§1, Reigns): `ChoiceLineDelta` in
   `futureself-home-sections.tsx` renders each choice's consequence as a
   staggered band with a magnitude/direction chip, mirroring
   `packages/backend/convex/choice_effects.ts`. The far end is *still* not
   dangerous (see 8).
3. ◐ **Day boundary made explicit**: the byline dates the letter
   (`received nov 22 · 6:04 am`), so a letter reads as belonging to a day. The
   forward-looking half — "the next one arrives at 6am" — is not written.
4. ✅ **Haptic phrasing** (§3): one accent at `reveal`, restrained phases, and
   a reduce-motion path that renders the final state immediately.
5. ✅ **Web measure**: the letter is set to a 560px measure and the arrival
   surface is bounded, so the judged platform no longer reads edge-to-edge.
6. ✅ **An inspectable memory** ("what your future selves remember"): Rosebud
   surfaces it; ours was invisible, and invisibility reads as amnesia. Pass 5
   quoted the reader's own last words above the next letter
   (`continuity.epigraphQuote` → `LetterEpigraph`); pass 8 built the browsable
   surface — `app/memory.tsx` + `convex/memory.ts:getMemoryLedger`, showing the
   notes back, every thread with its state, and every voice that has spoken.
7. ○ **Onboarding trim**: five screens of questions is one or two more than
   the prompt needs. Cut after the first letter is proven — and pass 2 may
   already have solved the cold-start problem the trim was aimed at.
8. ✅ **The rising path of divergence**: every choice delta used to be ≤ 0
   (`choice_effects.ts`), so play could only *steady* the line and only a
   missed day raised it — the Shadow (≥ 5) was scenery. Decided (product call,
   Nov 2026): Reigns' two-ended model. `release` is now **+1**, the one move
   that lets a thread go, matching what the gauge tooltip and the release
   outcome copy already claimed; `toward −2` / `repair −1` / `steady 0` /
   missed day `+1` are unchanged. The Shadow's unlock hint and its scripted
   fallback were re-worded so the voice is true whether the line drifted by
   letting go or by neglect.
