# UX direction: delightful, intuitive, engaging

A diagnosis of the surfaces as they exist, and a ranked set of passes to act on
it. Governed by `docs/design.md` (1–2 changes per pass, one surface end to end)
and grounded in `docs/design-research.md`. Every finding below cites the code it
came from; nothing here is a mood.

## What the three words mean for *this* product

Generic advice ("add onboarding tooltips, animate the button") would actively
damage this app. The product is a daily correspondence with a version of you
that already exists. So:

| Word | Means here | Not |
|---|---|---|
| **Intuitive** | The day has an obvious next act, and the interface never makes you hold state in your head | More chrome, more labels, more explanation |
| **Delightful** | The artefact feels made — timing, texture, sound, a voice that knows you | Confetti, badges, emoji, bounce |
| **Engaging** | A rhythm you want to keep (a letter, a question, an answer) and a reason to come back at a *time* | Streak guilt, notifications, counters |

The corpus already accepts the consequence of that: the letter is the product,
the wait names the lane, consequence lands as movement. The gaps are elsewhere.

## Diagnosis — eight findings

### 1. Seven questions come before the first sign of the product
`components/onboarding-flow.tsx:104` defines seven steps (name, city, chapter,
arc, miraculous year, avoiding, voice) and the mapping avatar is the only
preview. "Someone is trying to reach you" is a strong opening line followed by
a form. The whole pitch — *a letter from your future self* — is invisible until
step eight.

The research said front-load the artefact, and pass 2 made the first letter
arrive unasked. It arrives after a questionnaire.

