# Craft pass 1 — the wait, and the reveal

> Protocol from `docs/design.md`: **change 1–2 things only per pass**, expressed
> as a diff against a rule, on one surface end to end. This pass touches one
> surface: **the arrival of a transmission** (`components/transmission-player.tsx`).
>
> Context for the choices: `docs/competitive-landscape.md`.

## Finding 1 — the reveal violated our own spec, by 12 seconds

`docs/design.md` says, in the motion budget:

> Transmission reveal: staggered word entrance, 24ms/word, ~260ms per word,
> capped ~800ms total impression. **No typewriter (reads as slow, hides length).**

The code shipped a typewriter: one character every **18ms**. For a 700-character
transmission that is **12.6 seconds before the letter is readable** — and a
character-interval reveal also reflows the paragraph on every frame, so the text
moves while you're trying to read it.

This is the most expensive latency in the product and it was self-inflicted: the
network and the model were already done. In a category where the artifact *is*
the product (see the landscape doc: everyone else's voice is either input or
read-back, ours is the letter), delaying legibility attacks the one thing we
have that competitors don't.

**Fixed.** The reveal is now a cascade of sight-breaths:

- Text is split into groups of ~4 words (`chunkWords`), one animated node per
  group — ~30 nodes for a 120-word transmission instead of 120.
- Each group fades in over 260ms, staggered 40ms, with the stagger capped at
  800ms, then the whole letter is simply *there*. Reading time is now the
  user's, not the animation's.
- Reduce-motion renders the final state immediately (the spec requires this;
  the typewriter had no reduced-motion path at all).
- Layout is final from the first frame, so nothing reflows mid-read.

Net: ~12.6s → ~1.1s to a readable letter, and it reads like a letter arriving
rather than a terminal printing.

## Finding 2 — the wait threw away the thesis

Every other AI product shows a spinner while it thinks. Ours can say **where**
the thinking is happening, because the lane is a property of the architecture
rather than a marketing claim. The wait is the moment of maximum attention and
we spent it on "Someone is reaching back…".

**Fixed.** During `status === "generating"` the arrival now carries one line,
derived from the environment rather than from optimism:

| Condition | Line | Reason |
|---|---|---|
| firebase mode, Chrome Prompt API present, Nano available/downloadable/downloading, free tier | 🖥 `Writing on this device` | The request really will be served locally |
| firebase mode, premium | ☁ `Writing through Firebase` | `PREFER_IN_CLOUD` |
| Prompt API absent/unavailable, or non-web | ☁ `Writing through Firebase` | On-device literally cannot fire; saying otherwise would be a lie the pill would immediately contradict |

It's an intent, not a claim — the pill states the fact on arrival, and the
inference panel states it per request. But a user who sees "Writing on this
device" and then "On your device" has understood the product's thesis without
being told it.

Both findings are recorded as rules in `docs/design.md` (Wait states; the
amended Reveal rule) so the next pass can't regress them.

## Pass 2 — first letter + byline (see `docs/design-research.md` §4)

- **The first letter arrives unasked.** `runTransmission()` is seed-optional; a
  persona with no history auto-receives its first transmission in the
  client-side AI modes. The old flow ended onboarding in an empty chamber that
  demanded a word before showing anything.
- **The letter dates itself.** `received 6:04 am` byline in the UI face under
  the title; dated form (`nov 22 · 6:04 am`) outside today.

## Pass 3 — the letter as an object (see `docs/design-research.md` §1, §3)

Goal: the transmission stops being a rendered string and becomes a form.

- **`components/letter.tsx`** — one typography for both render states (arrival
  cascade + settled view), which had disagreed: a 20px/900-weight system-font
  title over centred 16px copy in one, different sizes in the other. Serif
  title, 17/29 body, one axis, byline aligned with the first line.
- **Shape is derived, never stored.** ≤ 320 chars → **whisper**: italic serif,
  centred, and paced at 600/800/900ms instead of 1200/1800/1800. This is the
  first piece of arrival-format variability, and it needs no schema change — a
  short day produces a visibly different object.
- **Measure.** 560px cap (≈60 chars) on title and body, centred as a column.
  This was invisible on a phone and wrong on web, which is the judged platform.
