# Night Desk visual pass — implementation plan

> **Status:** first sequence landed in craft passes 23–28; deepening passes
> remain. Written 2026-11-30 after a live visual audit of the Day-30 judge path
> and research into motion, illustration and narrative interface references.
> This remains a post-submission-candidate direction: further work should not
> destabilise the live `#BuildHybridAI` judging path without an explicit release
> decision.
>
> Companion files: `docs/design.md` (the rules any change must first amend),
> `docs/ux-direction.md` (surface-level UX findings), `docs/imagery-cast.md`
> (canonical object cast), `docs/craft-pass.md` (where each landed pass is
> recorded). The working protocol remains **1–2 changes per pass, one surface
> end to end** — this plan is a sequence of passes, not one giant redesign.

## Thesis

The app does not lack visual assets. It lacks **visual hierarchy and staging**.

The audit found surfaces explaining the product in prose before letting the
world show it: cards, labels, pills, helper copy and metadata dominated the
first screen; the object imagery was mostly thumbnail-sized. The archive was
even more literal: stacked explanatory panels and textual rows. Passes 23–28
land the first correction; the deeper physical staging below remains the work.

The direction is **The Night Desk**:

> A night desk where letters arrive, objects speak for the voices, and the
> constellation is the sky above it.

One continuous place rather than a set of decorated screens:

| Surface | Visual role |
|---|---|
| Today | the desk, the lamp, tonight's object |
| Letter | the artifact on the desk, illuminated once |
| Wait | seal, lamp, ink and sky behaving |
| Choice | the line moving, the object constellation rearranging |
| Archive | a drawer or flow of physical letters |
| Memory | marginalia, thread, annotations |
| Constellation | looking up from the same desk into the sky |

The pass is not “more animation”. It is **replacing explanatory copy with visual
state**, then giving the remaining motion a strict grammar.

## Research lessons to riff on

These are references, not templates. The product must remain epistolary,
serious and quiet.

