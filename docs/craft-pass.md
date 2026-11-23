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

## Queued — next pass, in priority order

1. **Arrival-format variability** — the biggest untapped retention mechanic and
   it needs authoring, not architecture (a plain letter / a hear-it-first day /
   a two-line whisper / a question from another self). `docs/design-research.md` §1.
2. **Choice feedback as movement** — Reigns' lesson: the gauge should nudge on
   the swipe, and the far end should look dangerous. The deltas are already
   computed; they aren't shown as motion.
3. **The letter's body** — waveform only while playing, a scrubber that feels
   like a needle.
4. **Haptic phrasing** — one accent at arrival; four buzzes before the letter
   is rhythm without phrasing.
5. **Web measure** — `maxWidth` on display lines; the submission platform is
   web, where full-width display type stretches badly.
6. **The gaps competitors own** — two-way live voice on non-web (Reflection has
   it), and an inspectable "what your future selves remember" (Rosebud surfaces
   it; our continuity is invisible).
7. **Presence** — Finch's lesson is that widgets, not notifications, are the
   retention engine. Out of scope for the web submission.

## Verification for this pass

- `tsc --noEmit`: 153 errors before and after (all pre-existing Convex/generated
  types); zero in `transmission-player.tsx`.
- `eslint`: 7 pre-existing `require()` warnings in the same file, none added.
- `expo export --platform web`: passes.
- `npm run verify:submission`: unaffected (8/8).
