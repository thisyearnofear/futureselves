# Devpost submission — #BuildHybridAI 2026 (paste-ready draft)

> **Status:** **SUBMITTED** on Devpost — submission `1320140-future-selves`,
> https://devpost.com/submit-to/31808-buildhybridai-2026/manage/submissions/1320140-future-selves/finalization
> (editable until the deadline). **One manual step remains: flip the YouTube
> video from unlisted to public before 22:00 UTC** — that switch is on
> YouTube, not Devpost. Updated 2026-11-30: the live Devpost draft was
> finalized in the form itself — description gains the archive-receipt judge
> step, the both-lanes-verified production evidence, and the bounded-wait
> accomplishment; testing instructions gain the environment note for
> automated/datacenter reviewers; the disclosure gains item (10). The story
> below differs from the live draft — the live draft is authoritative.
> Updated 2026-11-29: demo video URL pasted
> (**https://youtu.be/HkE3m4BL8AA** — currently *unlisted* per Devpost's
> "public or unlisted" form rule; flip to public before the deadline if no
> better cut replaces it), description refreshed with the Judge Quickstart,
> correct degrade-chain models, Inference Receipt and `ONLY_ON_DEVICE`
> confession boundary; testing instructions now lead with `?demo=day30`;
> existing-app disclosure extended with the Nov 29 truthfulness pass. The
> story below differs from the live draft — the live draft is authoritative.
>
> **Deadline:** Nov 30, 2026, 22:00 UTC. Target submit date: **Nov 27** (see
> the plan in `docs/firebase-hybrid-ai.md`).

## Form fields

| Field | Value |
|---|---|
| Project name | Future Selves |
| Tagline | `The subscription tier IS the inference mode.` |
| Platform category | **Web** (Chrome) |
| Hosted project URL | https://futureselves.vercel.app |
| Demo video | https://youtu.be/HkE3m4BL8AA (unlisted for now, ≤3 min, English — flip to public before deadline if kept) |
| Repository | https://github.com/thisyearnofear/futureselves (MIT) |
| Existing app? | **Yes** — pre-existing code, significantly extended Nov 11–30. Disclosure below. |

## 30-second Judge Quickstart

No signup, no install — Chrome on desktop:

1. Open **https://futureselves.vercel.app/?demo=day30** (or click **"Step into
   Day 30"** on the landing page). You land inside Maya's lived-in Day-30
   timeline — Sunday letter, six-voice constellation, seven-letter archive,
   memory ledger.
2. In the judge bar, toggle **Free · Device first (`PREFER_ON_DEVICE`) ↔
   Awakened · Cloud first (`PREFER_IN_CLOUD`)** — the entitlement rewires the
   preferred inference lane live; the receipt still reports which lane served.
3. Click **"Write live letter"**, give today one word, and a real letter is
   generated in front of you.
4. Read the **Inference Receipt** beneath the `P.S.` — exact lane, model,
   latency, and `CONFESSION HELD LOCAL · 0 BYTES SENT`.
5. Tap **Inspect ›** to open `InferenceLanePanel`: every request's asked-lane
   vs. served-lane, model id, latency, App Check and Prompt API status.

## Built with

`firebase` · `firebase-ai-logic` · `gemini-nano` · `chrome-prompt-api` · `app-check` · `expo` · `react-native` · `typescript` · `convex`

## Description

**Future Selves is a daily voice ritual.** You open the app, give today one
word, and your future self leaves you a voicemail: a short transmission about
the choice you're circling, a cliffhanger for tomorrow, and one specific thing
to do today. Do it for thirty days and the archive becomes a portrait of who
you're becoming — and of the selves you didn't become.

It's the kind of product where inference cost is the business model. A daily
ritual means per-user inference **that repeats every day, forever**. So the
app doesn't have an AI feature with a paywall bolted on — it has an
architecture where the billing tier *is* the inference lane:

| Tier | Lane | Effect |
|---|---|---|
| Free | `PREFER_ON_DEVICE` — Gemini Nano via Chrome's Prompt API | when Nano is available: ~zero marginal cost, works offline, nothing leaves the machine; otherwise the cloud fallback is honestly receipted |
| Awakened | `PREFER_IN_CLOUD` — `gemini-3-flash-preview` (degrades `gemini-3.8-flash` → `gemini-3.5-flash-lite`) | better prose, and unlocks the live-voice conversation |