1. **Endless Letter — correspondence as spatial memory.** Red Collar's
   [Endless Letter case study](https://www.awwwards.com/case-study-red-collars-endless-letter-website.html)
   turns archived wartime letters into an interactive flow of folded 3D letters,
   with atmosphere and accessible equivalents. Riff: the archive should feel
   like letters occupying space, not rows in a database. Do not copy the heavy
   WebGL spectacle wholesale.
2. **Headspace Ebb — one emotional motion metaphor.** Headspace's
   [Ebb case study](https://www.figma.com/blog/headspace-ebb-ai-companion/)
   uses the emotional idea of ebbing/flowing to guide motion. Riff: Future
   Selves needs one thesis, not scattered animation. Proposed thesis:
   **gather → arrive → settle**.
3. **Endel — visuals encode system state.** Endel's
   [visual language](https://blog.readymag.com/tune-in-drop-out-how-endel-helps-get-into-the-flow-via-immersive-soundscapes-5ab08d932687/)
   is a window into an invisible system rather than decoration. Riff: time,
   divergence, thread state and voice type should be visible before they are
   verbal.
4. **Bury Me, My Love / Lifeline — waiting is drama.** The
   [GDC write-up](https://www.gamedeveloper.com/design/how-a-lack-of-control-fosters-empathy-in-i-bury-me-my-love-i-)
   shows how absence and delayed response create presence. Riff: the wait
   should feel like a voice approaching, not a network request being narrated.
5. **Finch / Bears Gratitude — presence through repeated micro-behaviour.**
   These are tonally wrong for Future Selves (too cute), but structurally
   useful: emotional presence comes from small consistent behaviours. Riff:
   objects can behave — a receiver shifts, cups steam, a door opens fractionally,
   a mirror catches the wrong light — without turning into mascots.
6. **Cash App motion system — motion as a system.** Craig Dehner's
   [Cash App motion work](https://craigdehner.com/cash-app/) is a reminder that
   good motion is specified as timing, curves, patterns and edge cases. Riff:
   define a motion grammar once and implement against it.

## Guardrails

- **No mascotification.** The object cast in `docs/imagery-cast.md` is stronger
  than faces because it preserves mystery.
- **No gamification.** No confetti, badges, XP, celebration loops or streak
  theatrics.
- **No generic AI shimmer.** No orb, plasma blob, purple gradient or sparkle
  particle field.
- **No perpetual motion.** Motion marks change. Nothing idles unless the spec
  explicitly grants it a scene.
- **No hiding the letter.** Visual design frames reading; it never competes
  with the body text.
- **No runtime image generation on the critical path.** New visual assets are
  pre-generated, bundled and canonical. Runtime personalization remains a
  separate concern.
- **Accessibility is part of the visual pass.** Reduced-motion users get final
  states; every visual state has a text equivalent available to assistive tech.
- **Judge-path stability first.** Any rollout during judging must be behind a
  flag or query param until verified.

## Copy budget

Before adding visuals, impose a budget. The interface currently narrates what
the scene could show.

Proposed starting budgets:

| Surface | Budget |
|---|---|
| Today before the letter | 35–45 interface words visible; one explanatory sentence max; one primary act |
| Archive header | 12 words max; no helper subtitle unless empty |
| Memory header | 12 words max; no explanatory paragraph |
| Empty state | one sentence naming what is missing, one visual object, at most one action |

Representative rewrites (targets, not final copy):

### Today hero

Current shape:

- “A letter from a self who made it.”
- “One word a day, and the line answers.”
- “Future Self is on the line tonight”
- “Answering your word ‘threshold’ — hear it, then make one choice.”

Target shape:

- large future-self object
- `Future Self`
- `answering “threshold”`
- one act: **Hear the letter** or **Give the day a word**

### Archive header

Current shape:

- “Keep the line close.”
- explanatory sentence
- `7 letters kept`
- small avatars

Target shape:

- `7 letters kept`
- a visual cluster of sealed letters / objects
- no explanatory subtitle

## Motion grammar

Add one shared motion module (likely `apps/default/lib/motion-language.ts` or a
small extension of `lib/design-tokens.ts`) before implementing scenes.

Three verbs only:

| Verb | Meaning | Duration feel | Examples |
|---|---|---|---|
| gather | attention collecting, generation in progress | slow, asymmetric, 800–1600ms | seal warming, light tightening, ink gathering |
| land | an event commits or arrives | decisive, 240–520ms | seal breaks, letter lands, choice commits |
| settle | the system recedes after completion | long decay, 600–1200ms | waveform collapses, lamp dims, day closes |

Implementation constraints:

- Prefer Reanimated shared values and transform/opacity.
- No layout-thrashing animation.
- No Three.js/WebGL for the first implementation. Depth can be built with
  scale, blur, z-index, masks and small translations.
- Every loop must justify itself against `docs/design.md` § Motion budget; the
  default is no loop.
- `useReduceMotion()` gates all motion to final states.

## Asset inventory and gaps

Already available and should be used harder:

- canonical Night Letters object images in `design-assets/night-letters/`
- bundled object avatars in `apps/default/assets/images/avatars/`
- `paper-swatch.webp`, `night-dither.png`, `night-sky.webp`, `lamp-pool.webp`
- `wax-seal.webp`
- emotional letter vignettes in `assets/images/vignettes/`
- constellation object contact assets, including `constellation-objects.webp`

Likely new static assets needed:

1. **Large object renders** for the core cast at scene scale (not avatar-crop
   scale), derived from the existing Night Letters style lock.
2. **Envelope states**: sealed, opening, open/empty. These can be 2–4 static
   frames rather than a physically simulated fold.
3. **Archive drawer objects**: envelope backs/fronts, string/thread, pin or
   small paperclip marks, date/lane stamp frames.
4. **Memory marginalia objects**: small paper slips, thread knots, perhaps a
   pinhole/annotation mark.
5. Optional **lamp-state variants**: low/normal/bright, warm/cold. If simple
   overlays can achieve the same result, prefer overlays.

Asset rules:

- all generated once at design time;
- no text baked into images;
- WebP where possible;
- keep critical-path imagery small; no multi-MB scene images;
- objects must remain recognisable at 96–140px and readable at 44px.

## Implementation passes

### Pass 0 — measure, inventory, and ratify rules

**Purpose:** establish the baseline and prevent this becoming a vibes redesign.

Work:

1. Inventory visible interface copy on Today, Archive, Memory, Constellation in
   the Day-30 state: word counts above the primary act, number of cards/panels,
   image area as a proportion of first viewport.
2. Capture baseline screenshots at desktop web and mobile web sizes.
3. Amend `docs/design.md` before code with the Night Desk rules:
   - copy budgets;
   - gather/arrive/settle motion grammar;
   - object-as-presence rule;
   - archive-as-correspondence rule.
4. Decide the rollout switch. Recommended: a temporary query/param or env flag
   for internal comparison, removed after the pass stabilises.

Acceptance:

- baseline measurements written into `docs/craft-pass.md` or this plan;
- no product code changed yet;
- new design rules are specific enough that implementation can be reviewed
  against them.

### Pass 1 — Archive drawer pilot

**Why first:** biggest visible transformation, lower risk than restructuring
Today.

Current shape: explanatory header panels plus textual rows.

Target shape: correspondence first.

Work:

1. Build an `ArchiveLetter` visual row/object component:
   - sealed envelope or folded letter as the dominant visual;
   - voice object mark;
   - date in postage-like small print;
   - pinned state physically raised/closer;
   - lane provenance compressed into an ink-stamp treatment.
2. Reduce archive header copy to the budget. Keep `7 letters kept`; remove or
   collapse explanatory helper text unless empty.
3. Preserve expand/collapse behaviour and the existing letter body accessibility.
4. Keep the inference provenance honest: static archive receipts remain static;
   they do not pretend to open the live inference log.

Implementation notes:

- start with two visual states only: collapsed sealed row and expanded letter;
- avoid horizontal scrolling unless it proves more legible than vertical;
- use scale/shadow/overlap for depth rather than WebGL;
- consider a small stacked-paper fan behind the first row rather than fully
  custom art for every state.

Acceptance:

- archive first viewport is visually recognisable as a collection of letters;
- archive header fits the copy budget;
- all seven Day-30 receipts remain legible;
- no regression to archive expand/collapse, related signals or screen reader
  access;
- reduced-motion users get the same information without animated transitions.

### Pass 2 — Today scene

**Why second:** highest product-feeling impact, higher layout risk.

Current shape: a large card-like hero panel containing most of the meaning.

Target shape: the desk is the scene; the object is presence; copy is minimal.

Work:

1. Remove or visually dissolve the outer hero card where safe. The night paper
   and lamp are the container; do not add another decorative box.
2. Promote tonight's voice object to scene scale (roughly 96–140px depending on
   viewport), using the canonical object, not a face-like generic avatar.
3. Reduce visible copy to one voice line and one system fact/action.
4. Represent session state visually where possible:
   - word waiting / letter waiting / choice waiting as three small lights or
     thread knots rather than repeated explanatory widgets;
   - preserve text equivalents for accessibility.
5. Keep the judge bar functionally unchanged; it is evaluation chrome, not
   product fiction.

Implementation notes:

- likely touches `futureself-home.tsx`, `futureself-home-sections.tsx`,
  `night-light.tsx`, `avatar-reveal.tsx` and possibly `letter.tsx` layout
  wrappers;
- do not rewrite the whole home screen in this pass;
- keep all existing state branches working: pre-word, generating, letter ready,
  choice ready, day closed.

Acceptance:

- first viewport reads as a scene rather than a dashboard card;
- copy budget met before the letter;
- the next act remains obvious within one screen;
- the Day-30 demo path still renders without Convex or network dependency.

### Pass 3 — Arrival physicality

**Why third:** highest delight, but needs restraint.

Target sequence:

1. sealed object in lamp light (**gather**);
2. seal cracks/lifts once (**land**);
3. paper opens into the existing letter measure;
4. one vignette illumination appears as part of the letter;
5. waveform settles underneath if audio exists (**settle**).

Work:

1. Add static sealed/opening/open asset states and map them into the existing
   arrival phases in `transmission-player.tsx`.
2. Keep generation lane disclosure truthful but quiet. Product fiction first,
   infrastructure second; the full lane evidence remains in the receipt/panel.
3. Integrate the vignette as illumination: larger, intentional, part of the
   letter's measure rather than an arbitrary image block.
4. Preserve the no-gating rule: the letter is never hidden behind the seal or
   animation.

Acceptance:

- arrival feels physical without becoming a cinematic loader;
- total added wait is zero or near-zero — animation overlaps real generation;
- reduced motion jumps to final letter state;
- no regression to the “letter is never gated” rule.

### Pass 4 — Memory as marginalia

Target shape: memory should feel tactile and archaeological, not like a report.

Work:

1. Render notes back as small paper slips or quoted fragments with more visual
   presence.
2. Render threads as fine lines/knots connecting voice objects, with state
   encoded visually:
   - open = taut/visible;
   - set down = slack/dim;
   - resolved = cut or faded.
3. Cut the header copy to budget.
4. Keep all data and query shapes unchanged unless the visual model reveals a
   missing fact.

Acceptance:

- notes back remain the headline in italic serif;
- status is understandable visually and textually;
- no dashboard-like KPI treatment returns.

### Pass 5 — Constellation object-sky

Target shape: the sky above the same desk, not a separate infographic.

Work:

1. Use object imagery as the constellation presence: each voice is both object
   and point of light.
2. Encode distance/warmth/danger visually:
   - close voices warmer/larger;
   - distant voices smaller/colder;
   - Shadow/flatlined states treated by absence or cold rim-light rather than
     punitive spectacle.
3. Selecting a voice brings the object forward into lamplight before details.
4. Audit the existing timeline morph strip and decide whether it remains,
   simplifies, or becomes secondary.

Acceptance:

- the constellation reads as a spatial emotional map before copy is read;
- object identity remains recognisable at small sizes;
- no added perpetual motion beyond the already sanctioned living sky.

### Pass 6 — Entrance and onboarding continuity

Only after Today/Archive prove the language.

Work:

1. Bring the entrance into the same world: the sealed letter/object is the
   first image, not a generic logo-like mark.
2. Reduce onboarding explanatory copy by letting the first letter and object
   presence carry orientation.
3. Keep the judge CTA hierarchy required for the submission intact until the
   judging window ends.

Acceptance:

- first screen communicates “a letter from a future self” visually before the
  supporting copy is read;
- no regression to auth/deep-link behaviour.

## Technical approach

### Components likely to emerge

- `components/night-desk-scene.tsx` — shared desk/lamp/paper staging primitive
- `components/object-presence.tsx` — canonical object renderer with size,
  warmth, absence and focus states
- `components/archive-letter.tsx` — physical archive row/object
- `components/letter-illumination.tsx` — vignette placement/treatment shared by
  arrival and settled letter
- `components/thread-line.tsx` — memory/thread visual primitive

These are proposals, not a licence to create a large abstraction layer up
front. Build the first surface, then extract only what the second surface proves
is shared.

### Rendering and performance

- Prefer static images + transform/opacity animation.
- Avoid blur-heavy large layers on low-end web clients; measure before adding.
- Avoid animated large masks unless necessary.
- Use `expo-image` caching behavior already present; do not add remote asset
  fetches for canonical imagery.
- Keep first-load bundle impact controlled. If new scenes add meaningful asset
  weight, lazy-load non-critical surfaces where Expo/Router permits.

### Accessibility

- Every object or visual state needs an accessible label or adjacent text fact.
- Lane stamps must not be color-only.
- Reduced motion: no seal animation, no parallax, no drifting; final states only.
- Minimum contrast remains the responsibility of text, not imagery.
- Do not use visual position alone to encode critical states.

## Verification plan

Every pass must run the normal checks plus surface-specific visual checks.

Baseline checks:

- `npm run typecheck` — 0 errors
- backend tests where affected
- production web export
- `node scripts/verify-design-register.mjs --staged`
- `npm run verify:submission` while the submission remains relevant

Visual verification:

- desktop web viewport and narrow mobile web viewport
- unauthenticated `/archive` still renders the entrance
- `/archive?demo=day30`, `/memory?demo=day30`, `/constellation?demo=day30`
  still render without Convex errors
- Day-30 judge bar still works
- reduced-motion emulation checked for every animated sequence
- no layout shift during letter reveal beyond the designed opening motion

Qualitative verification:

- Can a stranger tell what the product is from the first visual frame?
- Does the archive read as correspondence before the first row is read?
- Does the motion feel like gather/arrive/settle rather than “UI animation”?
- Did any copy become so terse that orientation got worse?

Measurement targets:

| Metric | Baseline problem | Target |
|---|---|---|
| Interface words before the letter/act | multiple explanatory layers | within the copy budget |
| First-viewport visual role | tiny thumbnails, text/cards dominant | object/scene immediately visible |
| Archive recognition | rows/panels read as data | letters read as physical correspondence |
| Motion coherence | mixed entrances/ambient behaviors | gather/arrive/settle only |
| Reduced motion | must remain equivalent | final states, no lost meaning |

## Risks and mitigations

1. **Visual richness becomes noise.** Mitigation: one living scene per screen,
   strict motion verbs, copy budget.
2. **Objects become unreadable at small sizes.** Mitigation: use large scene
   objects where they carry meaning; test at 44/96/140px.
3. **Archive metaphor hurts scanability.** Mitigation: pilot one vertical
   drawer treatment before investing in spatial depth.
4. **Performance regressions on web.** Mitigation: no WebGL initially; static
   assets; measure first-load and frame cost.
5. **Accessibility becomes worse.** Mitigation: text equivalents, reduced
   motion, contrast responsibility stays with UI copy.
6. **Copy cuts remove orientation.** Mitigation: budgets are constraints, not a
   contest; test with a cold viewer.
7. **Deadline/judging regression.** Mitigation: do not roll visual passes into
   the live judge path without a separate release decision and browser
   verification.

## Implementation status

- **Pass 0 — complete.** Copy budgets, the Night Desk surface rule, physical
  archive correspondence, and the gather/land/settle motion grammar are now
  ratified in `docs/design.md`.
- **Pass 1 — complete as a pilot.** The archive now uses object-forward
  physical letter rows, compact ink-stamp lane receipts, an 820px measure, and
  a reduced hero. Recorded as craft pass 23. The deeper drawer behavior,
  related-signals restaging, and weekly-card treatment remain open.
- **Pass 2 — complete as a first staging.** The Today hero opens on the voice
  object, outside the old bordered card, with compressed copy. Recorded as
  craft pass 24. Receive/wait staging is quieter: the process copy is removed
  and the microphone gathers only while listening. Recorded as part of craft
  pass 25.
- **Pass 3 — first physicality pass complete.** The arrival cascade now centers
  the canonical object rather than a generic glowing orb while preserving the
  seal, crack, lane truth, and reduced-motion behavior. Recorded as craft pass
  25. The seal asset and live-generation reliability remain open debts.
- **Pass 4 — complete as a first marginalia pass.** Memory is narrower, quieter,
  note-led, and object-continuous. Recorded as craft pass 26.
- **Pass 5 — complete as a first continuity pass.** The timeline morph, star
  map, and voice cards use object portraits rather than circular avatars.
  Recorded as craft pass 27.
- **Pass 6 — complete as a first entrance pass.** The entry screen opens on the
  canonical Future Self object and square object constellation. Recorded as
  craft pass 28.

## Remaining work after the first Night Desk sequence

The first sequence is now landed end to end. The next passes should deepen the
same surfaces rather than opening new ones:

1. Make the archive a truer drawer — overlapping physical letters, restaged
   related signals, and a quieter weekly card.
2. Resolve the live-generation reliability question before adding further
   arrival theatre; the ceremony must never depend on audio succeeding.
3. Reconsider the white-centered wax seal asset if a more materially convincing
   seal is commissioned or generated.
4. Restyle memory threads and the empty state as physical marginalia rather
   than panels.
5. Reduce the report-like divergence gauge and voice-description cards once the
   object continuity has been lived with.
