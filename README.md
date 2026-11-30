# Future Selves

> **🏆 Firebase #BuildHybridAI 2026** — on-device *and* cloud inference through Firebase AI Logic
>
> **Live:** https://futureselves.vercel.app
>
> **30-second Judge Quickstart:** Click the primary **"Step into Day 30"** CTA — no signup. The seeded archive already stamps all seven letters with lane receipts (three on-device Gemini Nano, four cloud `gemini-3.8-flash`), so the hybrid split is visible on any machine. Toggle **Free · Device first ↔ Awakened · Cloud first** in the judge bar (the tier switch chooses the preferred inference mode), tap **"Write live letter"** to generate a real letter through AI Logic, then read the **Inference Receipt** beneath the P.S. and open the **Inference log** to inspect asked-lane vs served-lane per request.
> The Free lane is **device first**: when Chrome makes Gemini Nano available, transmissions generate **on the device**; otherwise the app degrades honestly to the cloud lane and the receipt says so. Awakened subscribers get the **cloud-hosted** frontier model first. The subscription tier decides the preferred inference lane — see [`docs/firebase-hybrid-ai.md`](docs/firebase-hybrid-ai.md).
>
> *Previously submitted to the QVAC "Unleash Edge AI" hackathon (fully on-device via [QVAC](https://qvac.tether.io)) — that build is preserved but dormant, see [Submission build](#submission-build-historical-qvac).*

A voice-driven narrative ritual where your future selves send daily transmissions, and your smallest choices reshape who gets to speak tomorrow.

## How this uses Firebase AI Logic

All generative AI goes through the AI Logic SDK — one call site, two lanes:

```ts
// apps/default/lib/firebase-ai.ts — the hybrid split in one call
getGenerativeModel(getFirebaseAI(), {
  mode: premium
    ? InferenceMode.PREFER_IN_CLOUD    // Awakened → cloud-hosted Gemini
    : InferenceMode.PREFER_ON_DEVICE,  // free     → Gemini Nano, cloud fallback
  inCloudParams: { model: /* gemini-3.5-flash-lite | gemini-3.8-flash */ },
  onDeviceParams: { /* system prompt + JSON responseConstraint */ },
});
```

| Surface | File | Lane |
|---|---|---|
| Daily transmission + weekly synthesis | `apps/default/lib/firebase-ai.ts` | hybrid (`PREFER_ON_DEVICE` / `PREFER_IN_CLOUD`) |
| Transmission voice | `apps/default/lib/firebase-tts.ts` | OS speech (free) / Gemini TTS (Awakened) |
| "Speak back" live voice | `apps/default/lib/firebase-live.ts` | Gemini Live API (Awakened, web) |
| Avatar images | `apps/default/lib/firebase-image.ts` | Nano Banana via AI Logic |
| App Check + app init | `apps/default/lib/firebase.ts` | required by AI Logic |

Every response reports `response.inferenceSource` (`"on_device"` / `"in_cloud"`), which is persisted on the transmission row and shown to the user as a pill — so the hybrid split is visible per request, not just claimed in a README.

**Tapping the pill opens the inference log** (`lib/inference-telemetry.ts` + `components/inference-lane-panel.tsx`): every request this session, the lane that actually served it versus the lane requested, the model, the latency, and the environment facts that silently decide whether on-device can fire — provider mode, App Check credential/attestation failure, Chrome Prompt API presence, and Nano availability. It is in-memory only: nothing is persisted and no prompt or response content is recorded.

`npm run verify:submission` runs the pre-flight for the hackathon entry (licence, README runtime evidence, hybrid call site, no retired model ids, no ungated third-party AI path, Devpost placeholders).

**Run it in firebase mode:** set `EXPO_PUBLIC_AI_PROVIDER=firebase` plus the five `EXPO_PUBLIC_FIREBASE_*` identifiers (see `.env.example`), then `npx expo start --web`. The production web App Check key is committed; a debug token is optional for development/native and is ignored in production web bundles. On current desktop Chrome (148+) the Prompt API is exposed on the open web — no flag or Origin-Trial token — but Nano availability still depends on hardware, free disk, network, enterprise policy, and Chrome's on-device-AI setting.

## Start here

If you just landed in the repo, use this path:

1. Read this file for the project overview
2. Read `apps/default/README.md` for the client app
3. Run the backend with `packages/backend`
4. Run the client with `apps/default`

## Core loop

1. Introduce your current life chapter through short onboarding prompts
2. Submit one word and an optional note for today
3. Receive a personalized transmission from a future self
4. Make a tiny choice that nudges the timeline
5. Unlock new voices as your streak, context, and divergence evolve
6. **The Last Voicemail**: Capture an emotionally charged situation and receive a critique-driven cinematic voicemail from a future you.

## Virality (Nikita Bier playbook)
Streaks + unlocked voices + divergence milestones are Wrapped-style shareables waiting to happen; the daily transmission is a built-in notification loop. Run the ladder scorecard (core loop → shares → invites → pays) and a 48-hour test on one share card before adding more surfaces.

## Repository structure

```text
futureselves/
├── .env.example          # Root environment template
├── .githooks/            # Repo-local Git hooks, including secret protection
├── apps/
│   └── default/          # Expo app (iOS, Android, Web)
├── assets/               # Shared visual/media assets used by the app
├── demo/
│   ├── DEMO.md           # Demo script + capture notes
│   └── videos/           # Demo recordings and exported clips
├── packages/
│   └── backend/          # Convex backend and game logic
├── scripts/              # One-off helper/patch utilities
├── AGENTS.md             # Project-specific AI/tooling notes
├── package.json          # Bun workspace + Turbo entrypoint
└── turbo.json            # Task graph
```

## Workspaces

### `apps/default`
The playable client.

- Expo + React Native
- mobile-first, also runs on web through Expo
- UI, onboarding, transmission player, progression screens

See `apps/default/README.md`.

### `packages/backend`
The shared backend.

- Convex schema
- auth setup
- game loop and progression logic
- AI generation and ElevenLabs integration

See `packages/backend/README.md`.

## Getting started

### 1. Install dependencies

```bash
bun install
```

### 2. Create your environment file

Copy the template at the repo root:

```bash
cp .env.example .env
```

Then fill in the Convex and optional provider values.

### 3. Enable the repo-local Git hook

This repo includes a pre-commit hook that helps block accidental secret commits.

```bash
git config core.hooksPath .githooks
```

### 4. Run the backend

```bash
cd packages/backend
bun run dev
```

### 5. Run the app

```bash
cd apps/default
bun run start
```

Or from the root:

```bash
bun run dev
```

## Environment notes

At minimum, local development expects Convex environment values in the root `.env`.

Optional keys unlock the full audio + AI flow:
- `ANTHROPIC_API_KEY`
- `ELEVENLABS_API_KEY`

Without those, the app can still run in a text-first mode for development and testing.

## Demo materials

Everything demo-specific now lives under `demo/`.

- `demo/DEMO.md` — recording plan for the personal-ritual pitch, sample personas, capture tips
- `demo/CUP_DEMO.md` — **Football-Path-only 3-minute shot-by-shot for the Tether Developers Cup submission** (network-kill, on-device STT/LLM/TTS, accelerometer juggling, FUT card share). This is the canonical script for the Cup deadline.
- `demo/videos/` — exported demo artifacts

## Utility scripts

One-off patch utilities live under `scripts/` instead of the repo root so the top level stays readable.

See `scripts/README.md`.

## Architecture

```mermaid
graph TB
    subgraph "Cloud Path (web demo surface)"
        WC[Web Client] --> CA[Convex Action]
        CA --> AG[AI Provider Chain<br/>Anthropic / Featherless / Venice]
        CA --> ET[ElevenLabs TTS]
        CA --> CS[Convex Storage]
    end

    subgraph "On-Device Path (QVAC submission build)"
        NC[Native Client] --> CV[Convex<br/>auth + sync layer]
        NC --> QV[QVAC SDK<br/>on-device inference]
        QV --> LL[LLM completion<br/>LLAMA 3.2 1B Q4]
        QV --> TTS[Text-to-Speech<br/>Chatterbox]
        QV --> STT[Speech-to-Text<br/>Whisper Base EN]
        NC --> AC[Audio Cache<br/>expo-secure-store + disk]
    end

    style QV fill:#6B4C9A,color:#fff,stroke:#8B6FBF
    style LL fill:#4A7C59,color:#fff
    style TTS fill:#4A7C59,color:#fff
    style STT fill:#4A7C59,color:#fff
    style AC fill:#C8923B,color:#fff
    style NC fill:#1E2240,color:#F7D38B
    style CV fill:#1E2240,color:#F7D38B
```
<br/>
✋ **The submission path is the right side.** A judge can put the device in airplane mode and the full ritual loop (check-in → LLM → TTS → playback) runs end to end.

## Tech stack

| Layer | Cloud (vercel.app) | On-Device (submission build) |
|---|---|---|
| **Frontend** | Expo + React Native (web) | Expo + React Native (iOS) |
| **Backend** | Convex | Convex (auth only) |
| **LLM** | Anthropic Claude / Fallback | QVAC `completion` → LLAMA 3.2 1B |
| **TTS** | ElevenLabs | QVAC `textToSpeech` → Chatterbox |
| **STT** | — | QVAC `transcribe` → Whisper Base EN |
| **Agentic** | Melius MCP | Reserved for future on-device |
| **Monorepo** | Bun workspaces + Turbo | Same |
| **Privacy** | Data shipped to 3rd parties | **Zero bytes uploaded** |

> **Privacy thesis:** The product is "your future self knows your deepest choices, and only you have access." On-device inference makes this literally true. The public web demo (`futureselves.vercel.app`) is an honest preview — it uses a hard-coded sample persona and never asks for real personal data. See `docs/privacy-posture.md`.
> Complete QVAC integration plan: `docs/edge-ai-qvac.md`.
> Full audit of every remote API the project can touch (and which ones are unreachable in the submission build): `docs/remote-apis.md`.
> Structured QVAC SDK audit log (model loads/unloads, LLM/TTS/STT/embedding metrics including TTFT and tokens/sec): `docs/audit-log.md` and `docs/sample-audit-log.jsonl`.
> **Real device-captured demo-run evidence (Android Pixel 6 AVD, API 34 arm64):** `docs/demo-run-evidence.jsonl` + `docs/demo-run-evidence.md`. The artifact captured a QVAC SDK API drift bug (`modelType` now required alongside `modelSrc`); the fix is committed as `485e44d`.

## Submission build (historical — QVAC)

> The #BuildHybridAI submission is a **Web** build (see above). Everything in this section describes the earlier QVAC Android submission, kept for provenance.

### Pre-built Android APK (the QVAC submission artifact)

**Download:** https://expo.dev/artifacts/eas/OUI85axlwSS8GQBL8zFend5zJtrfDNwuFkY9tRssrLA.apk

- Built: 2026-06-21 23:18 UTC
- Source commit: `1cadaf9`
- EAS build record: https://expo.dev/accounts/papajams.eth/projects/future-selves/builds/830cec5b-3565-43cf-ae4d-d8c8c6f791f6
- Profile: `preview` in `apps/default/eas.json` (mirrors the original `submission` profile after three `submission`-profile builds failed during the deadline crunch — same env, same code, same artifact)
- Bundled `EXPO_PUBLIC_*` vars (Metro inlines these at build time, verifiable in the EAS build log):
  - `EXPO_PUBLIC_AI_PROVIDER=local` → activates the QVAC on-device path
  - `EXPO_PUBLIC_QVAC_DEFAULT_LLM=LLAMA_3_2_1B_INST_Q4_0`
  - `EXPO_PUBLIC_QVAC_DEFAULT_TTS=chatterbox`
  - `EXPO_PUBLIC_QVAC_DEFAULT_STT=WHISPER_EN_BASE_Q8_0`
  - `EXPO_PUBLIC_AUDIT_LOG=1` → writes the structured JSONL audit artifact on every launch (see `docs/audit-log.md`)
  - `EXPO_PUBLIC_CONVEX_URL=https://kindly-corgi-249.eu-west-1.convex.cloud` → real deployed backend

### Building from source

```bash
# Android APK via EAS (preview profile carries the full submission env)
cd apps/default
npx eas-cli build --profile preview --platform android --non-interactive --no-wait

# Or locally on a connected Android device
EXPO_PUBLIC_AI_PROVIDER=local npx expo run:android --variant release

# iOS via EAS (submission profile is iOS-ready but builds keep erroring in
# install-deps — investigation pending; iOS path is not the primary demo
# device per docs/edge-ai-qvac.md §3.5)
npx eas-cli build --profile submission --platform ios
```

## Cost comparison

| | Cloud path per transmission | On-device path per transmission |
|---|---|---|
| **LLM inference** | ~$0.0015 (Claude Sonnet) | **$0** |
| **TTS** | ~$0.0003 (ElevenLabs, 30 words) | **$0** |
| **STT** | Not available (no cloud STT used) | **$0** |
| **Network** | ~2–5 MB round-trip | **0 bytes** |
| **Latency** | 3–8 s (API + audio download) | **Instant** (cache hit) / 15–25 s (cold) |
| **Privacy** | Data shipped to Anthropic + ElevenLabs | **Never leaves device** |

After the first cold-start download (~100 MB total for all 3 models), every subsequent transmission costs **zero marginal compute and zero bandwidth**. The privacy gain is the feature.

### What the judges see

1. App launches → model pre-warming starts (LLM + TTS + STT in parallel, shown via progress bar)
2. User completes onboarding → first transmission generated locally
3. **Network-kill proof**: OS-level airplane mode engaged, `fetch()` returns `TypeError` in console, transmission still arrives
4. **Privacy chip**: top-right corner — `bytes uploaded: 0 · inference: on-device · last model: chatterbox · cache hit: yes`
5. **Spoken check-in**: tap the mic → record → Whisper transcribes locally → first word fills the input
6. **The Last Voicemail**: critique-driven cinematic voicemail, fully offline (Melius MCP reserved for future)

## The Last Voicemail

A milestone-gated feature where your future self sends a cinematic voicemail synthesized from your emotional journey.

### How it works

Voicemails are **earned through progression**, not freely available:

| Milestone | Trigger | What you get |
|---|---|---|
| Day 7 streak | 7 consecutive check-ins | 1 free voicemail (text + audio) |
| Day 30 streak | 30 consecutive check-ins | 1 premium voicemail (full cinematic) |
| Day 90 streak | 90 consecutive check-ins | 3 premium voicemails |
| Arc completion | Narrative thread resolved | 1 premium voicemail |
| Weekly reflection | After weekly summary | 1 free voicemail |

### Free vs. Premium

- **Free tier**: Voicemails generated from your ritual data (check-ins, choices, emotional arc) using the built-in AI pipeline. Text + audio only.
- **Premium tier**: Full cinematic experience — multi-agent orchestration via Melius MCP, atmospheric imagery, video loops, and the critique-driven refinement loop. Premium users can also provide custom situations.

### Technical architecture

- **Free path**: `voicemailNative.ts` → `ai.ts` (direct AI calls) → ElevenLabs
- **Premium path**: `voicemail.ts` → `melius.ts` (Melius MCP) → ElevenLabs + image + video

## Notes

- If diagnostics look noisy on a fresh clone, run `bun install` first.
- Some hidden directories in the root are tool-specific local metadata; the important project-owned entry points are the directories listed above.
- The current focus is hardening the core ritual for real users before expanding feature surface area.