One SDK, one call site (`getGenerativeModel(ai, { mode })`), two lanes, and
`response.inferenceSource` tells the user which one served them — persisted on
the row and shown as a pill: **"On your device"** or **"Firebase."** Tap the
pill and you get the session's inference log: every request, the lane that
actually served it, the model, the latency, and whether App Check attestation
and the Prompt API are available. The claim is checkable, per request, not a
line in a README.

## How I used Firebase AI Logic

Everything generative goes through AI Logic. Nothing else is called.

- **`apps/default/lib/firebase-ai.ts`** — one hybrid model factory for both
  text features (daily transmission, weekly synthesis), with JSON-schema
  constrained decoding on both sides (`responseMimeType` in cloud,
  `responseConstraint` on-device) so the same parser handles either lane.
- **`apps/default/lib/firebase-tts.ts`** — OS speech synthesis for the free
  tier (which keeps the *free* ritual genuinely free), Gemini TTS
  (`gemini-3.8-flash-tts`) for Awakened.
- **`apps/default/lib/firebase-live.ts`** — Gemini Live API: Awakened users
  can *speak back* to their future self, with the cast's voice and live
  transcription. This is the feature the paywall actually sells.
- **`apps/default/lib/firebase-image.ts`** — cast portraits via Nano Banana.
- **`apps/default/lib/firebase.ts`** — app init + **App Check**. Production web
  is registered on reCAPTCHA Enterprise (Fraud Defense) and the app verifiably
  reaches the cloud lane on the public URL, not just the debug token path.

Design decisions worth calling out:

1. **The tier gate is a single boolean threaded into one function.** There is
   no second code path for premium — the same call site takes a different
   `mode`. That's why the paywall can be flipped live without a release, and
   why the free tier's cost profile is a structural property rather than a
   promise.
2. **Degradation is designed, not accidental.** `PREFER_*` falls back
   silently, so a fallback that fired would look like success. The inference
   log exists precisely so a fallback is *visible* — to the user and to me.
3. **On-device cold starts are announced.** Gemini Nano is a large one-time
   download; `hooks/use-ondevice-readiness.ts` probes `LanguageModel.availability()`
   and streams `downloadprogress` into the app's existing readiness UI. A
   hidden download is a hang.
4. **No other AI provider is reachable in this build.** I audited every call
   site; the pre-existing Anthropic/ElevenLabs avatar and voicemail paths are
   gated off in firebase mode rather than left dormant-but-live.

**Design evidence, if the judges want receipts:** `docs/design.md` is the
design system written as *rules* (positioning, type, the letter, consequence,
wait states, motion budget) with an explicit 1–2-changes-per-pass protocol;
`docs/craft-pass.md` is the diff history against those rules, including one
where the shipped code violated the spec (a 12.6-second typewriter reveal) and
was measured and removed; `docs/design-research.md` records the comparable
products whose mechanics were studied and what was deliberately *not* copied.
The arrival surface the video shows — the generated letter, its byline, the
lane line during the wait, the per-request inference panel — is the output of
those documents, not a coat of paint over them.

## What I built during the submission period (Nov 11–30, 2026)

Required disclosure — Future Selves existed before this contest.

**Pre-existing (not part of this submission):** the narrative ritual itself —
the Convex backend, the persona/streak/constellation model, the transmission
player, the onboarding flow, the design system, and the earlier QVAC
fully-on-device build.

**Built during the window:**

1. The entire Firebase AI Logic lane: `lib/firebase.ts`, `firebase-ai.ts`,
   `firebase-tts.ts`, `firebase-image.ts`, `firebase-live.ts`, and the
   `"firebase"` value in the provider split (`lib/ai.ts`).
2. The entitlement→lane coupling: `mode` selected by the RevenueCat `awakened`
   entitlement, `inferenceSource` persisted through a new public auth mutation
   and surfaced in the player.
3. Session inference telemetry + the lane panel (`lib/inference-telemetry.ts`,
   `components/inference-lane-panel.tsx`).
