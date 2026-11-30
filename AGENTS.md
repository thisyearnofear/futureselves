## AI Provider Configuration

Set the following environment variables to configure AI inference providers:

- `ANTHROPIC_API_KEY` - Primary provider (Claude)
- `FEATHERLESS_API_KEY` - Fallback provider (Llama 3.1 70B)
- `VENICE_API_KEY` - Fallback provider (Llama 3.1 70B via Venice AI)
- `MELIUS_API_KEY` - Agentic workflow orchestration (The Last Voicemail)

Providers are tried in order. If one is rate limited (HTTP 429), the system automatically falls back to the next configured provider.

> **Strategic direction (November 2026):** The **active focus is Firebase #BuildHybridAI 2026** — deadline **November 30, 2026, 22:00 UTC**, judging Dec 10–16. Submission is **Web-only** (AI Logic hybrid on-device is Chrome-desktop only in the JS SDK); platforms Android/iOS are explicitly out of scope. Read `docs/firebase-hybrid-ai.md` first — it holds the verified contest facts, the rules-leak fixes, and the day-by-day plan.
>
> **Previous direction (August 2026):** The QVAC on-device pivot (Tether Developers Cup) and the Build Small hackathon (`hf-space/`) are both **complete, submitted, and no longer the active focus**. The QVAC local-AI mode's code remains (dormant — packages uninstalled Nov 2026, see below) and the "zero third-party network calls" constraint documented below and in `docs/remote-apis.md` was specific to that submission and is no longer a hard rule for new work. **RevenueCat Shipaton 2026 (Aug 1 – Sep 30, 2026) is closed** — its integration shipped and remains live in the product (`awakened` entitlement → `personas.tier`), but it is no longer the active opportunity. See `docs/shipaton-2026.md` for the entitlement model and store-readiness checklist.

