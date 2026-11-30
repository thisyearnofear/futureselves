# Firebase #BuildHybridAI 2026 — Submission Plan

**Status:** Active focus. Shipaton (closed Sep 30), QVAC/Tether Developers Cup, and Build Small are all complete; this is the only open opportunity.
**Deadline:** November 30, 2026, 22:00 UTC (2:00 PM PT). Submission period opened Nov 11.
**Judging:** Dec 10–16, 2026. Winners announced ~Dec 21.
**Rules:** https://firebasehybridaihackathon.devpost.com/ · https://firebasehybridaihackathon.devpost.com/rules
**Prizes:** $30,000 pool — **$10,000 Grand Prize** plus **$3,000 for the best app on each platform** (Web, Android, iOS).

## Verified contest facts (checked 2026-11-23)

| Rule | What it means for us |
|---|---|
| Stage One is **pass/fail** ("includes all submission requirements, reasonably addresses a Challenge") | A rules violation or a missing artifact is fatal before any scoring happens |
| Stage Two scores four **equally weighted** 1–5 criteria: Technological Implementation, Design, Potential Impact, Quality of the Idea | Design and Impact are our strongest axes; Tech depends entirely on the hybrid split being *observable* |
| Platforms: Web (Chrome) = **Gemini Nano 4**, Android = Nano 4, iOS = **Apple Foundation Models** — all through the AI Logic hybrid SDK | See platform decision below |
| Existing apps eligible if **significantly updated Nov 11–30**, and must include **a written summary of what was built during that window** | We have **one commit since Nov 1** (`a474410`, Nov 17). Needs the write-up plus more in-window commits |
| Repo must be public with an OSI license visible in the About section (Apache preferred), and must show AI Logic **imported and actually called at runtime** | ✅ MIT detected in About; `firebase/ai` imported and called in `lib/firebase-ai.ts` |
| App Check is required; **debug tokens are accepted** in submissions | ✅ debug-token path already implemented (`lib/firebase.ts`) |
| Demo video: **≤3 minutes**, public on YouTube, English; text description required | Not started |
| A hosted project URL is strongly encouraged | `futureselves.vercel.app` exists but is **not** in firebase mode today |

## Platform decision: Web only

The AI Logic hybrid JS SDK supports on-device inference **only for web apps running on Chrome on Desktop** (Preview). Android and iOS on-device lanes live in the Kotlin/Swift SDKs; the `expo-ai` bridge we wired in `lib/firebase-ai.ts` calls the *same runtimes* but **outside** the AI Logic surface — no `inferenceSource`, no App Check attestation on that call — which is exactly what the rules require us to be inside.

**Decision:** submit **Web**. Multi-platform is a Grand Prize *consideration*, not a requirement ("an outstanding single-platform app can still win"), and a native bridge in the remaining window is how you end up with three broken lanes instead of one excellent one.