4. Web on-device readiness with download progress.
5. The rules-compliance pass: three non-AI-Logic call paths found and gated;
   premium TTS moved off a retired preview model.
6. `docs/firebase-hybrid-ai.md` — the verified rules analysis, platform scope
   decision, and plan this submission followed.
7. The type-safety restoration: 153 → 0 errors, with eight latent bugs fixed
   (`docs/typecheck.md`) — including two that would have broken the tier story
   the video tells.
8. The craft passes that carry the design score: the letter as one typography
   (`components/letter.tsx`), the arrival reveal rebuilt to be readable in
   ~1.1s instead of 12.6s, the wait line that names the inference lane, the
   waveform scrubber, and the rule set in `docs/design.md` they were held to.
   `docs/craft-pass.md` is the record, including the measurement.

9. The second half of the craft work, held to the same protocol (one surface,
   one or two changes, rule written before code): the day now **closes** in the
   letter's voice with one line kept for the morning, which the next letter
   answers as its epigraph (`DayClose`); three ritual cues synthesised from a
   data spec rather than shipped as binaries (`lib/sound-cues.ts`, with a test
   that measures the mix); the weekly synthesis rebuilt as a **Sunday letter** in
   the letter's own type; one quiet mark for "me" opening the four facts about
   you (`you-sheet.tsx`); and **Today reduced to one act** — word, letter, move,
   close — with the constellation, the pattern, the threads and the week moved to
   the tabs that already owned them. `docs/design.md` gained four rules
   (§ The close, § Register, § One act per screen, § Sound and weight) and
   `docs/craft-pass.md` passes 9–13 are the record.
10. The deploy repair, which the demo depended on, and then a second one nobody
   planned for. First: prod was several passes behind the Vercel-deployed client,
   so the live app was calling functions that did not exist there and reading
   state fields the deployed validator never returned — caught up with `main` and
   verified by diffing the deployment's function spec before and after, additive
   only. Then the deeper fault: that deployment turned out to be **paused and
   owned by a different account**, and a paused deployment still accepts a push —
   so the "verified" deploy above was a false green, and the outage only surfaced
   when RevenueCat's webhook test returned 500 *"Cannot run functions while this
   deployment is paused"*. Production was rebuilt end to end on the current
   account: schema + 12 components deployed, 370 rows across 20 tables imported
   and verified table-by-table by re-export, all 11 env vars copied (including
   reconstructing a PEM private key and *proving* it against the deployment's own
   `JWKS`, so imported auth sessions stay valid), the client repointed, and the
   RevenueCat webhook moved and re-tested to 200. `docs/deploying.md` is the
   record of how this ships, what a deploy key cannot verify, and the
   false-green trap.

11. The last craft stretch before recording (passes 14–22), where the design
   score actually comes from. The backlog was read against two external
   references and fifteen named mechanisms, then built one rule at a time
   (`docs/text-and-render-craft.md`): **the stagger is a field, not a number**
   (`lib/reveal-timing.ts`); the night is **printed, not lit** — a generated
   8×8 Bayer tile over the paper swatch, verified by hiding it and diffing two
   frames; **the voice settles into the page** — a finished waveform closes
   rather than sitting there as a spent control; and the one that is a product
   idea rather than a finish, **a revision the letter admits to**: sentences the
   model should not have written (a register break, a letter past the read
   budget) are deleted before filing and returned **verbatim**, shown beside the
   letter in gold — `I struck a sentence` → `written first, taken back`. Every
   generative product rewrites in silence; in a letter, a correction is visible.
   `docs/design.md` gained a rule per pass and `docs/craft-pass.md` passes 14–22
   are the record, including what was **not** proved.