### 2. Today is a document, not an act
`components/futureself-home.tsx:1067–1226` stacks, in fixed order: hero, session
arc, evening banner, letter (or word input, or yesterday's follow-through),
choices, refinement prompt, weekly reflection, ritual state, progression, story,
memory link, full archive. `shouldShowSystemDepth` hides some of it early, so the
surface *grows* with tenure — the most invested users scroll furthest to reach
today's act. That is backwards.

### 3. Three widgets report the same three facts
The hero tints itself by line state, `SessionArc` draws check-in → letter →
choice, and `EveningUrgencyBanner` (`:215`) adds a time-gated nag
(`if (hour < 18) return null`). Three surfaces, one truth, and the one that
carries the most charge — the arc — sits *below* the hero it duplicates.

### 4. The day has no ending
After the choice, `ChoiceLineDelta` shows the band move — and then the day just
continues into progression and story blocks. There is no beat that says *that is
today*, and nothing that tells you when the next letter arrives. The research's
backlog item 3 ("the next one at 6am") is still unwritten. The product's last
act is a scroll, not a close.

### 5. Sound exists only inside the letter
`onboarding-flow.tsx:177` has a background bed; the transmission players own the
voice; ambient beds exist per cast member (`transmission-player.tsx:87`). Nothing
else in the app makes a sound. A ritual built on a *voice* is silent at the
moments that matter most: the letter landing, the choice committing, the unlock.

### 6. Web — the judged platform — gets no haptics and no texture
Haptics are native-only (correctly), so on web the only feedback for a choice is
the band and the copy. Nothing replaces the physical sense of committing a
choice: no tick, no weight, no press depth.

### 7. Discoverability leans on gestures
Settings open from a hero tap; the memory ledger lives under the archive; the
voicemail path hides in Firebase mode (correctly — it would 404). A user who
does not tap the hero cannot change their voice, their name, or their sound.
Long-press and double-tap debug affordances (`futureself-home.tsx:1030`)
compound the sense that the interesting things are hidden.

### 8. The weekly synthesis now works — and nobody will find it
We just fixed the validator bug that stopped `currentSynthesis` from ever
reaching the client. It renders inside `WeeklyReflectionSection`, in the middle
of the scroll, as a panel. It is the ritual's own digest: a letter about your
letters. It should arrive like one, on its day.

## Direction — six passes

Ordered by expected effect per unit of risk. Each is 1–2 changes on one surface,
per `docs/design.md`.

### Pass 9 — The letter before the questions (onboarding)  ·  **shipped**
1. **Interleave the product into the form.** After step 2 (name + city), render
   a real letter — generated, or a warm scripted one — addressed to that name in
   that city, from one voice. It is *short* and it asks one question.
2. **Let the remaining questions feel like answering it.** Chapter, arc, the
   year, the door: each step can be framed as a line of the letter being written
   ("…and what scene are you living through? The voice needs the room you're in.").
   Seven questions become one conversation, and the artefact exists at minute one.

Risk: an early generated letter costs a call and can be poor. Mitigation: use the
existing first-contact prompt, keep the early sample to one sentence per step,
and fall back to the scripted letter.

### Pass 10 — Today is one act; everything else is furniture (home)  ·  **shipped**
1. **Stage the day, don't stack the corpus.** One primary surface: word → letter
   → choice → closed. Progression, story, weekly reflection and the archive move
   behind the tabs that already exist (Voices / Archive / the new memory ledger).
2. **One state reporter.** Delete the hero's line-state tint and the evening
   banner; let `SessionArc` (already the best object on the screen) be the only
   instrument, and put it directly above the act.

Risk: highest structural change in this list, and it touches the screen the demo
video uses. Do it last of the three "shape" passes, behind a flag if needed.

### Pass 11 — The close, and the next dawn (home, after the choice)  ·  **shipped**

1. **A closing line in the letter's own voice**, occupying the letter position
   once the choice is made: *"That's today, whole. Set it down — the line is here
   when you bring it one word."*
2. **A one-line note for the morning** — "leave one line for the morning" — which
   the next letter's epigraph quotes and its prompt answers. It turns leaving into
   anticipation, and it feeds the continuity machinery we already built.

Effort: small. Effect: the single cheapest engagement win available, and it uses
`epigraphQuote` rather than new state.

> **Correction, made while building it.** The first draft of this pass promised
> "the next one arrives at 6am". That is not true of this product: the letter is
> written when the reader brings a word, and only the *day* rolls at midnight on
> its own. Shipping the 6am line would have been exactly the kind of confident,
> unverifiable claim `docs/design.md` forbids. The shipped copy names midnight —
> `closed · reopens in 5 hours`, computed once from the local clock — and the
> closing line says out loud that the letter answers a word. See `docs/design.md`
> § The close and `docs/craft-pass.md` pass 9.

### Pass 12 — Sound and weight (cross-cutting, small)  ·  **shipped**
1. **Three sounds, no more:** a soft arrival tone under the letter's cascade, a
   low commit thud on a choice, a single note on an unlock. Mixed low, off by
   default on web until first interaction, with a switch in settings.
2. **Give the web a body**: on press, the choice card compresses 2% and releases;
   the band's motion is the answer. On native, phrase the haptic per act
   (selection on scroll-snap, impact on commit, notification on unlock).

Risk: taste. Guardrail — if a sound can be heard in a screen recording without
being noticed, it is right; if a viewer asks "what was that noise?", it is wrong.

### Pass 13 — The Sunday letter (weekly synthesis)  ·  **shipped**
The synthesis is now reachable. Present it the way the product presents
everything else: once a week, in the letter's typography, at the top of the day,
with the same byline treatment and a P.S. drawn from the week's strongest line.

### Pass 14 — Findability without chrome  ·  **shipped**
One "you" affordance on every screen (a small mark in the hero), opening a short
sheet: your voice, your name, sound on/off, what the line remembers. Settings
stop being a secret; nothing gains a toolbar.

## What we must not do

- **No gamification layer.** No badges, no XP, no daily-goal counters, no
  "you're on a roll!" copy. The product's seriousness is its differentiator
  (`docs/competitive-landscape.md`: everyone else is a to-do with feelings).
- **No tour.** Onboarding tours are a tax on the first minute; the letter *is*
  the tour.
- **No seal over the letter.** We already decided the artefact is never gated
  (`docs/design.md`): "hear it first" names the voice, it does not hide the text.
- **Don't add surfaces to fix discoverability.** If a feature needs explaining,
  it is in the wrong place.

## How we would know it worked

There is no analytics in this build (deliberate — `docs/privacy-posture.md`).
Three signals are still readable without instrumentation:

1. **Time to first letter** — measure in onboarding flow locally: from tap 1 to
   the first rendered letter. Target: under 60 seconds. Pass 9 is the lever.
2. **Scroll depth to today's act** — the letter's Y offset on a 30-day account.
   Target: within one screen. Pass 10 is the lever.
3. **Demo legibility** — can a stranger, watching the 3-minute video with sound
   off, tell what the product is by 0:35? Pass 9 and Pass 12 are the levers.

If a pass cannot move one of those three numbers, it is decoration and should be
cut before it is built.
