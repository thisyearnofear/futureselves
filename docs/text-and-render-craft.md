# Text and render craft — 15 mechanisms worth stealing

Read from two Codrops sources, not summarised from their titles:

- **[TextCharacterAnimations](https://github.com/codrops/TextCharacterAnimations)** — 19
  character-by-character text effects, each a self-contained JS + CSS pair on GSAP
  `SplitText`, with four WebGL variants. Its `AGENTS.md` documents the page-level
  discipline as carefully as the effects.
- **[visualizing-dithering](https://github.com/damarberlari/visualizing-dithering-codrops)**
  — a Three.js grid where every cell carries `aDitheringThreshold` and decides its
  own colour with `step(threshold, luminance)`, and where the whole reveal is
  staggered by a **selectable delay field**.

The transferable material is not "animate text". It is five habits, in descending
order of how much they would change this product:

1. **the character is the unit of time** (not the word, not the paragraph);
2. **a delay field is a design decision**, not a constant — index, row, column,
   random, radial-from-a-corner are five different feelings from one timeline;
3. **thresholding turns light into marks** — `step(threshold, luminance)` is how you
   make a screen look printed instead of lit;
4. **each effect is one file with a commented `settings` object at the top**, so
   taste is legible and revisable rather than buried in a timeline;
5. **the decorative layer is `aria-hidden` and the real text is present but
   visually hidden**, and reduced motion gets the final state, not a shorter
   animation.

## The 15

Status: **applied** = in this pass. **queued** = specified, not built.

| # | Mechanism | Source | Where it lands here | Status |
|---|---|---|---|---|
| 1 | **Per-character split as the unit of time** — `SplitText` chars, timeline per char | TCA (all 19) | The word reply and short letters (`getLetterShape === "whisper"`) currently fade in 4-word groups; a hand writes characters | **applied** |
| 2 | **A delay field, not a stagger constant** — index / row / column / random / radial, each a different rhythm | Dithering `DELAY_TYPE 1–5` | `revealDelayMs()` selects a field per shape: sweep down the short artefact, row-sweep for letters | **applied** |
| 3 | **`step(threshold, luminance)` — ordered dithering** | Dithering `fragmentShader`/`vertexShader` | Built as the static half: `components/ui/night-dither.tsx` tiles a generated 8×8 Bayer tile (4px cells) at 0.06 over the paper swatch — a printed tooth, measured by hiding it (38.5% of pixels move). It does not read luminance, and its header says so | **applied** |
| 4 | **Every cell knows its own threshold** (`aDitheringThreshold` attribute) | Dithering | The archive as a day-grid: one cell per day, lit or not — the year at a glance, printed | queued |
| 5 | **Per-cell z-position + scale animation** (depth reveal, not opacity) | Dithering | The constellation's stars arrive by depth, not by fade | queued |
| 6 | **Timings mapped from font size** (small at 20px, big at 80px) | TCA `AGENTS.md` | Our type scale already varies 13→60px; reveal stagger should scale with the type it is revealing, not be one constant | queued |
| 7 | **The `settings` object with every value commented** | TCA convention | Adopt for `atmosphere-background.tsx` (currently magic numbers inline) | queued |
| 8 | **Voice note: a live waveform that shrinks into letters** | TCA `#13` | `WaveformScrubber` takes `collapsed`; on end of playback its 40 bars fall to a line on the sweep field (420ms budget) and the transcript is what remains | **applied** |
| 9 | **Live captions: rows roll up** | TCA `#12` | The Gemini Live "speak back" transcript should roll like captions, not scroll like a chat | queued |
| 10 | **Filament: catches red→white, then cools to the text colour** | TCA `#16` | The arrival's first line lit by the lamp it is read by — literally our own § The world has light | queued |
| 11 | **Photocopy: a copy of a copy, resolving to crisp** | TCA `#17` | Re-opening an old letter in the archive: memory arriving degraded and settling | queued |
| 12 | **Photon: sensor noise resolving into the letter** | TCA `#18` | The letter resolving out of the dither grain — pairs with #3 | queued |
| 13 | **Speed reader (RSVP) aligned on a marked letter** | TCA `#14` | A 700-character letter at 300wpm, one word at a time — a real affordance for a long transmission | queued |
| 14 | **Proofread: mistakes mended in the accent colour** | TCA `#02` | `lib/letter-mends.ts` deletes register breaks and over-length sentences and returns them **verbatim**; `MendMargin` shows them in gold, closed by default. Deletes and admits — it never authors | **applied** |
| 15 | **The page ground: fixed light layers + one grain opacity + one accent token** | TCA `base.css` | Our atmosphere/grain/accent are already this shape; formalise `ATMOSPHERE` as the single place those numbers live | queued |

## What was actually built in this pass

Only #1 and #2, because they are the two that change every short artefact and cost
no new asset or renderer:

- `lib/reveal-timing.ts` — named delay fields (`sweep`, `rows`, `radial`, `uniform`)
  returning a milliseconds offset, all clamped by the caller's budget.
- `transmission-player.tsx` — the `whisper` shape (≤320 characters: the word reply,
  short letters) now reveals **per character** on a downward **sweep**, inside the
  existing ~800ms budget from `docs/design.md` § Motion budget. Long letters keep
  the 4-word cascade; the rule against a typewriter is untouched, because the last
  character lands at ~700ms regardless of length.

## Later passes (20–22)

Three more of the fifteen landed after the pass above, each on the same terms —
ratify a rule, build one thing, measure it:

- **#3, the printed tooth** (craft pass 20) — `docs/design.md` § Materials.
- **#8, the voice settles into the page** (craft pass 21) — § Motion budget.
- **#14, the margin** (craft pass 22) — § The letter. The one that is a product
  idea rather than a finish: a repair the reader can see, in the model's own
  words, never a rewrite in a second voice.

Still queued and worth keeping: #4 (the archive as a printed day-grid), #5
(constellation arriving by depth), #6 (stagger scaled to the type size), #9
(captions that roll), #11 (an old letter resolving from a degraded copy).

## The rule this pass ratifies

**The stagger is a field, not a number.** A constant `index * 40ms` is the same
feeling every time; a field can sweep down a line, bloom from a centre, or arrive
in reading order. Choose the field to match what the text is: a note that was left
for you arrives in one downward stroke.