**Consequence:** the Android (`expo-ai`) path stays in the code as a documented fast follow but is **out of scope for the submission build** — see [Platform scope](#platform-scope-why-the-submission-is-web-only).

## Why Future Selves fits

Two structural wins that outlive the contest:

- **Inference cost is the business model.** A daily-ritual app has per-user
  inference cost that repeats every day, forever. An on-device baseline
  (Gemini Nano via Chrome Prompt API / ML Kit Prompt API) means the free
  tier costs nearly nothing and "Awakened" revenue goes to margin. The
  hybrid split literally writes the pricing tiers: on-device ritual for
  free users, cloud models for premium — `useIsAwakened()` picks the
  `InferenceMode`.
- **It revives the differentiator on maintained infrastructure.** The QVAC
  local mode was the brand claim ("zero bytes leave your hardware",
  `docs/privacy-posture.md`) but on a dead-end SDK. Firebase AI Logic
  restores the same posture on a supported SDK, inside the provider split
  (`lib/ai.ts` + `isLocalMode()`) designed for exactly this. When
  `response.inferenceSource === "on_device"`, the privacy claim is true
  again — and reportable in the UI.

## Rules constraints (confirmed via Devpost FAQ)

- **All AI inference must go through Firebase AI Logic.** Convex stays as
  persistence/auth (not AI inference); Anthropic/ElevenLabs/Replicate paths
  are replaced or gated off in the submission build.
- **Hybrid judged on effectiveness of the on-device/cloud split.**
- **App Check required.** Debug tokens are accepted for submissions.
- **Existing app allowed** with significant updates during the window +
  disclosure of pre-existing code (this doc + submission text).
- Other Firebase products (Remote Config, Firestore, Auth) encouraged,
  optional. App Check is mandatory.
- Third-party APIs/SDKs allowed, but generative-AI inference must be AI
  Logic.
- One platform is enough; multi-platform preferred.

### Known rules leaks (must be closed before submission)

A read-only audit on 2026-11-23 found two non-AI-Logic generative paths still reachable. Both are **pass/fail risks**, not polish:

| Where | What fires | Status |
|---|---|---|
| `apps/default/app/index.tsx` — `handleOnboardingComplete` → `api.game.generateDailyTransmission` (Anthropic `convex/ai.ts` + ElevenLabs TTS) | **The first transmission a judge ever sees**, with no mode gate | **Fixed** — gated on `isFirebaseMode()`/`isLocalMode()`; the home chamber's client-side receive flow takes over |
| `apps/default/components/selfie-consent-sheet.tsx` → `api.face.generatePersonalizedAvatar` (Replicate) | Avatar personalisation | **Fixed defensively** — native-only UI (`Platform.OS !== "web"`) so unreachable in the Web submission, and now refused under firebase mode |
| `apps/default/app/voicemail.tsx` → `useLocalVoicemail` (QVAC, throws on web) | Hero "voicemail" badge navigates here in every mode | **Fixed** — badge hidden in firebase mode; the route was a dead end on web |
| `lib/firebase-tts.ts` default `gemini-2.5-flash-preview-tts` | Premium voice | **Fixed** — that preview model is no longer in the AI Logic model list; switched to `gemini-3.8-flash-tts` (no billing required) |

## Target platforms

| Platform | Path | Submission status |
|---|---|---|
| **Web (Chrome)** | `firebase` JS SDK 13.x → `PREFER_ON_DEVICE` reaches Chrome's Prompt API (Gemini Nano), cloud fallback automatic. | **The submission.** Select "Web" on Devpost — `$3k` platform prize + Grand Prize eligibility |
| Android | `expo-ai` 0.2.x wraps the same ML Kit Prompt API that `firebase-ai-ondevice` uses, but outside the AI Logic surface. | **Out of scope.** Code stays as a documented fast follow; not in the submission build |
| iOS | `expo-ai` bridges Apple Foundation Models — same runtime, same caveat. | **Out of scope.** Same reason |

## What judges must be able to see

The hybrid split is the entry. If it isn't observable in the artifact, the submission reads as "a Gemini app" no matter how good the code is. Three requirements, all mandatory:

1. **`EXPO_PUBLIC_AI_PROVIDER=firebase` in the deployed build.** `lib/ai.ts` returns `cloud` on web without it, so the Firebase lane never executes. Set it in the Vercel project env plus the five Firebase identifiers, then confirm on a cold visit. **Do not set `EXPO_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN` in production/Vercel**: production web code now ignores it even if present, but keeping it out of hosted env avoids caching confusion and removes the risk of a future regression embedding a credential. Keep that token local-only.
2. **The Chrome Prompt API on the hosted origin.** *Updated 2026-11-29:* modern desktop Chrome (verified on Chrome 156/158) exposes `LanguageModel` as GA — **no Origin-Trial meta token is required anymore**, so the earlier trial-registration step is obsolete. The honest boundary now is hardware: machines with insufficient VRAM/RAM report `unavailable`, and `PREFER_ON_DEVICE` degrades cleanly to the cloud fallback — visible per-request in the lane panel — while the personal confession stays `ONLY_ON_DEVICE` (`held local`, 0 bytes sent) regardless.
3. **The `inferenceSource` pill on every transmission** — already implemented (`transmission-player.tsx`), and it is the honest proof: "On your device" (green) vs "Firebase" (cloud).

Observability gaps (closed):
- ~~`hooks/use-ondevice-readiness.ts` reports web as instantly ready.~~ **Done** — it now probes `LanguageModel.availability()` and surfaces `downloadprogress` through `ColdStartProgress`.
- ~~No per-request debug surface.~~ **Done** — `InferenceLanePanel` shows `inferenceSource`, model, and latency per request (`lib/inference-telemetry.ts` + `components/inference-lane-panel.tsx`), reachable via **Inspect ›** on the Inference Receipt.

## Firebase project (provisioned 2026-11-16)

- GCP/Firebase project: `futureselves-hybrid-ai` (project # 351378596053)
- Web app: `1:351378596053:web:021d4f4b80fb01c1db025c` ("Future Selves Web")
- Android app: `1:351378596053:android:4a4fac826d62fd61db025c`
  (`com.futureselves.app`)
- App Check debug token registered on the web app (dev + submission)
- Enabled APIs: firebase, firebaseinstallations, firebaseappcheck,
  generativelanguage, firebasevertexai, iamcredentials
- Setup notes: `addFirebase` + app registration done via REST as
  `firebase-admin@futureselves-hybrid-ai.iam.gserviceaccount.com` (roles:
  firebase.admin, serviceusage.serviceUsageAdmin). The user-token path
  403s on addFirebase — use SA impersonation for future REST setup.
- **Quota form:** Sprint deadlines Nov 18 / Nov 25 for billing-required
  models (Imagen, TTS billing tiers). File by Nov 18 if needed.
- **Billing:** still Spark / $0 — no billing account is attached to the
  project, and nothing provisioned so far required one.

### App Check — registered under Fraud Defense (2026-11-24)

Registration was the last gate between the deployed site and the hybrid lane,
and the obvious route was a dead end:

1. A classic reCAPTCHA v3 key was minted at `google.com/recaptcha/admin`
   (score-based, domains `futureselves.vercel.app` + `localhost`).
2. The Firebase App Check panel **refuses it**: choosing *reCAPTCHA* renders
   the secret-key field `disabled` with *"reCAPTCHA Classic is deprecated,
   please use Google Cloud Fraud Defense instead"*, and Save stays greyed out.
   Classic keys can no longer be registered for a new web app at all.
3. So the provider is **Fraud Defense (reCAPTCHA Enterprise)**:

```bash
gcloud services enable recaptchaenterprise.googleapis.com \
  --project futureselves-hybrid-ai
# score-based website key, no billing account required
curl -X POST \
  "https://recaptchaenterprise.googleapis.com/v1/projects/futureselves-hybrid-ai/keys" \
  -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  -H "Content-Type: application/json" \
  -d '{"displayName":"Future Selves web","webSettings":{"integrationType":"SCORE",
       "allowAllDomains":false,
       "allowedDomains":["futureselves.vercel.app","localhost"]}}'
```

The returned key id (a `6L…` string) is the site key. It was entered on
### App Check attestation is environment-sensitive (verified 2026-11-30)

A datacenter/headless review browser can produce a perfectly valid-looking
reCAPTCHA Enterprise token and still fail the Firebase exchange with
`403 App attestation failed`; the downstream AI call then surfaces as
`401 Firebase App Check token is invalid`. That is reCAPTCHA's risk score at
work, not necessarily a project misconfiguration. On the same machine, a
normal user-agent headed Chrome run exchanged the Enterprise token for an App
Check token successfully (`HTTP 200`, 1-hour TTL). Treat the red failure card
in automation as a signal to re-check in ordinary desktop Chrome, not as proof
that production App Check is broken. Do not loosen the project's score
threshold just to satisfy a bot-like review environment without an explicit
security decision.

**Both lanes verified live end-to-end on production (2026-11-30, ordinary
desktop Chrome, `futureselves.vercel.app/?demo=day30`, judge-bar lane
switch):** the free lane generated and receipted
`WRITTEN VIA FIREBASE · GEMINI-3.5-FLASH-LITE · CLOUD FALLBACK · 4.2S` — the
correct honest degrade, since that Chrome reports `LanguageModel` present but
`availability() === "unavailable"` — and the Awakened lane generated and
receipted `WRITTEN VIA FIREBASE · GEMINI-3-FLASH-PREVIEW · AWAKENED CLOUD LANE
· 7.8S`, the flagship first in the degrade chain rather than a fallback.
Letters arrived grounded in the seeded day. Separately, every generation await
is now bounded at ninety seconds (`apps/default/lib/inference-timeout.ts`), so
a lane that never settles rejects into the failure card instead of stranding
the reader inside the arrival ceremony, and the card names attestation
failures in plain language when that is what happened.

App Check → Apps → *Future Selves Web* → **Fraud Defense**, which then reads
`Fraud Defense — ✅ Registered`. The key is committed as
`FIREBASE_APPCHECK_SITE_KEY` in `lib/firebase-config.ts`, and the SDK uses
`ReCaptchaEnterpriseProvider` — the provider class must match what was
registered, so `ReCaptchaV3Provider` sends tokens the console will not honour.

Cost: reCAPTCHA Enterprise's first **10,000 assessments/month are free** and
key creation attached no billing account. The Android app is deliberately still
unregistered — it needs Play Integrity (or a debug token) and is out of scope
for a Web-only submission.

**Verified end-to-end on production (2026-11-24), not inferred:** a fresh
anonymous visitor completed onboarding and received a transmission whose
persisted record carries `inferenceSource: "in_cloud"` (the previous scripted
fallback record carries no `inferenceSource` at all — that is the only honest
proof the lane fired, the pill alone is not):

```
{'dateKey': '2026-11-24', 'title': 'the weight of the first word',
 'inferenceSource': 'in_cloud',  'status': 'text_ready'}      # Firebase lane
{'dateKey': '2026-11-24', 'title': 'We are still here',
 'inferenceSource': None,        'status': 'text_ready'}      # scripted fallback
```

The text itself was grounded in the onboarding answers, e.g. *"…you are
standing at the absolute edge of building something people love, but you are
trying to force a sprint out of a soul that desperately needs to learn how to
walk steadily instead of fast."* — the built-in fallback cannot produce that.

## Architecture

`EXPO_PUBLIC_AI_PROVIDER=firebase` activates the mode on every platform
(`lib/ai.ts`). All generation is **client-side through AI Logic**, then
persisted to Convex via auth-checked mutations — the same stub+attach
flow the QVAC path pioneered:

```
handleReceive (futureself-home.tsx)
  → beginTransmissionGenerationLocal (authMutation — stub row, "generating")
  → generateFirebaseTransmission (lib/firebase-ai.ts)
       free web:     PREFER_ON_DEVICE → Nano via Chrome Prompt API /
                     gemini-3.5-flash-lite fallback
       free native:  expo-ai (ML Kit Prompt API / Nano on Android,
                     Apple Foundation Models on iOS) → AI Logic cloud
       premium:      PREFER_IN_CLOUD → gemini-3-flash-preview, degrades
                     gemini-3.8-flash → gemini-3.5-flash-lite
                     (2048-token headroom so Gemini-3 thinking tokens
                     never truncate the JSON reply)
       → inferenceSource ∈ {"on_device","in_cloud"} persisted on the row
  → attachLocalTransmission (authMutation — NOW PUBLIC, see bug fix below)
```

`inferenceSource` is persisted on the `transmissions` row and surfaces in
the player as a pill — "On your device" (green) vs "Firebase" (cloud) —
the live proof of the hybrid split for judges and the privacy claim for
users.

Prompt/parse/fallback logic lives in `lib/transmission-prompt.ts`,
extracted unchanged from `local-llm.ts` so QVAC and Firebase paths emit
identical prompts (both kept in sync with
`convex/game.transmission.ts:buildPrompt`).

**Nov 29 additions (judge-facing pass):**

- **`ONLY_ON_DEVICE` confession privacy boundary** — `reflectConfessionLocally`
  in `lib/firebase-ai.ts` reflects the personal confession on-device when Nano
  is ready, and holds it strictly on-device (`held local`, 0 bytes sent) when
  Nano is unavailable — it never falls to the cloud lane.
- **Honest receipts and failures** — every letter carries an Inference Receipt
  (lane, model, latency, `0 bytes sent` for confessions) in
  `transmission-player.tsx`, and `FirebaseInferenceError` renders a visible
  failure card instead of silently filing a template fallback.
- **Day-30 Judge Mode** — `lib/demo-timeline.ts` seeds a lived-in 30-day
  timeline (archive, constellation, memory ledger, Sunday letter) behind
  `?demo=day30` / the primary "Step into Day 30" CTA, so judges see the
  product without signup. The seven seeded archive letters carry static lane
  provenance (three "written on this device · Gemini Nano", four "written in
  the cloud · gemini-3.8-flash", each with latency), so the hybrid split is
  demonstrable even when Nano, network quality, or App Check attestation make
  a live generation impossible on the judge's machine. `lib/tier-override.ts`
  wires the judge-bar Free ↔ Awakened switch into the real `useIsAwakened`
  gate.
- **`lib/tts-wav.ts`** — WAV passthrough so `gemini-3.8-flash-tts` audio
  (already `RIFF`/wav) is never re-wrapped in a second WAV header.
- **Spark `ensureAvatar` guard** — avatar image generation returns early
  unless `EXPO_PUBLIC_ENABLE_AI_AVATARS === "true"`, so the billing-required
  image model never fires on mount.

**Bug fixed during integration:** `attachLocalTransmission` was an
`internalMutation` — not client-callable (internal functions are rejected
at the client boundary). Converted to `authMutation` with an ownership
check (mirrors `cancelLocalTransmission`). This was a latent bug in the
QVAC path; the client call site moved from `internal.game.*` to
`api.game.*`.

### Env vars (root `.env`, loaded via `metro.config.js` → `loadProjectEnv`)

`EXPO_PUBLIC_FIREBASE_API_KEY / _AUTH_DOMAIN / _PROJECT_ID / _APP_ID /
_MESSAGING_SENDER_ID` — client-safe identifiers, protected by App Check.
`EXPO_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN` (development/native only;
production web ignores it). The production App Check key is **committed**, not
an env var: `FIREBASE_APPCHECK_SITE_KEY` in `lib/firebase-config.ts` (a
reCAPTCHA **Enterprise** key id, provisioned 2026-11-24 — see *App Check*
above). `EXPO_PUBLIC_FIREBASE_APPCHECK_SITE_KEY` is only a fallback if that
committed constant is empty. `EXPO_PUBLIC_FIREBASE_CLOUD_MODEL_FREE / _PREMIUM`
are optional model overrides.

## Inference audit (all-AI-through-AI-Logic)

| Surface | Was | Firebase-mode path | Status |
|---|---|---|---|
| Daily transmission | Anthropic via Convex / QVAC | AI Logic hybrid (client) | **Done** |
| Weekly synthesis | Anthropic (`synthesis.ts`) | `generateFirebaseSynthesis` (client) → `saveSynthesis` | **Done** |
| Transmission TTS | ElevenLabs (`game.transmission.ts`) / QVAC chatterbox | `lib/firebase-tts.ts`: OS speech synth (free, `speechSynthesis`/expo-speech) → Gemini TTS via AI Logic `speechConfig` + `ResponseModality.AUDIO` (premium). Native premium path caches WAV via `use-transmission-audio` + `audio-cache` — pre-generation, retries, offline replay | **Done** |
| Check-in STT | QVAC parakeet | `hooks/use-speech-recognition.ts` dispatcher: `osBackend` → browser SpeechRecognition (web) / expo-speech-recognition (native SpeechRecognizer) | **Done** |
| Live voice | — | `lib/firebase-live.ts`: Gemini Live API (`gemini-3.1-flash-live-preview`) via `startAudioConversation` — bidirectional voice with the future self, cast voices + live transcriptions | **Done** (web, Awakened) |
| Related-signals | QVAC embeddings | `findRelatedByKeywords` fallback (already non-AI) | Done — no AI needed |
| Avatars | Replicate (`face.ts`) | `lib/firebase-image.ts`: Nano Banana (`gemini-3.1-flash-image`) via `ResponseModality.IMAGE`; prompt via `face.getAvatarPrompt`, bytes → `generateAvatarUploadUrl` → `saveClientAvatar` | **Done** |
| Last Voicemail | Anthropic + Melius + ElevenLabs | **Gated off** in firebase mode (`noServerAI` guard on `generateWelcomeVoicemail`) | Done — gated |
| Football path | QVAC LLM/TTS | Hidden by default (`EXPO_PUBLIC_SHOW_FOOTBALL`) | Done — stays hidden |

**Gating decision:** the welcome voicemail still calls third-party AI
(Anthropic + ElevenLabs) server-side, so it stays disabled in firebase
mode. Avatar generation was migrated instead — Nano Banana through AI
Logic replaced Replicate end-to-end (`face.getAvatarPrompt` keeps the
prompt builder server-side; `face.saveClientAvatar` records the result).
`localMode || firebaseMode` → `noServerAI` still guards the voicemail.

## Android (`expo-ai`) notes

- `expo-ai@0.2.0` installed; `generateOnDeviceText()` in
  `lib/firebase-ai.ts` does dynamic `import("expo-ai")` →
  `getAvailabilityAsync()` → `generateAsync(prompt, {instructions})`.
  Free tier tries it first, premium falls back to it on cloud failure.
- `expo-build-properties` pins `minSdkVersion: 26` (AICore floor).
- `expo-speech` (OS TTS free path) + `expo-speech-recognition`
  (SpeechRecognizer STT) installed; config plugins auto-added.
- Requires a **development build** (native code — not Expo Go) and a
  device with AICore/Gemini Nano ready (Pixel 8+, Galaxy S24+ class).
  Build: `eas build --profile firebase-dev --platform android`, then
  `npx expo start --dev-client`.
- The `firebase-dev` EAS profile inlines the client-safe identifiers.
  The API key and App Check debug token are NOT committed — set them for
  the build via `eas env:create` (`EXPO_PUBLIC_FIREBASE_API_KEY`,
  `EXPO_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN`, `--visibility plaintext`)
  or keep them in the local `.env` (already present for Metro dev).
- On-device inference must run foregrounded (ML Kit requirement).

## Checklist (revised 2026-11-29)

Closed:

- [x] `expo export --platform web` bundles `firebase/ai` cleanly (verified: 4 bundles, model ids + project id present in the output)
- [x] Synthesis → AI Logic client call
- [x] TTS: OS speech-synth free path + Gemini TTS premium path
- [x] STT: OS-level recognition (web `SpeechRecognition` / Android `SpeechRecognizer`)
- [x] Gemini Live API voice session (Awakened, web) — `lib/firebase-live.ts`
- [x] Avatar via AI Logic image models — `lib/firebase-image.ts` + `face.saveClientAvatar`
- [x] First-transmission path no longer reaches Anthropic/ElevenLabs in firebase mode (`app/index.tsx`)
- [x] Premium TTS model updated to a live model id (`gemini-3.8-flash-tts`)

Open — blocking:

- [x] **Serve the deployed build in firebase mode** — done 2026-11-24, but *in code*: the five identifiers moved to `apps/default/lib/firebase-config.ts` and `getAIProvider()` now treats a web build carrying that config as the hybrid build, so no dashboard value can silently flip it back. Verified in the deployed bundle (`futureselves-hybrid-ai` present) after it had been absent for the site's entire life
- [x] **Make the AI backend reachable from the deployed origin** — resolved 2026-11-29: the Gemini Developer API + AI Monitoring are provisioned on `futureselves-hybrid-ai` (App Check enforced), verified live HTTP 200 on `gemini-3.5-flash-lite` (Free cloud fallback & word acknowledgement), `gemini-3-flash-preview` (Awakened primary), and `gemini-3.8-flash-tts` (Awakened voice, WAV passthrough). The earlier `403 PERMISSION_DENIED` from `generativelanguage.googleapis.com` is closed
- [x] **Chrome Prompt API availability** — *updated 2026-11-29:* modern desktop Chrome (verified on Chrome 156/158) exposes `LanguageModel` as GA **without an Origin-Trial meta token**; hardware with insufficient VRAM/RAM returns `unavailable` and degrades honestly to the cloud fallback while the personal confession stays `ONLY_ON_DEVICE` (`held local`, 0 bytes sent). The earlier origin-trial registration step is obsolete
- [x] **Web on-device readiness**: `LanguageModel.availability()` probed, download progress surfaced through `ColdStartProgress`
- [x] **Demo video ≤3 min**, YouTube, English — **uploaded & pasted into the Devpost draft 2026-11-29**: https://youtu.be/HkE3m4BL8AA (2:09, 1920×1080; copyright/Community-Guidelines checks passed). Currently **unlisted** — Devpost's form accepts "public or unlisted with no password"; the plan is to replace it with a better cut or flip it to **public** before the Nov 30 22:00 UTC deadline
- [x] **Devpost text** — **submitted** (still editable until the deadline): description leads with the 30-second Judge Quickstart, models corrected to the live degrade chain, testing instructions lead with `?demo=day30`, existing-app disclosure includes the Nov 29 truthfulness pass; mirror in `docs/devpost-submission.md`
- [x] **README section** pointing a judge at the AI Logic runtime call (`lib/firebase-ai.ts` → `getGenerativeModel(..., { mode })`) and the `inferenceSource` pill
- [x] **Repo health** — 0 `tsc` errors; 12 test files / 104 tests passing

Open — non-blocking:

- [x] **Per-request inference panel** — `lib/inference-telemetry.ts` + `components/inference-lane-panel.tsx`, opened by tapping the transmission pill. Shows the lane that actually served each request (asked vs. served), model, latency, and the environment facts that silently decide whether on-device can fire at all: provider mode, App Check credential/attestation failure, Prompt API presence, and Nano availability. In-memory only — no persistence, no content recorded
- [x] **Production App Check** — registered under Fraud Defense with a reCAPTCHA Enterprise key; a live transmission was verified `inferenceSource: "in_cloud"` on 2026-11-24, and on 2026-11-30 the Enterprise token exchange returned HTTP 200 from a normal-user-agent headed Chrome run. Attestation remains browser-risk-scored: datacenter/headless automation can fail even when project registration is correct. Classic reCAPTCHA v3 is no longer registrable for new web apps. See *App Check* section above
- [x] **Production App Check hardening + deep-link entrances** — 2026-11-30 (`a8a66b9`): production web ignores any debug-token env var, the panel surfaces rejected reCAPTCHA attestation, and signed-out/demo deep links to `/archive`, `/memory`, `/constellation` render instead of blanking on protected Convex reads. Verified on the deployed site
- [ ] Android App Check (Play Integrity) — out of scope for a Web-only submission; the Android app still reads "Not registered"
- [ ] Google quota form for billing-required image models (`gemini-3.1-flash-image`, `gemini-nano-banana-2.1`) — sprint deadlines were Nov 18 / **Nov 25**. If not granted, keep avatar generation out of the demo path
- [ ] Server prompt templates (protects prompt IP, centralises model-name churn)
- [ ] Remote Config driving the tier→model map (rules encourage other Firebase products; demoable in 30 seconds)

Closed by decision, not by work:

- [x] ~~`expo-ai` Android EAS build + AICore device test~~ — out of scope, Web-only submission
- [x] ~~Native `firebase-ai-ondevice` bridge~~ — out of scope, documented fast follow

## Plan: Nov 23 → Nov 30

**Target: submit Nov 27, not Nov 30.** Everything after the 27th becomes
buffer, and a submission filed early can still be edited up to the deadline —
an unfiled one scores nothing. If Prompt API availability or the Vercel env
slips, submit anyway with cloud-only and say so in the write-up: a working
entry in the right mode beats a perfect entry that misses the window. (The
origin-trial concern named in the original plan later became obsolete when the
Prompt API shipped GA on current Chrome.)

| Day | Work | Why this order |
|---|---|---|
| **Nov 23** | Vercel env → firebase mode; Prompt API registration research; quota form; TTS model fix | Nothing else matters if the judge sees a cloud pill |
| **Nov 24** | ~~Close the rules leaks~~ **done Nov 23** — pulled forward | Pass/fail gate at Stage One |
| **Nov 25** | ~~Web readiness + inference panel~~ **done Nov 23** — pulled forward. Use the slot for the smoke test instead | Turns the worst failure mode (silent hang) into a demo asset |
| **Nov 26** | Devpost text is drafted in `docs/devpost-submission.md` — fill four placeholders, paste, save as draft. Then prove the deployed build on a second machine | Filing early is the whole point; a saved draft is one click from done |
| **Nov 26** | Smoke-test all three modalities on Chrome: Nano transmission, Gemini TTS, Live "speak back". Keep what is green, cut what is not | Live voice is the closer — find out on the 26th, not the 29th |
| **Nov 27** | Record the demo (clean Chrome profile, model pre-downloaded, ≥2 takes); YouTube upload; **SUBMIT** | Videos are where hackathons slip |
| **Nov 28** | Devpost text + in-window build summary + README "how this uses AI Logic" | Explicitly required for existing apps |
| **Nov 29** | Deploy, cold-check in incognito on a second machine | Buffer |
| **Nov 30** | Submit by 18:00 UTC | Devpost goes down at deadlines |

## Demo script (≤3 min)

Full shot-by-shot with narration lines lives in `docs/devpost-submission.md`.
The beats, in order:

1. **0:00–0:20** — the problem: a daily ritual means per-user inference cost that repeats forever; users are confessing things they'd never type into a chatbot.
2. **0:20–1:10** — free tier: onboarding → check-in word → transmission arrives with the green **"On your device"** pill on hardware where Nano is available. Say the number: marginal cost ≈ 0, nothing leaves the machine. If the recording machine reports Nano `unavailable`, do not fake this beat — show the honest cloud receipt and keep the VO's "when it can be" hedge.
3. **1:10–1:25** — **tap the pill**: the inference panel. Provider `firebase`, App Check present, Prompt API present, Nano availability, and — on hardware where Nano is actually available — one request row reading **on device** with its latency. This is the proof shot when the machine supports it: it converts a claim into a measurement, and it also proves the fallback *didn't* fire. On insufficient hardware, do not fake the row; the panel should honestly show `unavailable` plus the cloud-served request.
4. **1:25–1:50** — DevTools → Offline → receive again → it still works, but only on a machine where the on-device row was real. The beat no other entry will have; skip it rather than implying cloud fallback is offline inference.
5. **1:50–2:15** — paywall → **"Firebase"** pill, visibly better prose; tap the pill again to show the same log now reading `cloud` with the model id. "The entitlement IS the inference mode."
6. **2:15–2:45** — Awakened-only "Speak back": live voice conversation with the future self (Gemini Live API).
7. **2:45–3:00** — one SDK, one call site, two lanes, and the billing tier decides which.

## Platform scope (why the submission is Web-only)

The JS AI Logic SDK reaches on-device inference only through Chrome's Prompt API on desktop. `firebase-ai-ondevice` (Android) and the Apple Foundation Models adapter (iOS) are native-only. Our `expo-ai` calls hit the **same runtimes** but outside the AI Logic surface — no `inferenceSource`, no App Check attestation — so they do not satisfy the rule that the app's AI run through Firebase AI Logic.

That lane stays in the tree as a documented fast follow (a thin Expo module bridging `firebase-ai-ondevice` would bring it inside the SDK surface), but **it is not part of the submitted build and should not be claimed as multi-platform hybrid**. Being precise about this is worth more to a judge than an overclaim.

## Demo narrative

"Future Selves is a daily ritual: every morning your future self leaves
you a voicemail. Free users' transmissions generate on-device — Nano via
the Prompt API — so a free ritual costs us ~nothing and nothing they
write leaves their machine. Awakened subscribers get the frontier model —
and can *speak back*: a live voice conversation with their future self
over the Gemini Live API. The entitlement IS the inference mode."
Show `inferenceSource` switching on toggle/paywall, then the
"Speak back" live session for the closer.
