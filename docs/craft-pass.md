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

## Pass 8 — the waveform on native, and a place where the line can be read

The two items left in this file's queue that are not platform work.

**Change 1 — the scrubber reaches the native players.**
The web player got `WaveformScrubber` in pass 4 and the expo-audio players kept
their old treatment: a seven-bar animation on a fixed loop (a waveform that told
you nothing about the voice) above a flat progress bar. Both are gone. The native
player now uses the same deterministic contour, filled to `status.currentTime`,
and a tap seeks through `player.seekTo()` with a selection haptic — so the one
object that is *a voice* behaves like one on the platform the app actually ships
to, not only the one it is judged on.

The OS-speech path (free tier, native) keeps its play/stop control and no
scrubber: `expo-speech` reports no position, and a progress bar driven by a
timer would be a fabricated reading. The `transcript` label already tells the
reader what they are looking at.

**Change 2 — "what the line remembers" exists.**
`docs/design-research.md` §5 item 6 called it: Rosebud surfaces what it
remembers, we computed continuity on every request and let nobody browse it. The
new `convex/memory.ts:getMemoryLedger` returns the three things the line actually
carries — the notes the player wrote back (in order, with the letter and voice
they answered), every thread with its state, and which voices have spoken — and
`app/memory.tsx` sets them in the corpus's own vocabulary: quotes in the italic
serif, states in small caps on a hairline, totals as one line of small print at
the bottom. Nothing on the screen resembles a KPI card; a memory surface that
keeps score turns reflection into arithmetic.

Reached from the archive (a quiet row with a serif line, not a stat card) and
from the transmission's memory banner, which used to open the archive of letters
when the thing it was talking about was a *thread*.

Backend note: the query is written without `returns:`. Every `returns:` in this
repo fails to type-check because `query()` resolves to `GenericDataModel` (the
same root cause as the 150-odd pre-existing `tsc` errors), so adding it would
have added errors that mask new ones. The validator is exported as
`memoryLedgerReturnValidator`, ready to wire up when that is fixed, and the
client type in `lib/futureself.ts` carries a MIRROR warning.

## Pass 9 — the close (the day stops, and something is left for the morning)

> Surface: **the end of the day on Today** (`components/futureself-home-sections.tsx`
> → `DayClose`, rendered by `futureself-home.tsx` after `ChoiceSection`).
> Rule written first: `docs/design.md` § The close and § Register.

The diagnosis in `docs/ux-direction.md` finding 4 was blunt: the product had no
ending. You make the move, the outcome card appears, and the page continues into
progression, the weekly reflection, the story block and the archive. Nothing in
that sequence tells you the ritual is over — so the last thing that happens on a
finished day is a list of things you have not done yet.

**Change 1 — the voice gets the last word.**
`DayClose` sets one closing line in the letter's own register, at the letter's
measure (520px) and its face (upright Instrument Serif, 20/30): *"That's today,
whole. Set it down — the line is here when you bring it one word."* Beneath it, in
the small-caps micro-label the epigraph already uses, `closed · reopens in 5 hours`.
Same object shape as the top of the letter (28px gold hairline → line → label), so
the day reads as one object opening and closing. No card, no score, no button.

**Change 2 — one line kept for the morning.**
A ruled line (a margin note, not a form) and a single primary button: *Keep it.*
What is written there is today's `replyNote` — the field the reply composer already
writes — so the machine that has been quoting yesterday's notes above today's
letter (`buildContinuityMetadata` → `epigraphQuote`, and `mirroredReply` in the
prompt: *"You told me: … I have not forgotten."*) now has something deliberate to
answer. Leaving becomes anticipation, and the promise is one the product keeps.

Two details that came out of building it:

- **The input is capped at exactly 88 characters**, the epigraph's snippet width.
  A promise that the next letter quotes you cannot silently truncate you.
- **The two doors stopped fighting.** The reply composer sends a reaction; the
  close sends a note; the mutation patched both fields on every save, so saving one
  erased the other — a real data-loss bug that only surfaced because a second door
  was added. `saveTransmissionResponse` now writes only the fields it is handed.

Scope, stated plainly: this pass ends the *act*, not the *page* — progression, the
weekly reflection and the story block still follow it. Pass 10 in
`docs/ux-direction.md` is what ends the page, by moving that furniture behind the
tabs that already exist. This pass had to come first, because a page cannot be
re-stacked while its last beat is still missing.

**And a fix the gate forced.** `todayChoice` did not exist in the state query, so
"the day is finished" lived only in the mutation result in memory: reload, and the
page politely asked you to answer a question you had already answered. The close
would have been a one-shot illusion. `game.state.ts` now returns the move recorded
for the date key, and the close is gated on that.

**Verification.**

- `npm run typecheck`: 3/3 packages, 0 errors.
- `npx vitest run`: 76 tests (75 + the new one), all passing. The new test
  (`game.flow.test.ts`) pins both claims: a note saved from one door does not erase
  the reaction saved from the other, and tomorrow's `epigraphQuote`/`epigraphLabel`
  come back as *your* words — `"you wrote back"`.
- `eslint` on the three touched client files: pre-existing issues only.
- `CI=1 npx expo export --platform web`: passes.
- `node scripts/verify-submission-readiness.mjs`: 8/8.

## Pass 11 — the Sunday letter (the week, in the letter's type)

Surface: the top of Today, plus the weekly synthesis re-housed
(`components/futureself-home-sections.tsx` → `SundayLetter`, `app/archive.tsx`).

The synthesis worked and nobody would ever have found it: a card called "This
week" three screens down, three stat tiles over seven letters, and the prose
underneath them in body UI type. `docs/design-research.md` §5's rule is that the
product's own vocabulary is the letter — so the week becomes one.