- **Consequence as movement** (Reigns). The divergence band re-draws on every
  choice with a staggered fill, plus the magnitude and direction (`−2 steadier`).
  The client delta map is documented as a **mirror** of
  `packages/backend/convex/choice_effects.ts` — verified identical
  (toward −2, release −1, repair −1, steady 0). Flagged in the same comment that
  the server nets `delta(next) − delta(previous)`, so re-choosing can *raise*
  divergence while this readout describes a fresh line.
- **Haptic phrasing.** Four identical buzzes before the letter became one accent
  when it lands; the phases are now silent.

## Pass 4 — the rest of the corpus

The letter recipe reached the three surfaces still on the old treatment:

- **Teaser** — was the first 160 characters with `"..."` appended over a
  differently-styled card. Now the letter itself, cut off: same type, same
  measure, the cut line faded to 72% so the eye reads "there is more" instead
  of being told.
- **Cliffhanger** — was a gold card with a moon icon (a notification). Now a
  **postscript**: hairline, `P.S.` in italic serif, the line in italic serif at
  18/26. It is the last thing the voice says, so it is set the way the spec sets
  things a voice says.
- **Audio** — `components/waveform.tsx`: 40 deterministic bars (derived from the
  index, never `Math.random`, so it cannot shimmer between renders), filled to
  the playback position, tap-to-seek via an `onLayout`-measured width (works
  identically on web and native). Replaces the flat progress bar in the web
  player, which is the submission platform.

## Pass 5 — the voice is an object, and the letter answers

Two changes on one surface (the settled/re-opened letter), both of which were
rule violations rather than ideas:

**Change 1 — the letter is no longer gated, and the voice is named.**
Every settled view used to open on a 3-line teaser with a `Read full text`
button: a card, a border, centred italic 15px, and a tap between the reader and
the thing they came for. The research's second consequence is precisely the
opposite ("read fast, feel slow"), and the teaser also silently gated the
write-back composer — which now follows the letter directly.

What replaced it is the framing the audio always deserved. The voice gets a
small-caps part label (`a voice message`, then `the voice, again` once heard)
with a hairline out to the measure edge; the body is labelled `transcript`;
and if there is no voice, there is no `transcript` label. A voicemail you can
read is the product in one frame, and the labels say so without a single chip,
pill or badge.

**Change 2 — the letter answers something, visibly.**
The line already computed continuity and then hid it: `callbackLine` lived
inside the reply composer as a grey hint, and the memory link sat below the
letter as chrome. A user's own words never came back where they would mean
something — at the top of the next letter.

`buildContinuityMetadata` now also returns the *quotable* line
(`epigraphQuote`/`epigraphLabel`): their last note back, or the reaction they
gave it, in the first person. It renders above the letter — in the arrival
cascade half a beat before the title, in the settled view above the
`transcript` label — in the italic serif with a `you wrote back` / `you said`
attribution. This is the partial discharge of `docs/design-research.md` §5 item
6: our continuity was invisible, and invisible continuity reads as amnesia.

Server-side the change is two optional strings on a computed return value; the
validator and the client type carry them, and no stored document or migration
is involved.

## Pass 6 — a question from another self

The third arrival format, and the only one that needed authoring rather than
architecture. Two changes, one on each side of the same seam.

**Change 1 — one day in four, the transmission is a question.**
`isQuestionDay(historyCount)` returns true at days 4, 8, 12 … and the prompt's
length instruction is *replaced* — not supplemented — by the question block.
Both matter: a model told "40-70 words" and "one question" averages them into
neither, and the whole point is a day the line does not deliver a letter.

The day is **derived from the length of the history**, exactly like
`getLetterShape`: no schema field, no flag, no migration, and — because the
client lane (`lib/transmission-prompt.ts`, which serves QVAC and Firebase AI
Logic) and the server lane (`convex/game.transmission.ts:buildPrompt`) both
receive the same history — the two lanes agree on which day is a question day
without talking to each other. The copies are commented as mirrors; drift there
means the two lanes ask different models for different objects.

The cast rotation does the "from another self" half for free: `chooseCastMember`
already excludes recently-used voices and weights by streak, so a question day
usually arrives in a voice other than yesterday's.

