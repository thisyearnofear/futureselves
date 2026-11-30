# Future Selves — Design Stylecard

> Process rule (from MengTo's method): **specs beat vibes, references beat paragraphs,
> change 1–2 things only per pass.** This file is the spec. Any visual change should
> be expressible as a diff against a rule in here. If a rule is missing, add it here
> *before* changing code.

## Positioning

An intimate daily ritual, not a dashboard. The feel target is **"a letter that arrived
at night"**: editorial calm, one living scene, typography that speaks, motion that
rewards attention — and silence everywhere else.

**First run is not an empty state.** Onboarding ends with a letter already
waiting — the first transmission generates without a check-in word, seeded by the
onboarding answers. The check-in returns on day two, where it is an *answer* to
yesterday's cliffhanger rather than a toll gate before any product has been seen.
Rationale: Lifeline's opening message, and the RevenueCat finding that ~50% of
trial starts happen during onboarding (`docs/design-research.md` §2).

**A deep link is still an entrance.** Direct entry to a member surface unauthenticated
must render the entry scene (or the Day-30 preview when explicitly requested), never
a blank root or a backend error. A route that cannot show its content still owes the
reader a door.

**The path that cannot fail environmentally leads.** When the product is being
evaluated in a bounded window, the entrance's primary action is the path that
demonstrates the product without depending on device capability, network quality,
or bot scoring. Full onboarding remains available, but as the quieter path.

**The Night Desk is one place, not a set of panels.** Today is the desk, the
archive is its drawer, memory is its marginalia, and the constellation is the
sky above it. Visual state carries meaning before explanatory copy: an object,
a seal, a thread, or a change in light should say what a helper sentence was
only repeating. Copy budgets are part of the rule — no more than 45 interface
words before today's act, 12 words in an archive or memory header, and one
sentence in an empty state before the action.

Anti-patterns we are deliberately moving away from (the "generic AI app" read):

- Dark card + faint white border + rounded corners, repeated down the page
- `fontWeight: "900"` on everything (loudness as hierarchy)
- Five independent ambient loops running at once
- Every CTA as the same gold pill

## Type

Two voices, like two people:

| Role | Face | Size/Line | Weight | Where |
|---|---|---|---|---|
| **Display** | Instrument Serif (bundled, OFL) | 40/46 (hero), 32/38 (statement) | 400 | Hero statements, transmission titles, milestone words |
| **Display italic** | Instrument Serif Italic | 22/30 | 400 | Quotes, cliffhangers, whisper lines, the north-star badge |
| **UI** | System (SF/Roboto) | see scale below | 600–700 max | All controls, labels, lists, numbers |
| **Eyebrow** | System | 11/14, uppercase, tracking 2.4 | 700 | Section labels above content |

Scale (UI): display 40 · title 28 · heading 20 · body 15 · caption 13 · eyebrow 11.
Numbers that update (streak, timers) use `fontVariant: ["tabular-nums"]`.
Rules: never `fontWeight: "900"`; never system-font hero text; italic serif is for
things a *voice* says, bold UI is for things the *system* says. That distinction is
the app's whole personality model.

**Register rule (ratified in craft pass 9).** Upright display serif is the voice
*speaking* — the letter's title, its body, and the line that closes the day. Italic
display serif is the reader's own words *quoted back* — the epigraph above a letter,
the note kept for the morning, the memory ledger's quotes. Both use the same object
shape (28px gold hairline → the line → a letterspaced micro-label), so the only thing
that tells you whose words these are is the face. Italic here is never emphasis; it
is attribution.

## Composition

- Boxes are **semantic**, not decorative: a container exists because the thing inside
  is an object (the transmission, an input, a sheet). Sections that are *states or
  facts* (session arc, stats, prompts) get: eyebrow label + hairline separator +
  whitespace. No border, no background.
- **Letters date themselves.** A transmission carries a byline — `received 6:04 am`,
  or `received nov 22 · 6:04 am` outside today — in the UI face at caption size.
  It is a fact the system states, not something a voice says, so it never uses the
  display serif. Rationale: a letter with no timestamp is a document, not
  correspondence (see `docs/design-research.md` §1, Animal Crossing).
- Hairline: `rgba(255,255,255,0.06)`, exactly one style, full-width.
- One accent per screen-view. Gold is the only structural accent; pastels only carry
  meaning (choice colors), never decoration.

## The letter

The transmission is the product, so it has one typography in both places it
renders (the arrival cascade and the settled view under the player). Shared
recipe: `components/letter.tsx` — never re-style a letter locally.

- **Shape is derived, never stored.** Three shapes, all inferred from the text:
  - **whisper** (≤ 320 chars): italic serif, centred, paced fast
    (600/800/900ms phases instead of 1200/1800/1800) because a note shouldn't
    make you wait like a letter.
  - **question** (≤ 220 chars ending in `?`, i.e. a question day): the largest
    body type in the system — serif italic 26/37 on a 440px measure, so the
    line breaks inside breath — with its title dropped to small-caps label
    scale. On a question day the question is the artifact and the title is the
    label.
  - **letter**: serif title, 17/29 UI body, left-aligned on one axis with the
    byline.
  A shape inferred from content means the format can never lie: if the model
  answered a question day with a letter, it renders as a letter.
- **Measure.** Body and title cap at 560px (≈ 60 characters at 17px) and are
  centred as a column. On web — the judged platform — uncapped display type
  stretches to the viewport, which is the fastest way to look like a prototype.
- **Byline.** `received 6:04 am`, UI face, caption, lowercase. A letter that
  timestamps is a letter that arrived.
- **The whole corpus speaks one language.** Teaser = the letter cut off (same
  type and measure, cut line faded — never an appended "…"). Cliffhanger =
  a postscript (`P.S.` + hairline + italic serif), because it is the last thing
  the voice says, not a notification card. Audio = a waveform that reports
  progress and accepts a tap to seek; a flat progress bar under the most
  intimate object in the app is the old treatment.
- **No 900-weight, no centred body copy in a letter.** Both were pre-existing
  violations; the spec's rule ("never `fontWeight: "900"`", "italic serif is
  for things a voice says") applies to the letter too. The title is set **once**,
  by `LetterTitle`, on the letter's axis — a header that repeats it in its own
  type is how the last 900-weight survived five passes.
- **One day in four, the letter is a question.** `isQuestionDay(historyCount)`
  drives the prompt on both lanes (client mirror + `game.transmission.ts`) and
  replaces the length instruction rather than joining it. The day is derived
  from history length, so no schema field, flag or migration is involved.
- **The letter is never gated.** No teaser, no "read full text" tap, no
  typewriter: the artifact is what we sell, so anything that stands between a
  reader and the body is a defect (`docs/competitive-landscape.md`, "read fast,
  feel slow"). What a teaser was really gating — the write-back card — follows
  the letter instead of hiding it.
- **The letter carries an inference receipt.** Beneath the `P.S.`, one hairline
  and one quiet line reports where the letter was written — `Written on this
  machine · Gemini Nano · 0 bytes sent` on the on-device lane, `Written via
  Firebase · {model} · {lane}` in cloud, and a confession line (`Confession
  held local · 0 bytes sent`) when a confession was set down. Tapping it opens
  the inference log. When every lane fails, the letter states the failure
  plainly — a failure card with retry — and never substitutes a canned
  template for AI output. Lane labels name the request (`device first` /
  `cloud first`), never the outcome; only the receipt may claim where the
  letter was actually written. Archive rows carry that provenance as small
  print when it is known, because the archive is where a judge or reader can
  compare lanes side by side. Unlike the live receipt, archive provenance is
  static: the session inference log cannot contain historical requests, so an
  archived receipt must not pretend to open evidence it does not have.
- **The parts are named, not decorated.** The voice is introduced by a small
  caps label (`a voice message` → `the voice, again` once heard) and the body by
  `transcript`, each on the letter's axis with a hairline running out to the
  measure edge. Same vocabulary as the `P.S.`: a rule and a quiet mark, never a
  chip, pill or badge. If there is no voice, there is no `transcript` label —
  never claim a modality the build does not have.
- **A revision is shown, not hidden** (ratified in craft pass 22). Text the
  product repairs before filing — a sentence where the model broke register, a
  letter past the read budget — is kept verbatim in `lib/letter-mends.ts` and
  shown beside the letter as a gold margin line, closed by default: `I struck a
  sentence`, opening onto the struck sentence in italic gold, struck through,
  captioned `written first, taken back`. Rendering cleanup (markdown emphasis,
  fences) is never reported — it revises no words. The margin never authors:
  a struck sentence is always a string the model wrote. Session-only, because a
  mend is a fact about the moment the letter arrived, not a property of the
  archive.
- **The letter answers.** When the line knows what the reader said last time
  (`continuity.epigraphQuote`), it is quoted **above** the new letter in the
  italic serif with a `you wrote back` / `you said` attribution — in the arrival
  cascade too, half a beat before the title. Continuity that is only mentioned
  in a banner reads as amnesia; continuity quoted back as an epigraph reads as
  correspondence. The prose fields (`callbackLine`, `responseEcho`) stay in the
  reply composer where they belong; the client gets the raw quotable line.

## Consequence

A choice's consequence lands **where the choice was made**, as movement:

- The divergence band re-draws on every choice, filling left-to-right, with the
  magnitude and direction spelled out (`−2 steadier`) — Reigns' rule that a
  binary choice must move a visible band in the same glance
  (`docs/design-research.md` §1).
- The client's delta map **mirrors** `packages/backend/convex/choice_effects.ts`.
  If they diverge, the UI is lying; treat a change to one as a change to both.
- **Both ends of the line are reachable through play.** `toward −2` and
  `repair −1` converge, `steady 0` holds, **`release +1` diverges**, and a
  missed day diverges on its own. Any system where only neglect can move the
  score upward makes its far end (the Shadow, ≥ 5) scenery — a warning nobody
  can earn. The rising move is `release` because the product already said so in
  the gauge's tooltip ("invites strange voices") and in the release outcome copy;
  the score was the part that disagreed.
- **A voice's script must be true for every way its trigger can fire.** Divergence
  rises by letting threads go *or* by neglect, so the Shadow's fallback says what
  was set down rather than only what was circled.
- Haptics are phrased, not sprinkled: one accent when the letter lands, silence
  between phases.

## Memory

The line carries four kinds of memory (your notes back, your reactions, the
threads it opened, which voices have spoken). A letter shows one of them at a
time, so the product needed a place where they are browsable — `app/memory.tsx`,
"What the line remembers", backed by `convex/memory.ts:getMemoryLedger`.

- **A memory surface is not a dashboard.** No scores, no streaks, no
  "achievements". The one number the player came for (how much the line has
  kept) is small print at the bottom, in one quiet line.
- **Their words are the headline.** Notes back are quoted in the italic serif —
  the type the letter reserves for things a voice says — because they are the
  only words on that screen the player wrote themselves.
- **Status is small caps, never a badge.** `still open` / `set down` /
  `resolved` sit on a hairline like the `P.S.` mark: a thread is a state of the
  line, not a ticket in a queue.
- **A door, not a statistic.** The archive's entry point is a quiet row with a
  serif line and a chevron. Anything that looks like a KPI card belongs in a
  different product.

- **The archive is correspondence, not a table.** An archived transmission is a
  physical letter first: the object of its voice, a date like postage, and a
  quiet stamp for provenance. Rows may open into the letter, but they must not
  read as database records with avatars attached. Pinned letters are closer or
  raised; opening one is opening correspondence.
- **The empty state names what is missing, not what to buy.** "The line starts
  remembering the moment you answer your first letter."

## Materials

- Card: `COLORS.cardBg` + hairline, radius from `RADIUS` — for semantic objects only.
- Primary button: gradient border (gold → warm amber) with a specular sweep on press.
  This is the only "special material"; nothing else gets gradients.
- Atmosphere: three slow, blurred light fields behind content (`AtmosphereBackground`),
  tinted by divergence band, with nine embers drifting on their own clocks. Never
  animated faster than 8s per cycle. **Mounted at the app shell** (`app/index.tsx`)
  — a component no screen renders is not a backdrop, it is a wish; that mistake is
  why the product read as a flat three-stop gradient for weeks.
- **Light, not paint.** A field is defined by its falloff: a solid disc below ~20%
  opacity is invisible on this ground, and one that moves 40px over 11s is
  indistinguishable from still. Blur (`filter: "blur(90px)"`), travel that can be
  seen, and something alive inside it. Verify by measuring two frames 4s apart —
  if fewer than ~0.2% of pixels change, it is decoration, not atmosphere.
- The backdrop runs on **web**, always. It is the platform the product is judged
  and filmed on; a scene that only moves on native does not exist.
- **The night is printed, not lit** (ratified in craft pass 20). Ground carries a
  fine ordered-dither tooth — an 8×8 Bayer tile at 4px per cell
  (`assets/images/night-dither.png`, generated, 115 bytes) over the paper swatch,
  at 0.06 and 0.05. A texture is not a mood: it is measured by hiding it and
  diffing two screenshots (mean |Δ| ≥ 3/255, ≥ 30% of pixels moved by >2). Below
  that it is invisible; above ~0.08 it reads as noise rather than paper.

## Imagery

The cast is a ensemble of **objects, not faces**. A face that is supposed to be you
is a stranger every time the likeness misses; an object never misses. The product
is epistolary, so the cast is drawn from the writing life — letters, doors, cups,
chairs — the things that witness correspondence.

- **One art direction, frozen.** Gouache-and-graphite editorial illustration,
  matte printmaking grain, deep ink-blue indigo night, one light per frame. Warm
  amber (`#F7D38B`) for the voices that love you; cold pale rim-light for the
  voices that don't. No people, no text, no borders, centred subject, generous
  negative space. The style is locked in Recraft (`Night Letters`) and every
  cast image derives from it — no per-user drift, no stock-photo regression.
- **Objects are archetypes, not persons.** The ensemble is canonical and bundled
  with the app, generated once at design time — never per-user at runtime. Runtime
  image generation is reserved for opt-in personalization, never the critical path.
- **The object is the emotional truth of the voice.** future_self is a wax-sealed
  envelope (the arrival itself); the Shadow is a door ajar on darkness; the Ghost
  is a dust-sheeted shape — silence is a visual language, and not every future
  needs a face. The full object list lives in `docs/imagery-cast.md`; changing an
  archetype's object is a design decision, not a copy edit.
- **Imagery is material, never decoration.** Textures (paper grain, ink) may give
  surfaces physicality; nothing illustrative sits behind the letter's measure,
  and nothing generated ever carries the meaning a voice is supposed to carry.
- **Display rules.** On Night Desk surfaces — Today, the archive, memory, the
  constellation, and the entrance — canonical cast imagery renders as rounded-square
  object portraits, edge-faded into the night palette, never a white-bordered card.
  Circular rendering is reserved for legacy utility contexts, not the primary voice
  surfaces. Degraded states (the Flatlined) get absence, not a placeholder image.

### Materiality (ratified in craft pass 15)

- **The night has grain.** The paper swatch (handmade indigo paper,
  `assets/images/paper-swatch.webp`) lies under everything at ~5% opacity —
  the screen is the desk. It is a texture, not a scene: uniform, static,
  never tinted by state.
- **The letter sits on night-paper.** Inside the measure, the same swatch
  at ~10% with generous bleed past the type and no border, no radius small
  enough to read as a card. This is the ruled exception to "the letter is
  not a card": texture without container — material, not box.
- **The constellation lives in a real sky.** The one sanctioned living
  scene gets a painted ground (Night Letters deep-field,
  `assets/images/night-sky.webp`) beneath the procedural stars — texture,
  not spectacle. It never brightens with state; the stars carry the meaning.
- **The share card is a letter fragment, not a poster.** Outside the app,
  the one surface where spectacle is allowed — and it still chooses restraint:
  the night-paper ground, the quote in italic serif (a voice said it), the
  seal as the only brand mark. No badges, no day counts, no UI chrome: the
  card is evidence of correspondence, not proof of engagement.
- **The letter arrives sealed.** The wax seal (`assets/images/wax-seal.webp`,
  vector-derived, product gold) is the only image allowed inside the arrival
  cascade: visible while the voice is still gathering (liminal/gathering),
  gone the moment the type lands. A letter you watch being unsealed is mail;
  a letter that fades in is a webpage.

## Motion budget

One living scene per screen (the constellation sky on Today), plus entrance
choreography. Everything else is static. Motion has three verbs and no others:
**gather** while attention or generation collects (slow, asymmetric),
**land** when an act commits or a letter arrives (one decisive beat), and
**settle** when the voice or day recedes (a longer decay). If a movement is not
one of those verbs, it is decoration and does not ship.

- Entrance: `DURATION.normal/slow` with `EASE.out`, staggered by role (see below).
- Ambient loops allowed: constellation glows, aurora drift, audio waveform (only
  while playing). Everything else (dot pulses, breathing auras, idle halos, drifts)
  is **removed**, not tuned.
- Transmission reveal: staggered word entrance, 24ms/word, ~260ms per word, capped
  ~800ms total impression. No typewriter (reads as slow, hides length).
  *Implementation:* text is chunked into sight-breaths of ~4 words, each fading
  in over 260ms at a 40ms stagger capped at 800ms, layout final from the first
  frame (no reflow). A 700-character letter must be readable in ~1s, not 12.
- Numbers count up once (700ms). Never pulse.
- **The voice settles into the page** (ratified in craft pass 21). A finished
  waveform does not sit there as a spent control: on end of playback its bars
  fall to a line on the sweep field (420ms budget, 260ms per bar), so the voice
  closes and the letter is what remains. Nothing else on a settled letter moves.
- `useReduceMotion()` gates all of the above: reduced-motion users get final states.

## Wait states

The wait is a designed surface, not a gap. A spinner is acceptable when there is
nothing true to say; where the system knows something the user would find
reassuring *and checkable*, say that instead.

- **Name the lane.** While a transmission generates in firebase mode, the arrival
  says `Writing on this device` or `Writing through Firebase`, derived from the
  environment (tier + Prompt API presence + Nano availability), never from
  optimism. It is an intent; the pill and the inference panel report the fact.
- **The word is answered before the letter exists** (ratified in craft pass 17).
  A wait that produces nothing until it produces the artefact is dead air. The
  check-in word gets one sentence back — the voice's register, ≤18 words, no
  advice and no question — while the letter is still being written. It is the
  cheapest beat in the product and the only one that makes the wait feel like
  correspondence.
- **Short work is routed by task, long work by tier** (ratified in pass 17).
  The letter's lane is the entitlement (`PREFER_ON_DEVICE` free,
  `PREFER_IN_CLOUD` Awakened). A surface whose whole value is *now* asks
  explicitly instead: `ONLY_ON_DEVICE` when the device can answer it and
  `ONLY_IN_CLOUD` when it cannot, chosen from a real `availability()` probe.
  `PREFER_*` is wrong here — a silent fallback is indistinguishable from a lie
  when immediacy is the feature. Both lanes are reported in small caps, so one
  session shows two different lanes doing two different jobs.
- **Announce real cold starts.** A model download is a wait the user must
  understand: `ColdStartProgress` shows it with progress, on every platform
  (a hidden download is indistinguishable from a hang — `docs/edge-ai-qvac.md`
  §3.5 #6).
- **Never fake progress.** No percentage that isn't measured, no staged ticks.
  If the duration is unknown, say "this can take a minute" and mean it.
- **An error lands where the act happened.** A save that fails reports inside
  the sheet it failed in, within sight of the button that failed — never only
  on the page behind a modal (where the reader cannot see it), and never in a
  system dialog. A reader who cannot see the error cannot retry the act, so
  the report clears on close and on the next attempt.

## One act per screen

Today does one job: word → letter → move → closed. Every other fact about the
line lives on the tab that owns it, and a screen that repeats another screen's
instrument is a bug, not a bonus.

- **One state reporter.** `SessionArc` reports the day — including the one urgent
  fact ("the line closes at midnight" after 18:00). The hero does not: it states
  the product (*"A letter from a self who made it. One word a day, and the line
  answers."*) every time you open it, because a masthead that changes with your
  progress is a status bar, and a visitor arriving mid-session then reads a status
  line where the thesis should be.
- **The tabs own their nouns.** `/constellation` owns the voices, the pattern and
  the threads; `/archive` owns the week and the letters; the memory ledger is its
  own screen. Nothing below the close on Today competes with it.
- **The weekly reading is asked for where the week lives.** The Sunday letter
  visits Today (it shows only while its own week is current, so it leaves on its
  own); the control that asks for it sits in the archive
  (`hooks/use-weekly-synthesis.ts`).
- **A week is not a dashboard.** No stat tiles over letters. The week is stated
  once, in the letter's own type, with a byline and a P.S. from a line the reader
  marked — provenance, not a guess.
- **One affordance for "me".** An initial in the hero, opening four facts (voice,
  name, sound, what the line remembers) and two doors. If a fact about the reader
  is not one of those four, it does not go in the sheet.
- **A first day begins with an act** (ratified in craft pass 18). The first letter
  used to generate itself, because a new reader landing in an empty chamber had
  seen no product. That reason expired when onboarding began *with* a letter
  (pass 9): the artefact is on screen before the ritual starts, so the chamber can
  be where the ritual starts too. Onboarding already seeded the day's word, so the
  chamber opens prefilled and the act costs one tap, not a decision. What the
  auto-first-letter actually bought was skipping the one thing the product is
  about — giving the day a word — and with it the reply that comes back before the
  letter does (pass 17).

## Progressive disclosure (ratified in craft pass 30)

The screen shows the current act and nothing else. Everything else is periphery —
thin, quiet, and summoned rather than stacked. Calm technology's center/periphery
model, applied to a correspondence: you are attuned to what sits in the margin
without attending to it, and it becomes central only when you pull it there.

- **Letters arrive sealed.** Anything in this product that is a letter — the week's
  reading, the archive's rows — renders first as a sealed object: a seal, a title,
  a date. It opens in place when tapped, the way the archive already works. A
  letter rendered fully open in the scroll is a page that has decided for the
  reader; the reader opens letters here.
- **Periphery is thin.** Secondary facts are one line, one thread, one glyph —
  never a card, never a label stack. `SessionArc` is a thread with nodes, not a
  named instrument panel: the reader knows what a filled node means because they
  filled it.
- **The primer is for the first day.** "One word. One letter. One choice." teaches
  the loop once. A reader on day thirty does not need the instructions repeated
  above the ritual they are about to perform; the object and one factual line are
  the whole hero.
- **The act in progress takes the stage.** While the ceremony runs — the word
  committed, the letter being written — the periphery recedes entirely: no weekly
  letter, no arc, nothing competing with the seal. Staging is temporal, not
  spatial: what matters now is the only thing visible.
- **No more than two levels.** Center, then summoned. If a fact needs a third
  level of hiding, the feature is too complex — simplify it instead of burying it.

## Every beat shows its speaker (ratified Nov 2026 — the relatability fix)

No screen is ever a stranger talking about nothing. Every beat carries its
speaker and its story in plain language:

- **Object + name + one factual line.** The hero names tonight's voice through
  the canonical object portrait and one compact line (`FUTURE SELF · answering
  “threshold”` or the honest waiting equivalent). The choice names the voice that
  will remember it. Story items show the voice's object beside the title — never
  text alone.
- **Plain before poetic.** The quoted ask stays verbatim, but underneath it one
  concrete line says what tonight *is*: a turn in the story, what tomorrow will
  follow up on. Riddle copy without a plain line underneath is a defect.
- **How tonight works, in one compressed line.** The hero states the whole loop
  (`One word. One letter. One choice.`) so a cold viewer knows the ritual without
  the word screen repeating a process explanation.
- **Continuity is one strip, above the letter.** Yesterday you wrote back
  (`continuity.epigraphQuote`) → tonight's voice answers → tomorrow follows up
  on your choice. `StorySoFarStrip` (voice object 28 + one serif line) sits directly
  above the letter; the settled letter quotes the epigraph *before* its title,
  matching the arrival cascade. The moat is that the voice remembers — it must
  be unmissable, never clever.

## Sound and weight

Three cues, no more (`apps/default/lib/sound-cues.ts` — the mix is data, and
`client-lib/sound-cues.test.ts` measures it):

| Cue | When | Shape |
|---|---|---|
| `arrival` | A letter lands | G4 + D5, 340ms, 20ms attack, peak 0.20 |
| `commit` | A move is recorded | 108 Hz falling to ~70 Hz, 260ms, peak 0.24 |
| `unlock` | A voice opens | E5 + octave, 900ms, peak 0.13 |

- **The guardrail:** *if a sound can be heard in a screen recording without being
  noticed, it is right; if a viewer asks "what was that noise?", it is wrong.*
  Every cue stays under −11 dBFS and none of them loops, layers or plays on its own.
- **Nothing is load-bearing.** Sound is decoration over a finished act: if the
  engine cannot play (no gesture yet on web, no audio session, cues switched off)
  the ritual is unchanged. `playCue` is fire-and-forget and silent on failure.
- **Web arms on the first gesture.** Browsers refuse audio before interaction, so
  the first pointer or key event arms the engine; settings says so rather than
  claiming sound that cannot happen yet.
- **One haptic per act, phrased to it:** notification on arrival (it is news),
  impact on commit (it is weight), selection only when moving between options.
  Never two haptics for one act — the cue and the caller do not both fire.
- **Weight is 2%.** A pressed choice compresses to 0.98 and releases; nothing
  bounces, and opacity does not change (a fading button reads as disabled).

## The close

A ritual that never ends is a feed. The day has to stop, on purpose
(`docs/ux-direction.md` finding 4 — the day has no ending).

- **The last thing on the page speaks.** Once the day's third beat is recorded the
  voice gets one closing line, in its own register, at the letter's measure. Without
  it the choice's outcome runs straight into progression, weekly reflection and the
  story block, and nothing on the page says the ritual is finished.
- **The close is a fact, not a client state.** It is gated on the move recorded in
  the state query (`todayChoice`), not on the mutation result held in memory, so a
  reload shows a finished day as finished. A close that vanishes on refresh teaches
  the reader that the app forgets — and then politely asks them to answer again.
- **Never promise an arrival the system cannot keep.** The line rolls with the local
  date at midnight, and a letter is written when the reader brings a word. Midnight
  is therefore the only reopening we may name: `closed · reopens in 5 hours`, read
  once on mount from real clock arithmetic. No ticking countdown, no "your letter
  arrives at 6am" (it does not).
- **Leave something, and it is answered.** One note, capped at the epigraph's own
  snippet width (88 characters, `game.state.ts`) so the promise *the next letter
  quotes this* can never truncate a word. It is stored as the same `replyNote` the
  reply composer writes: one field, two doors, and whichever door the reader came
  through, the other shows their words as already kept.

## Tokens

`apps/default/lib/design-tokens.ts` is the only source for colors, radii, durations,
easing, type scale. New styles must import from it; no new `rgba(255,255,255,…)`
literals in components.

**Enforced, not aspirational.** `scripts/verify-design-register.mjs`
(`npm run verify:design`) lints the parts of this file a script can check —
UI weight ≥800, raw `rgba(255,255,255|0,0,0,…)` literals, accent gradients,
emoji in UI source — and `.githooks/pre-commit` blocks a staged file that
carries them. The ratchet shape is deliberate: a file you touch must be clean
to commit; the repo-wide census stays visible and non-blocking. A rule that
only lives in this doc regresses; a rule in the ratchet converges.

## Iteration protocol (from MengTo/Skills)

1. Name the treatment (e.g. "eyebrow sections", "specular primary").
2. Apply to **one surface** end-to-end, capture before/after screenshots.
3. Variants over rerolls: 2–3 options of one section, pick one.
4. Update this file when a new rule is ratified. Rules die here, not in code.
### The world has light, depth and weight (ratified in craft pass 16 — the romantic-maximalism turn)

Craft pass 15 made the product quiet; this pass makes the quiet *cinematic*.
The distinction that governs everything below: **decoration is motion or imagery
that means nothing; physicality is motion or imagery the world would have if it
were real.** A lamp breathes because flame breathes. Paper settles because paper
has mass. Rain streaks the window because the window is glass. Nothing pulses
because a designer wanted attention.

- **Every screen has a light source, and everything visible follows it.** The
  letter is lit by a lamp: a warm pool (amber, low luminance) falls on the paper
  and dies into vignette darkness at the screen's edge. The constellation is lit
  by its own sky. Choice cards catch rim-light from the letter's lamp. Nothing in
  the product is uniformly emissive — uniform emission is the visual signature of
  a web page; pooled light is the signature of a place.
- **Light breathes, once, slowly.** One ambient loop is restored: the lamp's
  luminance oscillates ±4% on a ~6s cycle, because flame breathes. This is the
  only idle ambient motion permitted outside the constellation, and it is
  amplitude-capped so it is felt rather than seen. Reduced-motion users get the
  static mid-state.
- **The world has depth, and depth responds.** Three planes minimum on the
  letter spine: the night behind (sky, window), the paper in the middle, grain
  in front. Pointer (web) or device tilt (native) moves the planes at ratios
  ~1:0.5:0.15 — the foreground barely moves, the background barely doesn't.
  Response is physical, springy, and quiet; it must never read as a parallax
  demo. Letters rest at a slight resting tilt (≤1.5°), like paper on a desk,
  never orthogonal like a text box.
- **Everything arrives; nothing appears.** Fades are for light, not objects.
  Objects enter with one shared spring family (mass-and-damping, not durations):
  letters slide onto the desk and settle; the seal breaks — a crack of light,
  two wax halves, gone; choice cards are *dealt* from off-frame with staggered
  rotation; transitions between the spine's beats pass through darkness, never
  hard-cut. One physics across the product so the world is one world.
- **The letter is an illuminated manuscript, once per night.** Each transmission
  carries exactly one in-world vignette — a scene of the night world keyed to the
  letter's emotional register (warm, difficult, liminal, triumphant, grief),
  drawn from a pre-generated cache in the locked Night Letters style
  (`assets/images/vignettes/`). It sits in the letter like an engraving in a
  Victorian novel: small, edged in darkness, never captioned, never behind the
  measure's text. One per letter — the manuscript has one illumination, not a
  gallery.
- **Colour is allowed back in, through materials.** The palette stays night-indigo
  at rest, but materials carry colour: amber lamp-light, ink-blue washes, wine in
  the wax, gilt on the seal. Colour enters through things, never through UI chrome.
- **Sound is part of materiality.** Paper moves, wax cracks, a pen scratches —
  two or three foley cues on the spine, low in the mix, opt-out in settings.
  Silence after the seal breaks is also a cue.

The motion budget is amended, not repealed: one *living scene* per screen still,
but the world around it is now *physical* — responsive, weighted, lit — where
before it was static. Idle decorative motion remains removed. The test for any
new motion: "would the physical world do this?" If yes it is materiality; if no
it is decoration, and decoration is still forbidden.