`SundayLetter` sets the week as a letter: eyebrow, `LetterTitle` (*"The week, as I
remember it"*), `LetterBody` for the summary, a byline with the week's date range,
the action items in the only system type in the object (they are instructions, not
voice), and a P.S. quoting a line **the reader marked `keep_close`** — with
`from the line you kept close · 26 nov` under it, so the provenance is a fact
rather than a guess. If they marked nothing it quotes the week's last letter and
says that instead.

It visits. The object renders only while its own week is the current week, so it
arrives and leaves without needing to be dismissed, and next week's reading needs
a new synthesis rather than a stale one on the screen.

The three stat tiles are gone. A week of letters is not a dashboard, and
`followed through 4 / kept close 1 / landed 0` said less than the sentence above
them.

## Pass 12 — one mark for "me"

Surface: the hero's top-right corner (`components/you-sheet.tsx`).

The corner said "Ritual settings" and opened a form about timeline, archetype,
voice and reminders — administration where self-recognition should be — while the
four things people actually look for were scattered across that form, the archive
and a memory screen nobody had found.

Now: an initial in the hero. It opens a *sentence about you* — `Read by Ember`,
`Amani, Nairobi`, the sound switch, `what the line remembers →`, `everything else
→`. Facts about you in the voice's serif, controls in system type, hairline rows,
no cards. It is the only affordance of its kind: if a fact is not one of those
four, it does not go in the sheet.

Deviation from the doc's wording, stated: it lives in the hero, not on literally
every screen. Every session starts there, the other screens are subordinate views
with their own back affordance, and a floating mark on all of them would be the
chrome the same doc forbids.

## Pass 13 — Today is one act

Surface: the home screen, end to end, plus two tabs that now own what was taken
off it.

The screen had 16 stacked blocks and three of them reported the same three facts.
That is the whole finding (`docs/ux-direction.md` §2, §3). What it is now, in
order: hero (thesis) → Sunday letter (when a week is being read back) → the arc →
word or letter → "how do you answer?" → the close. Then the two conditional
nudges that ask for profile detail, and nothing else.

Moved, not deleted:

| Was on Today | Now |
|---|---|
| Constellation map, divergence gauge, next unlock | `/constellation` — which already had all three |
| Open threads | `/constellation` — which already had them |
| Streak risk, freeze shield, choice pattern (`RitualState`) | `/constellation`, under the voices it belongs to |
| Pinned letters, filter, memory entry row | `/archive` — which already had them |
| Weekly reflection + "synthesize this week" | `/archive`, control included via `hooks/use-weekly-synthesis.ts` |

Deleted: the evening urgency banner. Its one true fact ("the line closes at
midnight") is now the arc's eyebrow after 18:00 — one instrument, one urgency,
instead of a banner repeating what the arc already showed. The hero also stopped
reporting the day's state: its headline used to swap on whether the letter had
arrived, which made the masthead a third state reporter and meant a visitor
arriving mid-session read *"The voice has arrived / Make one small choice"* where
the thesis should be.

**A cast removed on the way.** `RitualState` reached for `recentChoices` through
`(state as unknown as {recentChoices})`. The state query now returns
`recentChoices` (choice + dateKey) and `todayChoice` as part of its validator, so
the pattern panel and the close both read declared data.

**Verification.**

- `npm run typecheck`: 3/3 packages, 0 errors.
- `npx vitest run`: 81/81.
- `eslint` on the seven touched files: pre-existing `any`/unused-vars only.
- `CI=1 npx expo export --platform web`: passes.
- `node scripts/verify-submission-readiness.mjs`: 8/8.

## Pass 14 — convergence: the register, enforced

**Surface:** repo-wide (guard) + auth, onboarding, the voicemail line, Today,
the settled letter, the archive hero, the shared share-copy. Context and
ordering: `docs/convergence-plan.md`; the critique that prompted it: a static
review that named the repo "two apps wearing one name."

**What changed, by phase:**

- **The guard (phase 0).** `scripts/verify-design-register.mjs` lints the
  lintable parts of `docs/design.md` — weight ≥800, raw white/black `rgba`
  literals, accent gradients, emoji, cold-register alerts (warn-only). The
  pre-commit hook blocks a staged file that carries them; the census prints
  what remains. Baseline at creation: 420 blocking violations. After this
  pass: 195, none on a judge-path file.
- **The first five minutes (phase 1).** Auth lost the typewriter tagline and
  the breathing orb aura (both named anti-patterns) and promises honestly.
  Onboarding shipped ux-direction pass 9: a scripted letter interleaved after
  name + city, remaining questions framed as answering it, the `1/7` counter
  and gold-pill CTAs replaced by a hairline progress and quiet "Continue",
  suggestions as italic-serif whisper lines, a privacy line where the most
  intimate question is asked, and audio armed on first gesture on web.
- **The paywall transplant (phase 2).** The "Agents at work" staged pipeline
  is deleted outright — the spec forbids staged ticks in bold. Credits
  counters, the AWAKENED badge, the milestone progress bar, and the second
  purple gradient are gone; entitlement is a state in small caps on a
  hairline, and the wait names the pipeline's real stage in one line.
- **The close stays closed (phase 3).** Nudges moved above `DayClose` so a
  finished day's last line is the voice's; the streak/divergence mini-stats
  are off Today's hero (they repeat the Voices tab — § One act per screen).
- **Craft sweep (phase 4).** A settled letter runs zero ambient loops
  (drifting postscript, breathing aura, pulsing status pill — removed, not
  tuned). Choice cards no longer spring-bounce on select. Share copy dropped
  🔮/✨ and the streak-brag frame. User-facing save errors render in-register
  (`setError`) instead of `Alert.alert`; `PRESS_SCALE` is the spec's 0.98.
- **Scoped burn-down (phase 5).** Every file a judge touches is clean under
  the ratchet: `futureself-home.styles.ts` (the ~114-violation whale),
  `signal.tsx`, `bottom-nav`, `memory`, `you-sheet`, `archive` (stat tiles →
  totals in small print). The 7-stop divergence band ramp now has one copy in
  `design-tokens.ts` (`DIVERGENCE_BAND_COLORS`), shared by the hero tint and
  the gauge.

**Verification.**

- `tsc --noEmit` in `apps/default`: 0 errors.
- `verify-design-register --staged` on every touched file: 0 blocking.
- Repo census: 195 blocking violations remaining, all off the judge path
  (football, drills, challenge, landing, constellation, settings sheets) —
  visible in `npm run verify:design`, burning down under the ratchet.

## Pass 15 — the error lands where the act happened; the last reachable files

Surface: the two sheets (settings + profile), Today's wiring, and the twelve
files a judge reaches in one tap that pass 14's scoped burn-down deferred.
Prompted by a review of pass 14 that found one regression and one
under-scoped definition of "judge-path."

**Change 1 — a failed save reports inside the sheet it failed in.**
Pass 14 replaced `Alert.alert` with `setError` for sheet saves — correct
register, wrong placement: the error line lives at the bottom of Today's
scroll, behind the modal that is still open. A reader whose settings save
failed saw nothing until they closed the sheet and scrolled past the close.
Both sheets now take an `error` prop and set it between the form and the
footer, visible without scrolling; Today clears it on close and on the next
attempt. Rule ratified in `docs/design.md` § Wait states ("an error lands
where the act happened").

**Change 2 — "judge-path" widened to every surface a judge can reach.**
Pass 14's phase-5 list was the linear demo path; a judge also taps the Voices
tab, opens the settings sheet from the you-sheet, and watches the inference
panel — the demo's proof beat — all of which were still on the old register.
Swept, weights capped at 700 and white/black rgba resolved through tokens:
`constellation.tsx`, `constellation-map.tsx`, `ritual-state.tsx`,
`inference-lane-panel.tsx`, `timeline-morph-strip.tsx`, `morphing-avatar.tsx`,
`avatar-reveal.tsx`, `waveform.tsx`, `cold-start-progress.tsx`,
`static-noise-view.tsx`, `selfie-consent-sheet.tsx`, `ui/primary-button.tsx`,
plus both sheets in change 1. Pressed styles that faded opacity now compress
to `PRESS_SCALE` only ("a fading button reads as disabled"). And the second
accent family died in its last hiding place: the settings sheet's purple
"Become Awakened" CTA is now the gold primary material, matching the
voicemail surface's treatment.

**Verification.**

- `npm run typecheck` (forced, uncached): 3/3 packages, 0 errors.
- `npx vitest run` **from `packages/backend`** — the `@/lib/*` aliases only
  resolve under `packages/backend/vitest.config.ts`, so a root-level run
  fails to load five test files; earlier passes recorded "81/81" without
  recording the cwd. From the right directory: 81/81.
- `CI=1 npx expo export --platform web`: passes.
- `npm run verify:submission`: 8/9 — the WARN is the census, now **106**
  blocking violations (195 before this pass), all in deliberately deferred
  surfaces: football, drills, challenge, landing, share-card, the architecture
  diagram.
- `eslint` on the fifteen touched files: pre-existing only (unused imports,
  `require()` asset loads, two `any`s), each verified present at HEAD.
- Census of the swept files: zero hits under every rule.

## Pass 16 — every beat shows its speaker; continuity is one strip

Surface: Today (hero, letter, choice), Voices, Archive, Memory, onboarding —
plus the demo video's cold open. Prompted by review: the product read as a
stranger talking about nothing, and the video's captions didn't match its
voiceover. Rule written first: `docs/design.md` § Every beat shows its
speaker, extended with the continuity clause.

**Change 1 — the speaker is on every beat.** Hero names tonight's voice
(avatar 44 + `X is on the line tonight` + `Answering your word "…"`); the
choice header names the voice that will remember the move; story rows show
avatars beside titles. Locked Voices show the portrait dimmed with a lock
badge instead of a lock icon, and every one of the 18 cast members now has a
one-line human story (`AURA_DESCRIPTIONS` completed — the 12 missing voices
no longer fall back to "A voice from your future"). Locked cards lead with
the story and a plain path ("Keep answering nightly — this voice draws
closer") instead of raw unlock logic. Archive hero shows recent voice
portraits; memory's "voices that have spoken" is portrait + name + count.
Onboarding's text steps show the future-self portrait with "A future you is
listening." Choice outcomes rewritten plain with tomorrow's follow-up, and
each choice card carries its tomorrow-promise underneath
(`CHOICE_TOMORROW`: toward → "Tomorrow asks how it went", etc.). Cold hero
gets the primer: what / why / how in one breath with three faces.

**Change 2 — continuity is one strip, above the letter.** `StorySoFarStrip`
(avatar 28 + `Yesterday you wrote "…" — tonight X answers. Tomorrow follows
up on your choice.`) renders inside `TransmissionSection` whenever
`continuity.epigraphQuote` exists. The settled letter now quotes the epigraph
*before* its title, matching the arrival cascade — both sightings of the
letter agree that the letter is an answer. No new surface, no new state: the
quote is yesterday's `replyNote`, already computed.

**Change 3 — the video opens with the primer.** `VO-SCRIPT.md` v4: line 1 is
the product thesis verbatim ("A short letter from your future, about today —
so tomorrow isn't decided by fog"), captions in `index.html` and the
`hook.html` on-screen words updated to match. Old `vo.wav` is stale by
declaration — re-record before rendering, do not ship.

**Verification.**

- `npx tsc --noEmit` in `apps/default`: 0 errors.
- `npm run verify:design`: 99 blocking (was 106), all off judge-path
  (football, drills, challenge, landing, share-card, architecture diagram).
- Census of the touched files: zero hits under every rule.

## Queued — next pass, in priority order

The arrival-format set is complete: **whisper**, **voice-first**, **question**,
plus the epigraph that makes a letter an answer. What is left is not arrival
work:

1. **The rising path of divergence** — decided and shipped in pass 7.
2. **The gaps competitors own** — two-way live voice on non-web (Reflection has
   it). The browsable-memory gap is closed (pass 8).
3. **Presence** — Finch's lesson is that widgets, not notifications, are the
   retention engine. Out of scope for the web submission.
4. **The pre-existing Convex typing** — done: 153 → 0 errors, eight live bugs
   found and fixed. See `docs/typecheck.md`.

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

---

# Craft pass 17 — the word is answered, and the lane follows the task

> Protocol: 1–2 changes, one surface, rule written before code. This pass touches
> **the wait between committing a word and receiving the letter**
> (`components/transmission-player.tsx` — the arrival sequence) and the routing
> beneath it (`lib/firebase-ai.ts`). Rules ratified in `docs/design.md` § Wait
> states.

## Finding — the free tier's headline promise was invisible, and the wait was dead air

Two faults, one root.

**One: `PREFER_ON_DEVICE` and `PREFER_IN_CLOUD` were selected by the tier for
every surface.** That is right for the letter and wrong for everything short. A
production report (12,524 generations across 836 users, Jan 2026) measured
**41 % eligibility** for Chrome's on-device model — so 59 % of free users were
already being served cloud — and found the on-device lane **6× slower** than the
cloud model it fell back to, on a **1.8 B / 6 K-context** model. Where Nano *was*
available, `PREFER_ON_DEVICE` made the free tier slower and worse written than
the fallback: the better your hardware, the worse your letter.

**Two: the wait produced nothing.** Committing a word swapped the receive card
for a placeholder, showed one line about which lane would serve it, and then
nothing until the letter landed. Every second of that is attention spent on an
empty surface — and the product's whole claim is that someone is *answering*.

## Change 1 — route by task, not only by tier

`getHybridModel` now takes an explicit `mode`, and `TaskJobOptions` lets a
surface state its own lane:

| Surface | Mode | Why |
|---|---|---|
| Daily transmission, weekly synthesis | `PREFER_ON_DEVICE` (free) / `PREFER_IN_CLOUD` (Awakened) | the letter is the artefact; the tier is the lane |
| The word, answered | `ONLY_ON_DEVICE` when `availability()` says available, else `ONLY_IN_CLOUD` (flash-lite) | its entire value is *now*; a silent fallback would be a lie about the feature |
| Native short path | `expo-ai` first, cloud second | the JS SDK cannot reach ML Kit from React Native |

`PREFER_*` is deliberately **not** used for short work. A preference that falls
back silently is fine when the artefact matters and wrong when immediacy is the
promise — so short surfaces ask a real question first
(`probeOnDevice()` → `available | downloadable | downloading | unavailable |
absent`, normalising Chrome's older `readily` / `after-download` / `no` too) and
then commit. A device that said "available" and then failed falls to the cloud,
and the panel records both requests.

## Change 2 — the voice answers the word while the letter is written

`answerWord()` returns one sentence in the letter's register — second person,
≤18 words, no advice, no question, no praise — and the arrival renders it under
the gathering line, with its lane in small caps (`answered on this device` /
`answered through Firebase`). It is fired in parallel and never awaited: if it
fails, the letter is unaffected and the beat simply does not appear.

The routing shows itself here: one session now exhibits **two lanes doing two
different jobs** on one screen — the reply (short, local when possible) and the
letter (long, tier-selected) — which is the thing `#BuildHybridAI` scores and
the thing a tier-only split could not demonstrate.

Grades: `lib/inference-telemetry.ts` gained an `acknowledgement` surface so the
reply appears in the lane panel as its own request, with the lane that actually
served it.

## Also fixed — a first-day account was accused of a failure it could not commit

Walking the flow on the built web bundle surfaced a bug no document had:
immediately after the first letter, a brand-new account showed *"Yesterday's
transmission is still waiting for a response."* `buildStateReturn` derived
"yesterday" as `recentTransmissions[0]`, and on a first day that is **today's**
letter — so the app told a reader who had written nothing to answer a letter
they had allegedly ignored. It is now the first transmission whose `dateKey`
differs from today's, with a regression test asserting both halves (today's
letter is present in `recentTransmissions`, `yesterdayAccountability` is null).
This is the first thing a judge sees, so it belonged in this pass.

## Verification

- `npx tsc --noEmit` in `apps/default`: 0 errors.
- `npm run test`: 9 files, 81 tests, all passing (the suite was red before this
  pass on a stale summary string — `choice_effects.ts` ships "You faced the hard
  thing.", the test expected an older sentence; expectation corrected to the
  shipped copy).
- `npx expo export --platform web --clear`: passes (the judged platform).
- `npm run verify:design` on the touched files: no hits under any rule.
- `probeOnDevice()` measured against real Chrome 158 on this machine: the API is
  present **without** an origin-trial meta token (it is GA, so the token the
  earlier plan treated as mandatory is not needed), and `availability()` returns
  `unavailable` on an 8 GB M3. The short surface therefore routes to
  `ONLY_IN_CLOUD` here and says so — the correct behaviour, not a defect to hide.

---

# Craft pass 18 — a first day begins with an act

> 1–2 changes, one surface (`components/futureself-home.tsx`), rule ratified in
> `docs/design.md` § One act per screen.

## Finding — the product's own act was the one thing a new reader never did

`futureself-home.tsx` generated the first letter automatically on mount, for a
reason written in the code: *"a new user who finishes onboarding and lands on an
empty chamber has seen no product yet."* That reason expired two passes ago.
Onboarding now **opens with a generated letter** ("Alex — I found you in London,
and the line opened…"), so the artefact is on screen before the ritual begins.

What the auto-letter still cost was the ritual itself: a first-day reader never
gave a word, never saw the line answer it, and never met the chamber the whole
product is built around. It also meant the pass-17 reply could never appear on
day one — no word, no answer — which is why that beat went unobserved.

## Change — the chamber is where day one starts

The auto-generation effect is gone. The chamber now opens on a first day,
prefilled from the word onboarding already seeded (`completeOnboarding` writes
`beginning`), so the act is one tap rather than a decision. Everything downstream
was already built for it: the lane row, the reply, the letter, the choice, the
close.

Verified end to end on the built web bundle against the production backend: a
fresh account completes onboarding and lands on **"Say one word."** with
`beginning` in the field; a hold commits; the letter arrives on the FIREBASE lane.

**One honest limitation.** The reply is gated on the arrival ceremony, and the
arrival reveals as soon as the text is ready. On a fast cloud lane the letter can
arrive before the short reply does, so the line is skipped. It is designed for the
case it was built for — an on-device letter, which is ~6× slower than the cloud
model while the reply is local and instant — and it degrades to invisible rather
than to wrong. Captured in the network log during verification: the reply is a
real request (`maxOutputTokens: 120`, its own system prompt) issued before the
letter's, so the routing fires; only the display window is timing-dependent.

---

# Craft pass 19 — the backdrop that was never mounted

> One surface (`components/ui/atmosphere-background.tsx`), one mount point
> (`app/index.tsx`). Rules ratified in `docs/design.md` § Materials.

## Finding — the "single ambient scene" did not exist

`docs/design.md` has described the atmosphere for weeks: *"two slow aurora layers
behind content (`AtmosphereBackground`), tinted by divergence band."* The
component exists, is 122 lines long, and **nothing imported it**. Every screen
wrapped itself in the same three-stop `LinearGradient` (`#080A17 → #11162B →
#21172D`), which is the whole reason the app reads as sterile: there was no
backdrop, only a background colour.

Two further faults inside the dead component, both found by measuring rather than
looking:

1. **It bailed on web** — `if (reduceMotion || Platform.OS === "web") return;` —
   so even once mounted it would have been still on the only platform the product
   is judged and filmed on.
2. **It had no material.** Two `View`s with `borderRadius: 999` and a solid
   `rgba(...,0.07)`, drifting ±40px over 11s. No blur, no falloff, no luminance
   variation: below the threshold of perception even when it moved.

## Change

- Mounted in the app shell, under the grain and above the gradient.
- Three blurred fields (`filter: "blur(90px)"`, 620–880px) on separate periods
  (13s / 17.5s / 22s) with travel that can actually be seen (up to 190px) and an
  opacity range that carries luminance, not just position.
- Nine — now eleven — embers: 2–4.4px points on 15–29s clocks, rising 36–66px,
  seeded deterministically by index so a re-render never teleports one.

## Verification — measured, because a backdrop is the one thing a diff cannot show

Two frames of the built web bundle, 4.2s apart, cropped to the content area:

| | mean pixel Δ | max Δ | pixels changed >2 |
|---|---|---|---|
| before (unmounted) | 0.01 | 31 | 0.1% |
| after (mounted, tuned) | **0.28** | **93** | **0.3%** |

Computed styles confirm the mechanism rather than inferring it: the three fields
report `filter: blur(90px)` and their transforms move between samples
(`matrix(1.06,…, 129.85, -53.47)` → `matrix(1.02,…, 40.45, -16.66)`), opacity
0.90 → 0.70. So it is lit, it is moving, and it is moving on web.

The 0.3% is honest rather than disappointing: most of a Today frame is opaque
card, and the fields only own the margins. It is deliberately a room, not a
screensaver.

---

# Craft pass 20 — the night is printed, not lit

> One asset (`assets/images/night-dither.png`), one component
> (`components/ui/night-dither.tsx`), one mount. Rules ratified in
> `docs/design.md` § Materials.

## Finding — "grain" was a soft photograph, not a mark

`ScreenGrain` lays the generated paper swatch under everything at 0.05. It is
honest paper *photography* — a continuous-tone image — and at that opacity it
reads as a faint smudge rather than as print. `visualizing-dithering-codrops`
supplies the missing idea in one line: a mark decides for itself,
`step(threshold, luminance)`. Ordered dithering is why a halftone looks like ink
on paper instead of light on glass.

## Change

- `night-dither.png`: a 32×32 tile carrying an 8×8 Bayer matrix, 4px cells, RGBA
  with transparent holes — 115 bytes, generated by script, checked in so it can
  be re-tuned by changing one number.
- `NightDither`: `resizeMode="repeat"`, default 0.06, mounted in the app shell
  above the atmosphere and under content.
- Reports itself honestly in its own header: it does **not** adapt to the
  luminance behind it, so it is a printed tooth over the ground, not true
  dithering of the light. Calling it dithering in code comments and shipping a
  constant threshold would be the usual lie.

## Verification — hide it and measure the difference

Same page, same viewport, 400ms apart, only the tile's parent hidden:

| | mean \|Δ\| (0–255) | max Δ | pixels changed >2 |
|---|---|---|---|
| dither alone | 4.0 | 17 | 38.5% |
| dither + paper swatch | 7.0 | 34 | 81.4% |

So it is present, subtle, and evenly spread — a tooth, not a pattern. (First
probe read `opacity: 0` and looked like a bug; it was measuring the inner `<img>`
RN Web keeps at zero while the *parent* div carries 0.06 and the repeated
background. Measure the painted node, not the one the selector finds.)

# Craft pass 21 — the voice settles into the page

> `components/waveform.tsx`, two call sites. Rule ratified in
> `docs/design.md` § Motion budget.

## Finding — a finished voice looked identical to a paused one

The waveform is the best object in the app while it plays and a dead control the
moment it ends: forty bars stopped at full height, still coloured "played",
inviting a tap that starts it again. `TextCharacterAnimations` #13 (the recording
turning into words) is the right reading — the voice should close, and leave the
letter as what remains.

## Change

- `WaveformScrubber` takes `collapsed`; each `WaveBar` owns its own settle
  (`scaleY → 0.06`, `opacity → 0.1`) driven by `revealDelayMs(index, bars,
  { budgetMs: 420, field: "sweep" })`.
- Web player collapses at `progress >= 0.999`; native player on `hasEnded`.
- The field, not a `delay(index * 40)` constant: sweep reads as one gesture
  closing left to right. Reduced motion jumps to the settled state.
- `client-lib/reveal-timing.test.ts` pins the field's two promises — nothing
  outlives its budget, and the order means something (sweep monotone with an
  accelerating tail; radial unimodal, ends last).

## Verification — what is and is not proved

The settle is engine work (reanimated), so what a unit test can hold is the
timing field, and that is what the nine new tests hold. The animation itself was
verified by reading the call sites, **not** by watching a clip end: the
automation lane has no synthesised audio, so "play a letter to the end" is a
human step. Stated plainly rather than implied as tested.

# Craft pass 22 — a revision the letter admits to

> `lib/letter-mends.ts` (new, pure), one call site (`futureself-home.tsx` at the
> attach point), one margin (`MendMargin` in `transmission-player.tsx`). Rule
> ratified in `docs/design.md` § The letter.

## Finding — every generative product rewrites in silence

The letter is the product, and the product was quietly editing it: stripping
markdown the model emitted, and — if a letter ran long — shipping it long. There
was no path at all for the one failure that destroys the fiction: a sentence
where the model stops being a person from 2041 and becomes a language model.
("As an AI…" would have gone straight into the letter.)

The obvious fix is to detect and rewrite. That would be wrong the way most
generative-product polish is wrong: a second, cheaper voice editing the first,
with both claiming to be the same future self. In a letter, a correction is
*visible* — struck, kept in the margin — so the honest version is to delete and
admit, never to author.

## Change

- `mendLetter(text, maxChars = 1400)` returns `{ text, struck }`, where `struck`
  holds whole sentences **verbatim from the model's output**. Two repairs:
  register breaks (a short, explicit list) and length (cut at the last full
  sentence inside the ceiling — never mid-word, and never a slice of a single
  over-long sentence).
- Rendering cleanup (fences, `**`, `_`, backticks, heading marks, stray spaces)
  happens and is deliberately **not** reported: it revises no words.
- Applied at the single attach point both client lanes share, so local and
  Firebase letters are mended identically. The struck sentences go to session
  state and render as `MendMargin`: a gold hairline, `I struck a sentence`
  (count when plural), opening onto the sentence in italic gold with a
  strike-through and the caption `written first, taken back`.
- Session-only, stated in code: the archive holds the letter as filed. A mend is
  a fact about the moment it arrived.

## Verification

`client-lib/letter-mends.test.ts` — 8 tests, all green: a clean letter is
returned untouched; markdown is stripped without being called a revision; a
register break is removed **and** the remaining sentences survive in order;
over-length cuts at a sentence boundary with `text.length <= ceiling`; a single
over-long sentence is never sliced; and a property test asserts every struck
sentence is a substring of the input and absent from the output (invents
nothing). Non-string payloads do not throw on the attach path.

**Not proved:** the gold margin rendering in the running app. It was reached for
by forcing `struck` non-empty in the built bundle, which needed a live letter to
sit beside; on this machine the letter lane stalled in the arrival ceremony
(`in motion`, then no settled transcript) and the render was never captured.
That stall is worth knowing on its own — see the note below.

## Note — the arrival ceremony can hang, and a demo cannot

While trying to capture the margin, a fresh account received a letter, the
arrival showed its card and the text (766 chars, `FIREBASE`), and then never
resolved to the settled letter: the body stayed on `Your first transmission is
in motion.` for 40+ seconds. The arrival waits on audio; when the audio path
does not answer, the ceremony has no exit. Not caused by this pass, and not
fixed by it — recorded here because a judged demo runs exactly this path.

# Craft pass 23 — the archive becomes correspondence

> `app/archive.tsx`, `components/memory-archive-section.tsx`, and a small
> `shape="object"` extension to `components/avatar-reveal.tsx`. Rules ratified
> in `docs/design.md` § Positioning, § Memory, and § Motion budget.

## Baseline — the archive explained the drawer before showing it

Before this pass, the archive's opening surface carried roughly forty words of
orientation before the first letter: a title, a helper sentence, a duplicated
count, the memory-link explanation, and the archive section's own explanatory
copy. The rows then repeated `Transmission 01`, `Tap to reopen`, small circular
avatars, and full-sentence inference receipts. It was legible, but it behaved
like a database table with atmosphere around it.

## Change

- The archive screen now sits in an 820px measure instead of stretching across
  desktop windows. The hero is one line of fact (`7 letters kept`), one action
  (`Reopen one.`), and a right-hand cluster of the voices' objects. On narrow
  screens the objects scale down rather than overflowing.
- `AvatarReveal` can render the canonical cast images as square object
  portraits (`shape="object"`) rather than cropping every object into an
  avatar coin. Circular rendering remains the default everywhere else.
- Archived rows are physical correspondence first: paper grain across the
  whole row, a fold hairline, the voice's object at readable size, a small
  gold seal, a postmark line, a serif title, and the cliffhanger in italic
  serif. Pinned rows lift slightly; opening a row deepens the paper and shows
  the filed letter in the letter's typography.
- Lane provenance is now a compact ink stamp: `DEVICE · GEMINI NANO · 240MS ·
  0 BYTES` or `CLOUD · GEMINI 3.8 FLASH · 1.4S`. It remains visible on every
  seeded judge letter without turning each row into a telemetry sentence.
- The separate pinned/recent summary pills are gone; their counts live in the
  filter chips themselves. `Tap to reopen`, `Transmission 01`, and the helper
  subtitle were removed or compressed.

## Verification

- `npx tsc --noEmit -p apps/default/tsconfig.json`: clean.
- `npm run build`: clean production web export.
- Browser-checked the production export at desktop and mobile widths in
  `/archive?demo=day30`: the object cluster stays inside the hero, the lane
  stamps remain readable, and the expanded/collapsed rows render without the
  paper texture stopping halfway across the row.

## Remaining debts deliberately left in place

The rows are still rectangular shells rather than a true overlapping drawer;
the related-signals module inside an opened row still uses the older reporting
visual language; and the weekly card has not yet been re-staged. Those are
later Night Desk passes, not silent completions claimed here.

# Craft pass 24 — Today opens on the object, not the explanation

> `components/futureself-home-sections.tsx` (`HeroSection`). Rules ratified in
> `docs/design.md` § Positioning and § Motion budget.

## Baseline — the first screen narrated the ritual before staging it

The Day-30 hero opened as a bordered dashboard card: a status pill, a truncated
north-star pill, the product thesis, a second explanatory sentence, then a
nested voice row with a 44px circular avatar and another instruction. Before
the letter or the act, the screen had already spent roughly forty interface
words saying what the scene could have shown.

## Change

- The hero is no longer a card. Its border, panel fill, padding bulk and heavy
  shadow are removed so the night background becomes the desk rather than a
  framed dashboard. The divergence band is now a fine thread, not a glowing
  card edge.
- Tonight's canonical object is the first large visual act: 112px, square in
  the object-portrait treatment introduced by the archive pilot, seated in a
  restrained warm pool rather than a generic glowing orb.
- The voice is named in one factual line: `FUTURE SELF · answering
  “threshold”`. When no letter exists, the same line becomes `waiting for your
  first word` or `the line is quiet`; the old What/Why/How primer block and the
  nested voice-card are gone.
- The thesis and instruction are compressed to two short lines: `A letter from
  a self who made it.` and `One word. One letter. One choice.` The hero now
  stays inside the Night Desk copy budget even with the north-star pill and
  utility marks present.

## Verification

- `npx tsc --noEmit -p apps/default/tsconfig.json`: clean.
- `npm run build`: clean production web export.
- Browser-checked `/` in Day-30 judge mode at desktop and mobile widths: the
  object renders large and legible, the compressed copy fits, and the hero no
  longer reads as a bordered card.

## Remaining debts deliberately left in place

The north-star pill still truncates awkwardly, the judge bar is not yet part
of the Night Desk visual grammar, and the Sunday letter still begins with a
conventional section header. The receive/wait/arrival states below the hero
are Passes 2–3, not completed here.

# Craft pass 25 — the wait belongs to the object, not an orb

> `components/transmission-player.tsx` and the receive ritual in
> `components/futureself-home-sections.tsx`.

## Baseline — the ceremony still spoke generic AI

The arrival cascade already had the right physical ingredients — a wax seal, a
crack of light, lane-honest waiting copy, and a staggered letter reveal — but
its center was still a breathing gold orb built from two glowing circles. The
receive ritual also pulsed its microphone halo continuously, even when nothing
was being said. Both motions asked for attention without representing a state.

## Change

- The arrival cascade now centers the speaking voice's canonical object in the
  lamp pool. The warm aura remains only during `gathering`, where it represents
  attention collecting; the generic pulsing orb rings and core are removed.
- The settled transmission header uses the same square object portrait as the
  archive instead of cutting the object into a circular avatar. Its supporting
  copy is reduced to `Writing about your actual day.`
- The receive ritual's explanatory process line (`1 word tonight → a letter by
  morning → 1 choice…`) is removed. The act itself already says `Say one word.`
  and `Future-you does the rest.`
- The microphone halo no longer breathes forever. It rests at scale 1 and
  gathers only while speech recognition is active; silence is visually still.

## Verification

- `npx tsc --noEmit -p apps/default/tsconfig.json`: clean.
- Production web export: clean.
- Browser-checked the Day-30 receive state after `Write live letter`: the
  compressed input ritual renders below the hero without the removed process
  line. The arrival object path is code-verified; a full live arrival still
  depends on App Check/Firebase availability in the browser environment.

## Remaining debts deliberately left in place

The wax seal asset remains the same white-centered seal used before this pass,
and the known live-generation hang risk is architectural rather than visual.
This pass removes the generic orb but does not claim to solve Firebase/App
Check reliability.

# Craft pass 26 — memory becomes marginalia

> `app/memory.tsx`.

## Baseline — memory explained itself like a report

The memory ledger already had the right ingredients — italic serif notes,
small-caps thread states, and small-print totals — but it opened with a
three-line explanatory paragraph and stretched full-width on desktop. Voices
were still circular avatar thumbnails, visually unrelated to the object cast
used by the archive and Today.

## Change

- The header is compressed to one line: `Notes, threads, and voices — carried
  forward.` The screen now sits in a 680px reading measure.
- Notes back are staged as marginalia: a short gold rule, then the user's own
  words in italic serif, then the filing metadata. No card or dashboard tile is
  added.
- Voices that have spoken now use 48px square object portraits, so memory
  preserves the same physical cast as the archive, Today, and constellation.

## Verification

- `npx tsc --noEmit -p apps/default/tsconfig.json`: clean.
- Production web export: clean.
- Browser-checked `/memory?demo=day30` on the production export: notes read as
  marginalia, the measure stays narrow, and object portraits render in the
  voices section.

## Remaining debts deliberately left in place

Threads still use the older left-border treatment, and the empty state remains
a filled panel. The memory surface is quieter, but it is not yet a fully
physical pinboard or annotated desk object.

# Craft pass 27 — the constellation keeps the same objects

> `app/constellation.tsx`, `components/timeline-morph-strip.tsx`,
> `components/morphing-avatar.tsx`, and `components/constellation-map.tsx`.

## Baseline — the sky reverted to avatar coins

The constellation had the strongest environment in the product — the night-sky
field, procedural star map, timeline morph, and divergence gauge — but its
voices were circular avatar coins. The morphing strip, star nodes, active voice
cards, and locked voice cards all visually severed the objects from the cast
used elsewhere. It also explained the mechanic in prose before letting the sky
carry it.

## Change

- The constellation header is reduced to `The sky above the same desk.` The
  timeline instruction is reduced to `Touch a voice.`
- `MorphingAvatar` now supports the same `shape="object"` treatment as
  `AvatarReveal`. The timeline morph strip uses it, so the morph is a transition
  between canonical objects rather than portrait coins.
- Star-map nodes use object portraits inside softened square halos. Locked
  voices remain dim symbolic points rather than gaining object presence before
  they are on the line.
- Active and locked voice cards use object portraits. Locked-voice hints are
  compressed to `Already whispering.` or `Drawing closer.`
- The screen is constrained to a 760px measure on desktop.

## Verification

- `npx tsc --noEmit -p apps/default/tsconfig.json`: clean.
- Production web export: clean.
- Browser-checked `/constellation?demo=day30`: the timeline strip, star map,
  and voice cards use the object language while the night-sky field remains
  intact.

## Remaining debts deliberately left in place

Some canonical object images still have very dark circular negative space, so
the object treatment can read subtly at small sizes. The divergence gauge and
voice-description cards remain report-like; this pass establishes continuity
rather than redesigning the whole sky.

# Craft pass 28 — the entrance starts with the first object

> `components/auth-screen.tsx`.

## Baseline — the first thing was a radio orb

The entrance already had the right strategic hierarchy — Day-30 first, full
onboarding second — and the morphing constellation behind it. But the central
mark was a generic radio orb, while the surrounding cast images were cropped
into small circles. The first screen therefore introduced the product as an app
icon rather than as the desk/object world the rest of the Night Desk pass is
building.

## Change

- The central mark is now the canonical Future Self object: a square object
  portrait in a restrained warm pool.
- The rotating constellation portraits use softened square frames instead of
  circular avatar crops, matching the object language without adding motion or
  copy.
- The CTAs and account sheet are unchanged; this is visual continuity, not a
  change to the judge path or authentication flow.

## Verification

- `npx tsc --noEmit -p apps/default/tsconfig.json`: clean.
- Production web export: clean.
- Browser-checked `/` unauthenticated: the entrance renders the object first,
  the primary Day-30 CTA remains dominant, and the account path is unchanged.

## Remaining debts deliberately left in place

The orb style names have been left where they now describe the container/pool
rather than the removed radio icon; renaming them is cleanup, not behavior. No
new generated assets were needed for this pass because the canonical object
cast already covers the entrance, archive, memory, and constellation.

# Craft pass 29 — the wait has an exit

> `lib/inference-timeout.ts`, `components/futureself-home.tsx`,
> `components/transmission-player.tsx`. Implements an existing rule rather than
> adding one — `docs/design.md` § Wait states already said a hidden wait is
> indistinguishable from a hang, and that an unknown duration must be spoken
> honestly.

## Baseline — the ceremony could not end without an answer

Every generation await was one promise with no clock on it. When the lane
never settled — a stalled network, an SDK negotiation that never resolved —
the arrival ceremony's phases finished and the screen went quiet forever: no
letter, no failure, no way back except leaving. Dead air after the last
whisper was also the slow-lane experience even when nothing was wrong.

## Change

- **The exit.** `withTimeout` bounds every generation await at ninety seconds
  (`GENERATION_TIMEOUT_MS`) and rejects into the existing failure surface —
  the Firebase form carries the lane-log inspector with it. It does not cancel
  the underlying work: a letter that lands after the deadline is still filed,
  because late mail is mail and the mutations are idempotent.
- **The truth while waiting.** Once the ceremony's phases end and the letter
  has not landed, the measure now says *"Still writing — this can take a
  minute."* — the sentence the design rule already prescribed — instead of
  dead air.
- **Attestation failures are named.** When App Check is what failed, the
  failure card says what that means — automation and proxied networks are
  turned away; ordinary desktop Chrome passes — because production was
  verified working on both lanes in a normal browser the same day, and a raw
  Firebase string would read as a broken build.

## Verification

- `client-lib/inference-timeout.test.ts`: five tests covering fast resolution,
  fast failure, never-settling rejection, late-resolution discard, and the
  budget's honesty bounds. 109/109 backend tests pass.
- `npx tsc --noEmit -p apps/default/tsconfig.json`: clean.
- Live production verification in ordinary desktop Chrome (the same day):
  free lane receipted `GEMINI-3.5-FLASH-LITE · CLOUD FALLBACK · 4.2S`,
  Awakened lane `GEMINI-3-FLASH-PREVIEW · AWAKENED CLOUD LANE · 7.8S`.

## Remaining debts deliberately left in place

If the network itself is dead, `cancelLocalTransmission` can fail too, leaving
the placeholder row visible beneath the failure card — the retry recycles it,
and the failure card with its acts is visible either way, so the deeper
cleanup is deferred rather than silently wrong.