**Change 2 — the question gets its own letter shape.**
`LetterShape` gains `question` (≤ 220 chars ending in a question mark). It is
the largest body type in the system — serif italic 26/37 on a 440px measure, so
the line breaks inside breath — and its title drops to small-caps label scale,
because on a question day the question is the artifact and the title is the
label. Shape stays derived: a question day the model answered with a letter
degrades into a letter instead of into a lie.

While wiring the shape through the settled view, the third and last type recipe
for the title was found and removed: the settled header set the title itself at
24px/**weight 900**/tracking −0.6, so a settled letter showed the title twice in
two different systems. The header now carries only the voice and the byline, and
the title is set once, by `LetterTitle`, on the letter's axis. `docs/design.md`'s
"never 900-weight" rule now holds everywhere, not just in the code that was
written after it.

## Pass 7 — the other end of the line

The product call: divergence must be reachable through play, not only through
neglect. Two changes, one of them a lie the UI had been telling.

**Change 1 — `release` diverges (+1).**
Every delta was ≤ 0, so five Shadow unlocks (divergence ≥ 5) were unreachable
except by missing days — a warning voice nobody could earn, and a scale whose
only upward pressure was absence. The rising move is `release`, and not by
invention: `components/divergence-gauge.tsx`'s tooltip already reads "Release:
softens, invites strange voices", `buildChoiceOutcome("release")` already says
the field "stays a little stranger", and the cast's voice-shift note already
says release makes stranger voices audible. The score was the only part of the
system that disagreed with its own copy.

Magnitude is +1, not +2: releasing consumes an open thread, so the rate is
limited by how many threads a player holds, and five releases — or a mix with
neglect — is a sane price for a strange voice. `toward −2`, `repair −1`,
`steady 0` and the missed-day `+1` are unchanged, so the converging half of the
scale still works the way it did. Both maps updated together (server +
`CHOICE_DELTA` mirror) and the gauge tooltip is now literally true.

**Change 2 — the Shadow's script is true for both causes.**
Its fallback opened with "you circling ${avoiding} and calling it patience",
which is a lie for a player who reached divergence by deliberately setting
threads down. It now opens on what was set down ("you setting things down and
calling it light — ${avoiding} still among them") and closes on picking the
smallest version back up, which is true for the neglect path too. The
constellation's unlock hint moved from "Only during sustained avoidance" to
"When the line has drifted too far". Recorded as a rule in `docs/design.md`: a
voice's script must be true for every way its trigger can fire.

Guarded by `packages/backend/convex/choice_effects.test.ts`: both directions
exist, five releases reach the Shadow threshold, three `toward` moves settle a
line at 4 back to zero, and changing a recorded choice applies the difference
(`toward → release` at score 2 lands on 5, not 3) — the assertion the old
all-non-positive model would have failed.

## Queued — next pass, in priority order

The arrival-format set is complete: **whisper**, **voice-first**, **question**,
plus the epigraph that makes a letter an answer. What is left is not arrival
work:

1. **The rising path of divergence** — decided and shipped in pass 7.
2. **Extend the waveform to native players** — the web player has it; the
   expo-audio natives still use their own status rows.
3. **The gaps competitors own** — two-way live voice on non-web (Reflection has
   it), and a browsable "what your future selves remember" (Rosebud surfaces it;
   the epigraph shows one thread, not the archive of them).
4. **Presence** — Finch's lesson is that widgets, not notifications, are the
   retention engine. Out of scope for the web submission.

## Verification — pass 5

- `tsc --noEmit`: 153 errors, unchanged (all pre-existing Convex generated-type
  noise); nothing in `transmission-player.tsx`, `letter.tsx`,
  `game.state.ts`, `game.types.ts` or `lib/futureself.ts`.
- `eslint`: the same pre-existing 8 in the touched files (6 `require()` ambient
  audio imports, one unused `useLocalTTS`, one unused `Choice`); no new ones,
  and `letter.tsx` is clean.
- `expo export --platform web`: passes — this is the judged platform.
- `npm run verify:submission`: 8/8.

## Verification for pass 1

- `tsc --noEmit`: 153 errors before and after (all pre-existing Convex/generated
  types); zero in `transmission-player.tsx`.
- `eslint`: 7 pre-existing `require()` warnings in the same file, none added.
- `expo export --platform web`: passes.
- `npm run verify:submission`: unaffected (8/8).