> **Historical note (June 2026):** We piloted pivoting the AI + audio layer onto the [QVAC](https://qvac.tether.io) on-device SDK so transmissions, TTS, and STT could run fully on the device, for the Tether Developers Cup submission. See `docs/edge-ai-qvac.md` for the full plan and `docs/privacy-posture.md` for the public-facing privacy statement. **The `@qvac/*` packages were uninstalled in Nov 2026** (~5.4 GB of native runtimes) when the Firebase AI Logic hybrid path superseded them — the code remains but is dormant: Metro maps every `@qvac/*` specifier to `apps/default/stubs/@qvac/*.js` on all platforms and `stubs/qvac-sdk.d.ts` keeps tsc happy. Restore by re-adding `@qvac/sdk` + `@qvac/decoder-audio` to `apps/default/package.json`.

> **Type safety (Nov 2026):** both projects now compile with **0** TypeScript errors (`npm run typecheck`). The old "don't increase the 153" convention is dead — any error is a regression. Two rules matter most: never spread an `as any` into `defineSchema` (it collapses `DataModel` to `GenericDataModel` and untypes the whole backend), and never let two `convex` versions exist in `node_modules` (`npm ls convex` must show one). See `docs/typecheck.md`.

## Project Structure

- `apps/default/hooks/use-morph-progress.ts` - Wrapping-progress scrub primitive (adapted from the Luma Dream Machine Canvas2D morph effect) — drives crossfades between N discrete visual states via reanimated shared values
- `apps/default/components/morphing-avatar.tsx` - Crossfades between cast-member portraits using `use-morph-progress`; reuses `avatar-reveal.tsx`'s image-resolution rules and supports the same rounded-square `shape="object"` treatment used by Night Desk surfaces
- `apps/default/components/timeline-morph-strip.tsx` - "Your timeline" widget on the constellation page: scrubs across a persona's unlocked voices, auto-positioned by `timelineDivergenceScore`
- `packages/backend/convex/users.ts` - `getCurrentUserId` query; exposes the stable Convex auth user id to the client before a persona necessarily exists (used by `Purchases.logIn`)
- `docs/devpost-submission.md` - **Paste-ready #BuildHybridAI entry**: description, how AI Logic is used, the required Nov 11–30 build disclosure, video shot list. `npm run verify:submission` checks it
- `docs/heygen-video-contest.md` - **HeyGen Video Contest candidate-film brief**: uses the existing VO, protects the Firebase deadline, defines the 70% HeyGen MCP footage/provenance rules. Production only — never post or submit without the owner's final selection
- `docs/competitive-landscape.md` - Comparable products (FutureSelf, MIT Future You, Rosebud, Mindsera, Reflection, Stoic, Finch) with pricing and mechanics, plus the substantiated four-way differentiation and the honest "where they are better" list
- `docs/convergence-plan.md` - **Design convergence plan (phases 0–5 shipped)**: the response to the external "two apps wearing one name" review — guard first, then first-five-minutes, paywall transplant, Today ordering, craft sweep, scoped burn-down. Census: `npm run verify:design`
- `scripts/verify-design-register.mjs` - The lintable part of `docs/design.md`, enforced: UI weight ≥800, raw `rgba(255,255,255|0,0,0,…)` literals, accent gradients, emoji, cold-register alerts (warn-only). `.githooks/pre-commit` runs it on staged files — a file you touch must be clean to commit. Census mode is non-blocking and embedded in `verify-submission-readiness.mjs`
- `docs/craft-pass.md` - Craft passes: findings, what changed, what's queued. Governed by `docs/design.md`'s "1–2 things per pass" protocol
- `docs/deploying.md` - **How this actually ships**: web client = Vercel autodeploy on `main`; backend = manual `npx convex deploy` to prod `kindly-corgi-249` (EU Ireland, `https://kindly-corgi-249.eu-west-1.convex.cloud`) with the `CONVEX_DEPLOY_KEY` from the root `.env` (the CLI's selected dev deployment is stale and unreachable — a deploy aimed at it changes nothing observable). Never `npm run deploy`: its `--env-file` writes client vars into prod's env. Includes the **false-green trap** (a paused, orphaned deployment still accepts a push and still answers `function-spec`, so a spec diff proves nothing about health — hence the 2026-11-24 rebuild), the env-copy procedure incl. the `--from-file` PEM trick proved against `JWKS`, snapshot import verified table-by-table, the RevenueCat webhook 4-curl matrix, why OAuth callbacks follow the deployment, the five-minute human check, and what a deploy key cannot verify (`insights` refuses it; the deployed queries are `authQuery`, so behaviour is a human step), plus why the client's backend address is a committed constant (`apps/default/lib/convex-endpoint.ts`) rather than a Vercel env var, and why `package-lock.json` is committed (Vercel's `npm install --force` resolved a mismatched expo/expo-asset pair and froze the live site)
- `docs/design.md` - The design system as rules (positioning, type, the letter, consequence, wait states, motion budget, iteration protocol). **Read before any UI change**; add a rule before changing code
- `docs/design-research.md` - Market/UX research behind the craft passes: comparable-product mechanics (Lifeline, Reigns, Animal Crossing, Finch, Rosebud), the ranked backlog with live status, and the daylight/economy findings
- `apps/default/components/letter.tsx` - One typography for the transmission in every state (`LetterShape` = `letter` | `whisper` at ≤320 chars, `getLetterShape`, `LetterTitle`, `LetterBody`, 560px measure). Used by the arrival cascade, the settled view, the teaser and the archive
- `apps/default/components/waveform.tsx` - `WaveformScrubber`: 40 deterministic bars filled to the playback position, tap-to-seek via an `onLayout`-measured width (identical on web and native). Replaces the flat progress bar in the web player
- `apps/default/lib/letter-mends.ts` + `apps/default/components/transmission-player.tsx` (`MendMargin`) - **A revision is shown, not hidden**: register breaks and over-length sentences are deleted from the model's output before filing and returned **verbatim**, rendered as a gold margin line under the letter (`I struck a sentence` → `written first, taken back`). Rendering cleanup is never reported; the margin never authors. Session-only by design (the archive holds the letter as filed). Rule in `docs/design.md` § The letter; tests in `convex/client-lib/letter-mends.test.ts`
- `apps/default/components/ui/night-dither.tsx` + `apps/default/assets/images/night-dither.png` - **The night is printed, not lit**: a generated 8×8 Bayer tile (4px cells, 115 bytes) tiled over the paper swatch at 0.06/0.05. Static, luminance-blind, and honest about it. Verify texture by hiding it and diffing two frames (mean |Δ| ≥ 3/255) — see `docs/design.md` § Materials
- `apps/default/lib/reveal-timing.ts` - Named delay fields (`uniform`/`sweep`/`radial`) returning a millisecond offset inside a caller-supplied budget: the stagger is a field, not a constant. Used by the waveform settle and the whisper reveal; pinned by `convex/client-lib/reveal-timing.test.ts`
- `apps/default/app/memory.tsx` - "What the line remembers": the browsable memory surface (notes back, threads with their state, voices that have spoken). Quotes in italic serif, states in small caps, totals as small print — see the Memory section of `docs/design.md`
- `packages/backend/convex/memory.ts` - `getMemoryLedger` query behind that screen: fixed `.take()` limits, `returns: memoryLedgerReturnValidator`, no client-side casts
- `docs/ux-direction.md` - **UX direction**: a diagnosis of the live surfaces (seven onboarding questions before any product, "today" as a document rather than an act, no close to the day, sound only inside the letter) and six ranked passes (9–14) with the guardrails — no gamification, no tours, no extra surfaces. Read before redesigning any screen
- `docs/night-desk-plan.md` - **Night Desk visual-language pass**: the implementation plan for making the app less verbose and more visual through object presence, physical correspondence, gather/arrive/settle motion, and strict copy budgets. First sequence landed in craft passes 23–28; read before visual redesign work and use its remaining-work list rather than opening new surfaces
- `apps/default/lib/sound.ts` + `apps/default/lib/sound-cues.ts` - The three ritual cues (`arrival` / `commit` / `unlock`) as a preference store + a pure WAV synthesiser; `packages/backend/convex/client-lib/sound-cues.test.ts` asserts the mix (peak budget, the commit's pitch fall) so a later tuning pass cannot turn a cue into a chime
- `apps/default/components/you-sheet.tsx` + `apps/default/components/futureself-home-sections.tsx` (`DayClose`, `SundayLetter`) - **The close, the week and "me"**: the day ends in the letter's voice with one note kept for the morning (today's `replyNote` → tomorrow's `epigraphQuote`); the weekly synthesis is a letter at the top of the day, only while its own week is current; one initial in the hero opens the four facts about you. Rules in `docs/design.md` § The close, § Register, § One act per screen
- `docs/typecheck.md` - **Type safety: 153 errors → 0.** Read before touching `schema.ts`, adding a Convex function, or installing packages. Explains the two root causes (an `...(authTables as any)` schema spread, and a duplicate `convex` install), the eight live bugs that were hiding behind them, and the rules for keeping the baseline at zero
- `apps/default/lib/inference-telemetry.ts` - In-memory ring buffer of inference events (lane, model, latency, fallback reason) + `openInferencePanel` + `readLaneEnvironment`. No prompt or response content is recorded
- `apps/default/lib/inference-timeout.ts` - `withTimeout` + `GENERATION_TIMEOUT_MS` (90s): bounds every generation await so a never-settling lane rejects into the failure card instead of stranding the reader in the arrival ceremony. Does not cancel the underlying work — a late letter still files. Tests in `convex/client-lib/inference-timeout.test.ts`
- `apps/default/components/inference-lane-panel.tsx` - Bottom sheet behind the Inspect › receipt link: per-request "asked lane vs served lane" log (incl. `held local` confession rows) plus the environment block (provider, App Check credential/rejected attestation, Prompt API, Nano availability) and the judge-mode Free ↔ Awakened tier switch. No origin-trial row: current desktop Chrome exposes the Prompt API without a token; availability is hardware/settings/policy
- `docs/shipaton-2026.md` - **Active hackathon.** RevenueCat Shipaton 2026 submission plan: entitlement model, paywall, webhook sync, remaining store-readiness checklist
- `apps/default/lib/revenuecat.ts` - RevenueCat SDK lifecycle: `configureRevenueCat`, `useCustomerInfo`, `useIsAwakened` — client-side entitlement state, platform-guarded (no-op on web)
- `packages/backend/convex/revenuecat.ts` - Webhook handler (`http.ts` route) + `syncEntitlementFromClient` mutation; maps the `awakened` RevenueCat entitlement onto `personas.tier`/`premiumSource`
- `apps/default/lib/qvac.ts` - QVAC SDK lifecycle hooks — **dormant** (packages uninstalled; resolves to throwing stubs via metro.config.js). Kept so call sites compile; see restore note above
- `apps/default/lib/ai.ts` - AI provider runtime split (`getAIProvider()`, `isLocalMode()`, `isFirebaseMode()`); `"firebase"` honored on all platforms for the #BuildHybridAI submission build
- `apps/default/lib/firebase.ts` - Firebase app init + App Check (debug token only in development/native builds; production web ignores `EXPO_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN` even if present and always uses **reCAPTCHA Enterprise / Fraud Defense** — classic v3 is no longer registrable for new web apps, so the SDK uses `ReCaptchaEnterpriseProvider`). Lazy — never inits unless Firebase is configured
- `apps/default/lib/firebase-config.ts` - The Firebase **web** config + the App Check Enterprise key id, committed on purpose: both are public identifiers, and while they lived only in the hosting dashboard the deployed build silently fell back to the legacy lane. Guarded by a path-scoped exemption in `.githooks/pre-commit`
- `apps/default/lib/firebase-ai.ts` - Firebase AI Logic hybrid lane: `PREFER_ON_DEVICE` (free) vs `PREFER_IN_CLOUD` (Awakened `gemini-3-flash-preview`, degrade chain `gemini-3.8-flash` → `gemini-3.5-flash-lite`, 2048-token thinking headroom); Android on-device via `expo-ai` dynamic import; `reflectConfessionLocally` keeps confessions `ONLY_ON_DEVICE` (`held local`, 0 bytes) when Nano is unavailable; `FirebaseInferenceError` throws instead of a silent template fallback; returns `inferenceSource` persisted to `transmissions.inferenceSource`
- `apps/default/lib/firebase-tts.ts` - Speech for the firebase build: OS synthesis free path (web `speechSynthesis` / expo-speech), Gemini TTS via AI Logic `speechConfig` premium path (`synthesizeGeminiSpeechBytes` → WAV bytes for the audio cache; `synthesizeGeminiSpeech` → data URI for web players); `lib/tts-wav.ts` passes `RIFF`/wav audio through untouched (no double WAV header on `gemini-3.8-flash-tts`)
- `apps/default/lib/demo-timeline.ts` - **"Step into Day 30" judge mode**: reactive store seeded with Maya's Day-30 timeline (30-day streak, 10-star constellation, 7 archived transmissions, memory ledger, Sunday letter); auto-activates on `?demo=day30`; demo actions mirror the real mutation shapes so receive/choice/response stay live
- `apps/default/lib/tier-override.ts` - Session-scoped Free ↔ Awakened tier override (`useSyncExternalStore` + sessionStorage) used by the judge-bar lane switch; read by `revenuecat.web.ts` outright and as an override in `revenuecat.ts`
- `video/hybrid-ai-demo/` - **Rendered #BuildHybridAI demo film** (HyperFrames): 7 compositions over 11 submission-time live-app captures, Kokoro VO + caption track; `npx hyperframes check` clean, output `renders/hybrid-ai-demo_2026-11-29_21-50-19.mp4` (2:09, 1920×1080, 30fps) awaiting YouTube upload. Its captures are frozen pre-Night-Desk submission evidence, not a representation of the current visual pass
- `apps/default/lib/firebase-live.ts` - Gemini Live API voice sessions (`useFutureSelfLive` + `startAudioConversation`): real-time bidirectional voice with the future self — Awakened tier, web only (needs Web Audio); `EXPO_PUBLIC_FIREBASE_LIVE_MODEL` override
- `apps/default/lib/firebase-image.ts` - Avatar image gen via AI Logic `ResponseModality.IMAGE` (Nano Banana `gemini-3.1-flash-image`); orchestrated in futureself-home via `face.getAvatarPrompt`/`generateAvatarUploadUrl`/`saveClientAvatar` — replaces Replicate in firebase mode
- `apps/default/lib/transmission-prompt.ts` - Shared prompt/JSON-parse/scripted-fallback used by BOTH the QVAC (`local-llm.ts`) and Firebase paths — keep in sync with `convex/game.transmission.ts:buildPrompt`
- `apps/default/hooks/use-speech-recognition.ts` - Provider-agnostic STT dispatcher: `sttModelId` selects the dormant QVAC Parakeet backend (`expo-audio` → `useLocalSTT`), `osBackend` selects OS-level recognition (web `SpeechRecognition` / Android `expo-speech-recognition`)
- `apps/default/hooks/use-ondevice-readiness.ts` + `apps/default/lib/ondevice-readiness-context.tsx` - Provider-agnostic cold-start readiness (replaces `use-qvac-prewarm`/`qvac-prewarm-context` at the UI layer): local → delegates to `useQVACPrewarm`; firebase+Android → `expo-ai` `getAvailabilityAsync`/`prepareAsync` for the Gemini Nano download with progress; web → immediately ready. Feeds `ColdStartProgress`
- `apps/default/lib/local-llm.ts` - Client-side LLM orchestrator: builds the transmission prompt locally, calls QVAC `chatCompletion`, parses JSON, falls back to built-in script
- `apps/default/lib/audio-cache.ts` - Persona-scoped TTS audio cache (WAV files on disk, metadata in `expo-secure-store`); evict, getCacheSizeBytes for the readout chip
- `apps/default/hooks/` - Native hooks: `use-network-kill`, `use-transmission-audio` (provider-agnostic TTS pre-generation + retry; pluggable `AudioSynthesizer` — QVAC `useLocalTTS` or `synthesizeGeminiSpeechBytes` → shared `audio-cache`), `use-related-signals` (embedding-based similarity), `use-qvac-prewarm` (dormant QVAC loader; call sites go through `use-ondevice-readiness`)
- `apps/default/components/futureself-home.tsx` - Hosts the cloud-call enforcement: `voicemailNative.generateNativeVoicemail` and `face.generateAvatar` are guarded by `noServerAI` (local OR firebase mode) so submission builds make zero third-party AI calls during a ritual loop
- `apps/default/components/` - Client UI (see `apps/default/components/` for the full list; key ones below)
- `apps/default/components/constellation-map.tsx` - Visual star map of voice constellation with animated glows and divergence warping
- `apps/default/components/divergence-gauge.tsx` - Visual arc gauge for the timeline divergence score
- `apps/default/components/ritual-state.tsx` - Game-state visualization: streak risk, streak-freeze shield, choice patterns, consequence chains
- `apps/default/components/bottom-nav.tsx` - Bottom tab navigation (Today / Voices / Archive). The Football tab is hidden by default for the public release — set `EXPO_PUBLIC_SHOW_FOOTBALL=true` to restore it; the routes stay registered so deep links (`futureself://football*`, `/challenge`) still resolve.
- Deep-link rule verified 2026-11-30: direct signed-out entry to `/archive`, `/memory`, `/constellation` must render the auth entrance, and `?demo=day30` deep links must render seeded demo surfaces without protected Convex queries. The root-layout prewarm query is auth/demo-gated; do not make it unconditional again.
- `packages/backend/convex/game.ts` - Game actions including transmission generation
- `packages/backend/convex/melius.ts` - Melius MCP client for agentic workflows
- `packages/backend/convex/voicemail.ts` - 'The Last Voicemail' critique-driven pipeline
- `apps/default/stubs/` - Metro-resolved stand-ins for the uninstalled `@qvac/*` packages (`@qvac/sdk.js`, `@qvac/decoder-audio.js`, `qvac-sdk.d.ts` ambient declaration)
- `hf-space/` - Build Small hackathon submission (Gradio Space): MiniCPM 2.5 + Nemotron-Parse + Kokoro TTS — **live at https://papajams-futureselves.hf.space** on T4 GPU
- `docs/edge-ai-qvac.md` - Canonical QVAC edge-AI plan (LLM, TTS, STT, embeddings, switch points, phases, tracks, public-surface rules, UX overhaul)
- `docs/visual-upgrade.md` - Avatar system design (Tier 1 superseded by Phase 6.5; Tier 2 still deferred)
- `docs/privacy-posture.md` - Public-facing privacy statement (hosted on the marketing site)
- `docs/remote-apis.md` - Canonical inventory of every remote API the project can touch (Anthropic, ElevenLabs, Replicate, Melius, Convex, OAuth providers, QVAC registry) with per-API call sites, env vars, and submission-build status
- `docs/audit-log.md` + `docs/sample-audit-log.jsonl` - Structured JSONL audit log of QVAC SDK calls (model loads/unloads, LLM/TTS/STT/embedding metrics inc. TTFT and tokens/sec). Logger at `apps/default/lib/audit-log.ts`. Gated by `EXPO_PUBLIC_AUDIT_LOG=1`. Required artifact for the hackathon evidence bundle.
- `docs/build-small-strategy.md` - Prize strategy for the Build Small hackathon (separate submission via `hf-space/`)

## RevenueCat / Monetization (shipped — Shipaton 2026 closed)

RevenueCat powers in-app purchases for the "Awakened" premium tier. Full plan in `docs/shipaton-2026.md`.

- **Entitlement:** `awakened` (RevenueCat dashboard identifier). Maps to the existing `personas.tier === "premium"` field — no schema rename, just a second way to set it.
- **`premiumSource` field** on `personas`: `"streak" | "purchase" | undefined`. Prevents a lapsed RevenueCat subscription from revoking premium status earned via the Day 30/90 streak milestones (`voicemail.milestones.ts`) — only `premiumSource === "purchase"` downgrades on `EXPIRATION`/`CANCELLATION`.
- **App User ID = Convex auth user id** (`ctx.user._id`). `Purchases.logIn(convexUserId)` is called right after Convex auth resolves, so every RevenueCat webhook's `app_user_id` matches a Convex user directly — no separate identity mapping table.
- **Sync is dual-path:** the Convex webhook (`packages/backend/convex/revenuecat.ts`, routed in `http.ts`) is the source of truth; the client also calls `syncEntitlementFromClient` immediately after a purchase/restore completes, since webhook delivery can lag a few seconds and the UI shouldn't wait on it.
- **Webhook auth:** RevenueCat webhooks are not HMAC-signed by default — only a static `Authorization` header value you set in the RevenueCat dashboard. Verified against `REVENUECAT_WEBHOOK_SECRET` in Convex env vars.
- **Env vars (client):** `EXPO_PUBLIC_REVENUECAT_APPLE_API_KEY`, `EXPO_PUBLIC_REVENUECAT_GOOGLE_API_KEY` — placeholders until a RevenueCat project exists; the SDK no-ops gracefully without them (see `apps/default/lib/revenuecat.ts`).
- **Env vars (Convex):** `REVENUECAT_WEBHOOK_SECRET`.
- **Paywall:** `react-native-purchases-ui`'s prebuilt `RevenueCatUI.Paywall` component, configured remotely in the RevenueCat dashboard (no app-store review needed to iterate on paywall copy/design). Surfaced from the premium voicemail gate (`voicemail-experience.tsx`) and Settings.

## Football Path (Tether Developers Cup — QVAC track, submitted)

The Football Path is a goal-achievement feature built for the Tether Developers Cup hackathon (QVAC track). All AI runs on-device via the QVAC SDK — no cloud AI APIs. The 3-minute Cup submission script lives at `demo/CUP_DEMO.md` — use that, not `demo/DEMO.md`, when recording for the Cup deadline.

> **Product status:** The Cup is submitted and this is now a legacy experiment. In the flagship app the Football tab is hidden by default (`EXPO_PUBLIC_SHOW_FOOTBALL=true` restores it) so the public release has one clear job; all routes and code remain intact and deep-linkable.

### Architecture

- `apps/default/lib/football-llm.ts` - On-device LLM functions (QVAC SDK only): `extractAmbition` (STT text → structured position/level/description), `generateFootballTransmission` (position-grounded voicemail from future self), `interpretTrajectory` (drill trend → narrative + position suggestion)
- `apps/default/lib/drill-utils.ts` - Sensor measurement utilities: `countJugglePeaks` (accelerometer peak detection), `formatResult`, `isImprovement`, drill metadata, pro benchmarks (`getProComparison`), player card stat engine (`calculateCardStats`, `getCardTier`, `CARD_TIER_COLORS`)
- `apps/default/lib/design-tokens.ts` - Shared design system tokens: animation durations, border radii, easing curves, colors. Single source of truth for UI consistency across personal and football surfaces
- `apps/default/components/football-ambition-declaration.tsx` - Speak-your-dream UI: QVAC STT → LLM extraction → preview → save
- `apps/default/components/football-home.tsx` - Ambition card, Match Day progress tracker (daily engagement loop), receive transmission (QVAC LLM + TTS), drill grid with pro comparisons, player card with next-goal indicator
- `apps/default/components/football-audio-player.tsx` - Self-contained TTS player for football transmissions and trajectory narratives (QVAC TTS, file-based playback, audio cache)
- `apps/default/components/player-card.tsx` - FIFA Ultimate Team style player card (shareable via ViewShot + RN Share), next-goal indicator showing points to next tier and weakest stat to train
- `apps/default/components/drill-reaction-time.tsx` - 5-round tap-based reaction time test (pure software, ms precision, false-start detection, pro comparison + challenge + share on result)
- `apps/default/components/drill-juggling.tsx` - Accelerometer-based juggle counter (expo-sensors, real-time peak detection + offline verification, pro comparison + challenge + share on result)
- `apps/default/components/drill-sprint.tsx` - Manual start/stop sprint timer (pure software, distance selection, ms precision, pro comparison + challenge + share on result)
- `apps/default/app/football.tsx` - Football Path route (switches between ambition declaration and home)
- `apps/default/app/football-drill.tsx` - Drill route (hosts all 3 drills, handles completion flow: start session → complete → recompute trajectory → QVAC LLM interpretation → save narrative → post-drill result summary with next-drill cards + challenge)
- `apps/default/app/challenge.tsx` - Deep link route for challenge-a-friend viral loop (`futureself://challenge?drill=X&target=Y&from=Z`). Handles challenge banner → drill → win/loss comparison → challenge back. Redirects to ambition declaration if no ambition exists
- `packages/backend/convex/football.ts` - Convex API: `getActiveAmbition`, `saveAmbition`, `startDrillSession`, `completeDrillSession`, `getDrillHistory`, `getTrajectories`, `recomputeTrajectory`, `updateTrajectoryNarrative`
- Schema tables: `ambitions`, `drillSessions`, `trajectories` (in `schema.ts`)
- Validators: `drillTypeValidator` (reaction_time, juggling, sprint), `positionValidator` (8 football positions + unknown), `coachPersonaValidator` (tactician, enforcer, mentor, broadcaster) (in `validators.ts`)
- **Coach persona** is the on-device LLM voice for football transmissions. The user picks one during ambition declaration (`football-ambition-declaration.tsx`); `COACH_PERSONAS` in `apps/default/lib/football-llm.ts` injects a non-negotiable persona-style block into `buildFootballPrompt`. Today this is a system-prompt injection — when `@qvac/sdk` ships `loadAdapter`, the same `coachPersona` key on `ambitions` becomes the handle for a hot-swappable local LoRA persona, zero code change at the call site.

### Measurement vs AI separation

The QVAC track requires all AI to run on-device through the QVAC SDK. The measurement layer uses native sensors (accelerometer) and pure software (tap/timer) — it is NOT AI. This keeps it outside the QVAC track's on-device-AI-only rule. The interpretation of measurement results runs through QVAC LLM separately.

### User flow

1. User taps Football tab → sees ambition declaration
2. Speaks dream → QVAC STT transcribes → QVAC LLM extracts {position, level, description}
3. Confirms → ambition saved to Convex
4. Football home shows → Match Day progress bar (0/3 drills) → taps "Receive transmission" → QVAC LLM generates voicemail grounded in position + level → QVAC TTS synthesizes voice on-device
5. Taps a drill card → drill screen opens → completes drill
6. Result saved → trajectory recomputed → QVAC LLM interprets → narrative saved
7. Post-drill result summary shows: score, pro comparison, next-drill cards, challenge + see card buttons
8. Returns to football home → Match Day progress updated → player card shows updated stats + next-goal indicator (points to next tier, weakest stat to train)
9. Taps player card → captures as image → share sheet opens with deep link

### Viral loop (challenge a friend)

1. User completes a drill → taps "Challenge" → share sheet opens with `futureself://challenge?drill=X&target=Y&from=Z`
2. Friend opens link → sees challenge banner ("Beat Alex's 340ms")
3. If friend has ambition → drill starts immediately; if not → redirected to declare ambition first (new user acquisition)
4. Friend completes drill → sees win/loss comparison vs. challenger + pro player
5. Friend taps "Challenge back" → creates a new deep link → the loop continues

### Engagement loop (Match Day)

- Football home tracks which of 3 drills were completed today via `startedAt` timestamps
- Progress bar: 0/3 → 1/3 → 2/3 → 3/3
- When all 3 done: "Match complete — come back tomorrow for your next match"
- Gives users a concrete daily goal and reason to return

### Deep linking

- URL scheme: `futureself` (defined in `app.json`)
- Expo Router handles deep links automatically based on file structure
- `futureself://challenge` → `app/challenge.tsx` (challenge a friend viral loop)
- `futureself://football` → `app/football.tsx` (football path)
- `futureself://football-drill?type=X` → `app/football-drill.tsx` (specific drill)

## Build Small (hf-space/) notes — submitted, historical

- Space uses Gradio 5.50.0 (Python 3.13 compat)
- Kokoro TTS skipped on Space (spacy dep chain has no cp313 wheel); falls back gracefully
- `gr.Timer` polling replaces removed `every=` parameter
- `gr.BrowserState` persists session across page refreshes via `to_dict()`/`from_dict()`
- T4-small GPU at $0.40/hr; sleeps after 10min idle

## Rate Limiting

The `RateLimiter` class in `ai.ts` implements a token bucket algorithm for per-provider rate limiting.

## QVAC SDK notes

When working on the local-AI pivot, keep these in mind:

- The on-device path lives in the **client** app (`apps/default`), not in Convex. QVAC is an Expo runtime target, so `@qvac/sdk` installs there.
- The **soft-de-risk HTTP server** path (`QVAC_HTTP_URL`) is **internal/dev only** — it is not the submission path and not the public app. Per `docs/edge-ai-qvac.md` §3.5, the public submission is fully local.
- Model lifecycle hooks (load/unload/onProgress) belong in a new `apps/default/lib/qvac.ts` and must expose clean named hooks (`useQVACModel`, `useLocalTTS`, `useLocalSTT`). Do not put them in the Convex runtime.
- Local model cache keys should be namespaced by user persona id and stored in `expo-secure-store` (already a dep). The cache encryption key is held in the device's secure enclave.
- For tests, mock `@qvac/sdk` at the module boundary. Do not hit real on-device inference in unit tests.
- The primary demo device is an **iPhone** (dev/test) or a **mid-range Android** (QVAC submission headliner, per `docs/edge-ai-qvac.md` §3.5). macOS (Apple Silicon) is the dev/test target — the `darwin-arm64` prebuild runs the full SDK natively on your Mac for fast iteration. iOS builds ship via EAS (`eas build --profile development --platform ios`). Android is not required for daily development but must be verified for the QVAC submission.
- **node_modules trim:** `@qvac/sdk` installs ~4.2 GB of native ML runtimes as direct deps. `scripts/trim-node-modules.mjs` runs on postinstall and keeps only the three runtimes we use (`llm-llamacpp`, `tts-ggml` for Supertonic3, `transcription-parakeet`) and only for `darwin-arm64`, `ios-arm64`, and `android-arm64`. It also removes heavy transitive deps (`bare-ffmpeg`, `react-native-bare-kit`, `rocksdb-native`). Reduces node_modules from ~5.6 GB to ~1.3 GB. The trim is fragile — it will break if the SDK internally imports a removed package at runtime.
- **QVAC SDK 0.14.0:** We're on the latest release. Key 0.14 features we benefit from: Supertonic3 TTS (31 languages, up from 5 — we switched from Chatterbox to Supertonic3), Whisper STT now GPU-accelerated on iOS, Parakeet STT on Android GPU, thinking tokens kept out of KV cache (better LLM performance), leaner SDK startup. See [release notes](https://docs.qvac.tether.io/reference/release-notes/).

<!-- convex-ai-start -->
This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read `convex/_generated/ai/guidelines.md` first** for important guidelines on how to correctly use Convex APIs and patterns. The file contains rules that override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running `npx convex ai-files install`.
<!-- convex-ai-end -->

## Deployment hard-won lessons (Nov 2026 incident — deploys silently failing for a day)

- **Never put bundle-critical images in Git LFS.** `*.webp` was LFS-tracked; Vercel does not materialise LFS objects, so metro's image pipeline read 131-byte pointer files and every deploy died with `unsupported file type: undefined`. LFS is only for genuinely large media (`*.wav`, `*.mp3`, `*.webm`) that is not in the web bundle's critical path. If an asset is `require()`d by app code, it must be a real git blob.
- **After every push to main, verify the deploy actually landed.** Pushes trigger builds that can fail silently — `curl -s https://futureselves.vercel.app/ | grep -o 'entry-[a-f0-9]*'` and compare the hash over a few minutes, and/or check the bundle contains what you shipped: `curl the entry js and grep for a token your commit adds`. A green push is not a green deploy.
- **Repro test for asset-type build failures:** write garbage into the asset locally and run `npx expo export --platform web --clear` — metro reads image files at bundle time, so corrupt/pointer content fails the same way Vercel fails.
- **Beware turbo/metro caches when testing builds.** `--force` the turbo run and `--clear` expo, or a warm cache will lie to you (a "successful" 4s build is cache, not proof).
- GitHub: the repo-owning account is `thisyearnofear` — pushes as `sneldao`/`udirobert` 403. If push fails, `gh auth switch --user thisyearnofear`.
- ego-browser task space id **7** ("futureselves visual verification") has a fresh-account session ("Alex") for live visual passes; Vercel dashboard is logged in there as "Papa's projects".