12. The Nov 29 judge-facing pass: **"Step into Day 30" judge mode**
   (`lib/demo-timeline.ts`, `?demo=day30`) with a full seeded 30-day archive,
   constellation, and memory ledger, plus a live Free ↔ Awakened lane switch
   (`lib/tier-override.ts`) wired into the real `useIsAwakened` gate; an honest
   **Inference Receipt** beneath every letter (`transmission-player.tsx`) and a
   visible failure card (`FirebaseInferenceError`) replacing the silent
   template fallback; an explicit **`ONLY_ON_DEVICE` confession privacy
   boundary** (`reflectConfessionLocally` in `lib/firebase-ai.ts`) — reflected
   locally when Nano is ready, held strictly on-device with 0 bytes sent when
   Nano is unavailable; the Awakened cloud fallback chain
   (`gemini-3-flash-preview` → `gemini-3.8-flash` → `gemini-3.5-flash-lite`)
   with 2048-token thinking headroom, a WAV-passthrough fix for
   `gemini-3.8-flash-tts` (`lib/tts-wav.ts`), a Spark `ensureAvatar` guard, SPA
   rewrites in `vercel.json`, and web `/archive` + `AvatarReveal` fixes; the
   Nov 30 follow-up (`a8a66b9`) fixed signed-out and `?demo=day30` deep links
   so they render an entrance/seeded surface instead of blanking, kept
   production web on reCAPTCHA Enterprise even if a debug-token env var is
   present, and made rejected App Check attestation visible in the inference
   panel; the final judge-path pass made "Step into Day 30" the primary
   entrance and stamped all seven seeded archive letters with lane provenance
   (three on-device Gemini Nano, four cloud `gemini-3.8-flash`, with latency),
   so the hybrid split is visible without depending on the judge's hardware,
   network, or reCAPTCHA score; and the 2:09 1920×1080 `#BuildHybridAI` demo
   film rendered at
   `video/hybrid-ai-demo/renders/hybrid-ai-demo_2026-11-29_21-50-19.mp4`.

13. The Nov 30 resilience-and-evidence close. **The wait now has an exit**:
   every generation await is bounded at ninety seconds
   (`lib/inference-timeout.ts`, tested in `client-lib/inference-timeout.test.ts`)
   and rejects into the same honest failure card as every other lane failure —
   a promise that never settles can no longer strand a reader inside the
   arrival ceremony, and the ceremony itself says "still writing — this can
   take a minute" once its phases end rather than going dead quiet. **Both
   production lanes were verified live end-to-end on the public URL in ordinary
   desktop Chrome** on Nov 30: the free lane receipted
   `GEMINI-3.5-FLASH-LITE · CLOUD FALLBACK · 4.2S` (correctly degrading, since
   current stable Chrome reports `LanguageModel.availability() === "unavailable"`
   even where the Prompt API object is present) and the Awakened lane receipted
   `GEMINI-3-FLASH-PREVIEW · AWAKENED CLOUD LANE · 7.8S`. The App Check
   attestation failure a reviewer can hit in automated or datacenter
   environments was reproduced and diagnosed as environmental — reCAPTCHA
   Enterprise scoring the browser, not a project misconfiguration: the token
   exchange returns 200 with a valid `recaptcha_enterprise` token on the
   production domain in a normal browser — and the failure card now says so in
   plain language instead of showing a raw Firebase string. The visual pass
   that closed the window (craft passes 23–28, `docs/craft-pass.md`): the
   archive restaged as correspondence — sealed letter rows with object
   portraits, postmark dates, and lane provenance as ink stamps — Today opened
   on the voice object rather than a bordered card, and the constellation,
   memory, and entrance brought into the same object-portrait language.

Commits are in the repo history; `git log --since=2026-11-11` is the receipt.

## Challenges

- **The on-device lane is Chrome-desktop-only in the JS SDK.** Firebase's
  Android/iOS on-device adapters are native (Kotlin/Swift), so a React Native
  app cannot reach them without writing an Expo module that wraps
  `firebase-ai-ondevice`. I chose to submit **Web only** rather than ship a
  hybrid claim I couldn't stand behind on two platforms — the rules prefer an
  outstanding single-platform app to a shaky multi-platform one, and a native
  bridge is the documented fast follow.
- **The Prompt API's real gate moved.** While building, the open question was
  flags and origin-trial tokens; by current desktop Chrome the base API is GA
  with no token, and the honest boundary is hardware, free disk, enterprise
  policy, and Chrome's on-device-AI setting. Those machines report
  `LanguageModel.availability() === "unavailable"`, so `PREFER_ON_DEVICE`
  degrades to cloud. Diagnosing that silent fallback is what produced the
  environment block in the lane panel.
