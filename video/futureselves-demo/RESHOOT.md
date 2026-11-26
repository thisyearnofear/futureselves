# Reshoot brief — app flow after the redesign (pass 16)

All six `seg-*.mp4` were recorded Nov 25, before pass 16 landed (Nov 26).
The live site already serves the redesign (verified: production bundle
`entry-aeeb0a1e` contains the StorySoFar strip, CHOICE_TOMORROW lines and the
hero voice row). Re-record on https://futureselves.vercel.app with
ScreenStudio, 1920×1080, cursor hidden, and drop replacements into `assets/`
under the same filenames — then re-render, no composition changes needed.

Redesign elements that MUST be visible (this is what makes old footage stale):

- Hero: face + "X is on the line tonight" + "Answering your word …" (`heroVoiceRow`)
- First night: three faces + "What: … Why: … How: …" primer (`primerRow`)
- StorySoFarStrip above every answered letter ("Yesterday you wrote … — tonight X answers")
- Epigraph quoted BEFORE the letter title (settled view matches arrival)
- Choice cards with tomorrow-promises ("Tomorrow asks how it went" etc.)
- Outcome card in plain language naming tomorrow's follow-up
- Locked Voices: dimmed portraits + one-line stories, not lock icons
- Archive hero face row; memory "voices that have spoken" with portraits

## Shots (one per VO beat)

1. `seg-open.mp4` (~13s) — Tonight's hero with voice row → tap through to the
   word screen showing the full loop line. VO L2/L3.
2. `seg-questions.mp4` (~11s) — Onboarding face row ("A future you is listening")
   → answering the questions. VO L3.
3. `seg-door.mp4` (~8s) — Typing one word ("tired") → receive → arrival cascade
   with epigraph first. VO L4.
4. `seg-letter.mp4` (~12s) — Settled letter: StorySoFar strip → epigraph → title
   → vignette → transcript. Slow scroll. VO L5.
5. `seg-choice.mp4` (~14s) — Four choice cards with tomorrow-lines → commit one →
   hold on the plain-language outcome. VO L6.
6. `seg-constellation.mp4` (~12s) — Constellation map → Active voices with stories
   → Approaching with dimmed portraits. VO L8.

Keep each take 2–3s longer than listed; compositions play windows, not full files.
Do NOT re-record `firstrun.mp4` (archived source in `assets/old-segs/` next time).
