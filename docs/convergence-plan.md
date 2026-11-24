# Convergence plan — the app the spec describes

> **Status: phases 0–5 shipped** (craft pass 14) **plus the follow-up pass**
> (craft pass 15, 2026-11-24): the sheet-error regression fixed and every
> surface a judge can reach in one tap swept. Census went 420 → 195 → **106**
> blocking violations; the remainder is the deferred list below (football,
> drills, challenge, landing, share-card, the architecture diagram), burning
> down under the ratchet.

> Response to the external design review received 2026-11-24 (static audit of
> auth, onboarding, Today, the letter object, archive, voices, memory, player,
> paywall, nav and tokens). Deadline context: **#BuildHybridAI submission
> 2026-11-30 22:00 UTC**, judging Dec 10–16 — so ordering is by judge-visible
> impact per unit of risk, not by finding number.
>
> The review's thesis, verified against the code: roughly half the surfaces
> fully realize `docs/design.md` (memory ledger, you-sheet, DayClose,
> SundayLetter, `letter.tsx`); the other half — including **the first five
> minutes and the monetization surface**, the two moments that decide whether
> anyone sees the good half — are the "generic AI app" the spec names as its
> anti-pattern.

## Verified findings (spot-checked, some understated)

| Claim | Reality |
|---|---|
| ~52 `fontWeight: "900"` in one styles file | **121** matches across `apps/default` |
| Raw `rgba(255,255,255,…)` literals | **161** in `components/` alone |
| `PRESS_SCALE` off-spec | Confirmed — `design.md` § Sound and weight says **0.98**, `design-tokens.ts` has 0.97 |
| "Agents at work" staged pipeline | `voicemail-experience.tsx:352` — § Wait states forbids it in bold |
| Three ambient loops on a settled letter | `dotPulse`, `breatheOpacity`, `cliffhangerDrift` in `transmission-player.tsx` |
| Streak-brag + emoji share copy | `futureself-home.tsx:508,:530`, `signal.tsx:87,:144` |
| Prompts below the close | `RitualRefinementPrompt` + profile prompt render under `DayClose` |
| Tokens exist but aren't consumed | `design.md:292` already forbids new `rgba(255,255,255,…)` — **unenforced** |

The gap is enforcement, not spec. The guard comes first because everything
after it converges automatically; without it the spec keeps regressing.

## Phase 0 — the guard (~half day)

`scripts/verify-design-register.mjs`, modeled on `verify-submission-readiness.mjs`.
Two modes:

- **Census** (`npm run verify:design`): repo-wide violation count per rule per
  file — the burn-down number. Non-blocking.
- **Ratchet** (`--staged`, wired into `.githooks/pre-commit` alongside the
  secrets scan): fails the commit if a staged file violates a lintable rule.
  Touch a file, clean it — remaining passes are forced to be small.

Lintable rules:

1. `fontWeight` ≥ 800 in `apps/default/{components,app}` (spec caps UI at
   600–700; display serif is 400).
2. Raw `rgba(255,255,255,…)` / `rgba(0,0,0,…)` literals — must resolve through
   `COLORS`/`HAIRLINE` in `design-tokens.ts`.
3. `<LinearGradient>` with `colors` other than the app-background triple
   `["#080A17","#11162B","#21172D"]`, outside the allowlist
   (`ui/primary-button.tsx` is the one special material; a small exempt list
   covers existing decorative uses pending convergence).
4. Emoji-range characters in UI source, outside the allowlist (alchemical
   glyphs on `landing.tsx`, lane icons in `cold-start-progress.tsx` /
   `architecture-diagram.tsx` / `transmission-player.tsx`).

## Phase 1 — the first five minutes (~2 days)

- **Auth** (`auth-screen.tsx`): remove the typewriter tagline (spec: "reads
  as slow") and the breathing aura (motion budget: "removed, not tuned").
  Fix the "about a minute" promise — true or honest.
- **Pass 9** (`ux-direction.md` § Pass 9, `onboarding-flow.tsx`): after step 2
  (name + city) render a real letter addressed to that name in that city;
  frame remaining questions as lines the letter asks. Restyle into corpus
  type in the same pass: 900-weight → serif register, delete the `n / 7`
  counter, gold-pill CTA → `PrimaryButton`, suggestion cards → italic whisper
  lines, gate `spacious-hum.mp3` behind first interaction.
- **Privacy in-product**: `app/privacy.tsx` already exists — one trust line on
  the first intimate question linking to it.

## Phase 2 — paywall register transplant (~1 day)

`voicemail-experience.tsx`: **delete the "Agents at work" pipeline outright**.
Rewrite in the letter's vocabulary: no credits counter, no `AWAKENED` badge,
no milestone progress bar, no `#B388FF→#7C4DFF` CTA. "Awakened" is a
small-caps state line; the pitch is the entitlement thesis (a deeper line,
inference that stays closer), not a pricing card.

## Phase 3 — the close stays closed (~half day)

`futureself-home.tsx`: move `RitualRefinementPrompt` and the
profile-completion prompt **above** `DayClose` (or behind the hero initial).
Remove the streak/divergence mini-stats from `heroStatsGrid` — § One act per
screen: they repeat the Voices tab's nouns.

## Phase 4 — craft sweep (~half day)

- `transmission-player.tsx`: gate `dotPulse`, `breatheOpacity`,
  `cliffhangerDrift` on playback/pending — a settled letter is the stillest
  screen in the product. Collapse the three reporters (pill + lane chip +
  byline) to one.
- Choice cards: spring → `withTiming`/`EASE.out` ("nothing bounces").
- Share copy (`futureself-home.tsx:508,:530`, `signal.tsx`, milestone modal):
  drop 🔮/✨ and the streak-brag frame — share the letter, not the streak.
- `Alert.alert`/`window.prompt`: user-facing errors get in-register lines;
  debug prompts stay behind the dev flag.
- `PRESS_SCALE` → 0.98 (spec is ratified; the token's Kowalski citation loses).

## Phase 5 — scoped burn-down (~1 day)

Do **not** hand-fix all ~280 violations in six days. Fix the judge-path files
(auth, onboarding, `futureself-home*`, `letter.tsx`,
`transmission-player.tsx`, `voicemail-experience.tsx`, `bottom-nav.tsx`,
archive hero stat tiles) and consolidate the three copies of the 7-color band
ramp into `design-tokens.ts`. The rest stays visible in the census and burns
down post-deadline under the ratchet.

## Deferred — explicitly

- **Shadow teaser at divergence ≥3**: minimal version is one scripted whisper
  line on the gauge — no schema change. Only if phases 0–5 land early.
- **Metaphor vocabulary** (letter / transmission / voicemail / the line):
  needs a `design.md` ruling first (rule before code), then a copy sweep.
- **Full accessibility pass** (10.5–11px `#8C93AE` micro-labels, screen
  readers): post-deadline; flag as known work rather than claim conformance.

## Bookkeeping (per `design.md` § Iteration protocol)

- Amend `design.md` with newly ratified rules as they land (PRESS_SCALE
  ruling lands with Phase 4; vocabulary ruling is deferred work).
- Log each surface's change in `docs/craft-pass.md`; mark pass 9 shipped in
  `docs/ux-direction.md`.
- Verify: `npm run typecheck` stays **0**, `npm run verify:submission`, and one
  manual web walkthrough auth → onboarding → first letter → close.
