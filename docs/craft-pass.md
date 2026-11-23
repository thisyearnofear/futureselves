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

## Queued — next pass, in priority order

1. **Finish arrival-format variability** — whisper exists; the missing forms are
   *hear it first* (audio is the only way in until you press play) and *a
   question from another self* (a day that opens with someone else's voice).
   Both need prompt authoring, not architecture.
2. **The rising path of divergence.** Every choice delta is ≤ 0, so choices can
   only steady the line; the only way divergence rises is missing a choice the
   day before (`getCheckInProgressionUpdate`). Reigns' tension needs both ends
   reachable through play, otherwise the Shadow is scenery. **Design decision
   required before code** — it changes what the cast unlocks.
3. **Extend the waveform to native players** — the web player has it; the
   expo-audio natives still use their own status rows.
4. **The gaps competitors own** — two-way live voice on non-web (Reflection has
   it), and an inspectable "what your future selves remember" (Rosebud surfaces
   it; our continuity is invisible).
5. **Presence** — Finch's lesson is that widgets, not notifications, are the
   retention engine. Out of scope for the web submission.

## Verification for this pass

- `tsc --noEmit`: 153 errors before and after (all pre-existing Convex/generated
  types); zero in `transmission-player.tsx`.
- `eslint`: 7 pre-existing `require()` warnings in the same file, none added.
- `expo export --platform web`: passes.
- `npm run verify:submission`: unaffected (8/8).