- **Structured output across two very different models.** Nano wants a
  `responseConstraint`; Gemini wants `responseMimeType: application/json`.
  Keeping one parser meant constraining both sides and testing the repair path
  on real malformed output.
- **Chrome's model download is invisible to the SDK.** The first on-device
  request can block for minutes. Pre-warming and announcing it was the
  difference between "on-device AI" and "the app is broken."
- **The backend had 153 TypeScript errors, and they were hiding bugs.** Two root
  causes — an `...(authTables as any)` spread that collapsed the schema's data
  model, and a duplicate `convex` install — meant `ctx.db` was untyped
  everywhere. Fixing them took the count to zero and surfaced eight real
  defects, two of them in this submission's own path: `getState` returned a
  field its validator didn't declare, and the entitlement fields
  (`tier`, `voicemailCredits`) never reached the client at all, so the premium
  gate compared `undefined`. The write-up is `docs/typecheck.md`.

## What's next

- **Android + iOS beyond the JS SDK:** a thin Expo module bridging
  `firebase-ai-ondevice` (Android) and Apple Foundation Models (iOS) so
  on-device inference stays inside the AI Logic surface — App Check attested
  and `inferenceSource`-reporting.
- **Remote Config** driving the tier→model map, so model churn and paywall
  experiments don't need a release.
- **Firestore offline persistence** for the ritual journal, so a check-in
  survives a cold offline day.

---

## Video: shot list (≤3 min, 16:9, English, public on YouTube)

> **Rendered film ready (2026-11-29):**
> `video/hybrid-ai-demo/renders/hybrid-ai-demo_2026-11-29_21-50-19.mp4` — 2:09,
> 1920×1080, 30fps, VO + captions. Awaiting YouTube upload; paste the public
> link into the `Demo video` field above. The shot list below is the earlier
> live-capture plan, kept for reference if a re-shoot is wanted.

Record with the model **pre-downloaded** and a clean Chrome profile. Two takes.

**Before you hit record:** confirm prod's backend is at least commit `afce3d1`.
Until that deploy, the live app called `memory.getMemoryLedger` on a backend that
did not have it, and the letters carried no epigraph — both are on screen in this
shot list (the epigraph at 0:20–0:35, the ledger if you show the archive). Either
one failing on camera reads as a broken product rather than a stale deployment.
Recipe and the human check: `docs/deploying.md`.

| Time | Shot | Say |
|---|---|---|
| 0:00 | Title card: "Future Selves — the subscription tier is the inference mode" | — |
| 0:08 | The problem: a daily ritual means inference cost that repeats forever. Cut to the app's daily loop | "Most AI apps pay per user, once. This one pays per user, every single day." |
| 0:20 | Onboarding → check-in word → **Receive** | "Free users get the same ritual, device-first — generated on their own machine when Chrome makes Nano available." |
| 0:35 | Transmission arrives; **"On your device"** pill when Nano is available | "Gemini Nano, through Firebase AI Logic's hybrid SDK — on the device when the machine can serve it, with the receipt proving which lane actually wrote." |
| 0:50 | **Tap the pill** → inference panel: provider, App Check, Prompt API, Nano availability, and — on supported hardware — the request row reading `on device` | "The SDK tells you which lane served each request — and I log it. This is that log. On device, 1.2 seconds, zero bytes over the wire." |
| 1:10 | DevTools → **Offline** → receive again → it still works, only when the on-device row was real | "Same request, no network." |
| 1:25 | Paywall → subscribe → receive → **"Firebase"** pill, visibly better prose | "Awakened moves the same call to gemini-3-flash-preview. One boolean, two lanes." |
| 1:50 | Tap pill again: log now shows the cloud row, model id, latency | "The entitlement *is* the inference mode." |
| 2:05 | **"Speak back"** — live voice with the future self (Awakened, web) | "Awakened also unlocks this: an actual conversation with the voice." |
| 2:35 | Architecture card: one `getGenerativeModel` call, two modes, `inferenceSource` persisted | "One SDK, one call site, and the free tier's unit economics are a property of the architecture." |
| 2:50 | Closing card: repo + hosted URL | — |

**Do not** show the avatar path unless the image quota form came back — image
models need billing, and a failed call in the video reads as a broken app.
