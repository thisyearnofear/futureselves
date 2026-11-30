# HeyGen Video Contest — Future Selves production brief

Date: 2026-11-26  
Status: **candidate film plan — do not publish or submit without the owner's final selection**

## 1. Purpose

Make a standalone candidate entry for the [HeyGen Video Contest](https://www.heygen.com/blog/video-contest), designed to be good enough to choose after comparing it with the parallel EnigmaGift and Mise en Mosh candidates.

This document is self-contained so an independent production agent can work from this repository alone. It is a production brief, not authorization to post or enter the contest. Paths in backticks are repo-relative unless otherwise stated.

**Owner decision gate:** produce the finished master, provenance table, captions, export, and submission-ready metadata — then stop. The owner decides which of the parallel candidates is actually posted to X and entered in Typeform.

## 2. Relationship to the active Firebase deadline

The active product focus remains **Firebase #BuildHybridAI**, deadline **2026-11-30 22:00 UTC**. Do not derail that submission for this film.

Rules of engagement:

1. Do not change product behavior, onboarding, paywall, deployment, or the Firebase submission build just to serve this video.
2. Reuse the existing recorded voiceover and existing product-capture assets where they remain truthful.
3. If UI capture is stale, either re-record the already-current UI or omit UI. Do not invent a special video-only product surface.
4. This candidate should mostly be cinematic generated footage plus restrained product truth. It is not a second hackathon demo video.

## 3. Contest facts that control production

Authoritative sources:

- Contest hub: https://www.heygen.com/blog/video-contest
- Official rules: https://dynamic.heygen.ai/www/contest/heygen-video-contest/heygen-video-contest-official-rules.pdf?v=2
- Entry form: https://form.typeform.com/to/b5xP4O70
- Deadline: **Tuesday 2026-12-01, 11:59:59 PM Pacific Time**

The official rules control if the blog is looser.

### Non-negotiables

1. **At least 70% of final-video runtime** must be qualifying HeyGen Video 1.0 footage generated through the official **HeyGen MCP** integration, using the entrant's own HeyGen account, during the contest entry period.
2. **No other AI-generated video footage may appear at all.** This includes output from Runway, Pika, Luma, Kling, MiniMax, Hailuo outside the authorized route, or materially regenerated/upscaled output from another video model. Editing, cropping, grading, speed ramps, masks, and ordinary scaling of qualifying HeyGen clips are fine; do not run footage through another AI video enhancer or generator.
3. Up to 30% may be non-qualifying supplementary footage: product screen recordings, title cards, motion graphics, properly licensed still images, original live action, and certain supplementary HeyGen avatar segments.
4. The runtime calculation is based on **screen area over time**. For conservative compliance, count full-screen product capture at 100% cost and count any large picture-in-picture segment as if it were full-screen unless there is ample headroom.
5. The work must be original and unpublished before the contest entry post. **Do not publish the film, public WIP clips, or public teasers before the owner chooses an entry.** The Most Viral clock starts on the contest X post and cannot be restarted.
6. Disclose AI-generated/synthetic content clearly at first exposure in the post or video. The voiceover is synthesized; include it in the disclosure rather than hiding it.
7. Entrant must control rights to all footage, music, sound, images, names, trademarks, scripts, and contributions. No commercial music. No celebrity/public-figure likenesses. No private person's likeness or voice clone without documented consent.
8. No paid promotion or artificial engagement.
9. Keep original generated clips, video IDs, timelines/project files, prompts/versions, and provenance records until at least 90 days after winners are announced.
10. The X post and Typeform are both required only when the owner decides to submit. If submitting, the X copy must begin with `#HeyGenVideoContest` on the first line and tag `@HeyGenMCP`.

### Practical generation constraint

Qualifying free-plan generations are short clips, historically **15 seconds max at 768p**, and ordinary free allowances are small. The contest materials say contest entrants can receive sufficient free access, but do not assume it is already active.

First production task: generate one harmless test clip through HeyGen MCP and record the returned video ID. If access or monthly allowance blocks production, email `support@heygen.com` with the contest in the subject immediately.

Design for modular 5–12 second shots rather than one long generation.

## 4. Differentiation contract

Three candidates are being developed in parallel. They must not converge into interchangeable AI montages.

- **EnigmaGift owns warm tactile mystery:** photographs, a real place, paper, objects, a miniature room, memory clues, seasonal gift emotion.
- **Future Selves owns intimate nocturnal interiority:** one person, one heavy word, voices from possible futures, indigo/gold paper-night cosmology.
- **Mise en Mosh owns loud kinetic comedy:** ticket-storm chaos, kitchen tyranny, the hidden inspector, playable-game energy, `YES, CHEF.`

Do not use another project's signature device. Do not share hero shots, generated clips, music beds, or end-card concepts across the candidates. Future Selves can use letters because they are intrinsic to the product, but it should not become a physical treasure-hunt film. The letter here is a **voice across time**, not a clue object in a place.

## 5. Creative strategy

### Working title

**2:47 a.m. — The Line Answers**

### Target category

Primary: **Best Story or Skit**

Do not enter as a Product Ad by default. This film is an emotional ritual story with product explanation embedded, not a feature tour. The Product Ad category would invite stricter scrutiny of privacy and AI-feature claims.

### Core asset advantage

This project already has a strong recorded voiceover:

- Script: `video/futureselves-demo/VO-SCRIPT.md`
- Audio: `video/futureselves-demo/assets/vo.wav`
- Word timings: `video/futureselves-demo/assets/transcript.json` and `video/futureselves-demo/transcript.json`
- Existing HyperFrames composition: `video/futureselves-demo/index.html`

The recorded script is 89.8 seconds and already product-literate. **Do not rewrite it unless the owner asks.** If any word changes, captions must be regenerated from a fresh transcript.

### Existing script spine

> A short letter from your future, about today — so tomorrow isn't decided by fog.

The film should visualize the exact ritual in the script:

1. one heavy word at night
2. a letter waiting by morning
3. voices with different relationships to the future
4. one consequential choice
5. continuity over days
6. a constellation of selves
7. private-by-design reassurance

### Voice and visual register

Nocturnal, intimate, hand-made, emotionally precise. Indigo night, warm gold ink, paper grain, quiet windows, threshold/door imagery, star-map cosmology. Avoid bright SaaS UI montage, corporate stock emotions, and over-literal chatbot imagery.

Use people sparingly and mostly from behind, in silhouette, or as hands/figures at a distance. The voices can be embodied as distinct spaces or figures, but avoid close-up photorealistic faces if generation quality is uncertain.

## 6. Product-truth boundaries

Future Selves is an emotional ritual product, not therapy, medical care, fortune-telling, or a guarantee of transformation.

Rules for honesty:

1. Do not claim clinical outcomes, mental-health treatment, or guaranteed behavior change.
2. Do not claim the app literally knows the future. The premise is epistolary reflection and consequence.
3. The privacy line must remain precise: **“Written on your device when it can be, through Firebase when it should be.”** Do not simplify this to “everything stays on device.”
4. Do not show Gemini Live, premium voicemail, avatars, or hybrid inference as shipped unless the exact visible flow is genuinely live in the build being captured.
5. Personas must be archetypal fictional voices, not real living/dead people, celebrities, or public figures.
6. The existing VO is synthetic. Do not clone the owner's voice or anyone else's voice for this contest cut.

## 7. Runtime and footage budget

Target final runtime: **90–95 seconds**, because the existing VO is 89.8 seconds plus opening/closing air.

Target aspect/master: **16:9, 1080p master**, built from 768p qualifying clips with intentional night texture, grain, soft contrast, paper grain, and conventional scaling. Vertical cutdowns are optional and out of scope unless the master is finished early.

Budget target:

- **76–82%** qualifying HeyGen Video 1.0 footage
- **8–12%** original motion graphics/titles/captions/end card
- **8–12%** truthful product capture or UI stills
- leave headroom below the 30% cap

Important: generated cinematic shots should carry the film. Product capture can appear as inset cards, but for provenance math count those segments conservatively.

## 8. Shot plan mapped to the existing VO

Use the word timestamps in `assets/transcript.json` for exact timings. The table below is the creative map, not a replacement for caption timing.

| VO line | Target visuals | Footage type | Notes |
|---|---|---|---|
| 1. “A short letter from your future…” | 2:47 a.m. bedroom/kitchen darkness; phone glow; paper-like light gathers into the first line | HeyGen | Cold open; establish mood before product nouns |
| 2. “The decision you keep putting off…” | A hallway/threshold or fogged window; one unresolved door/light at the end | HeyGen | Visualize indecision without clichés |
| 3. “That's Future Selves…” | Handwritten letter forming in gold ink over night paper; small honest product card may inset | HeyGen + UI inset | First explicit product grounding |
| 4. “At night, you give it one word…” | Close on hands/phone in darkness; one word typed; ambient room details | HeyGen and/or product capture | If real UI is legible, use it; otherwise generate hands/phone and overlay accurate UI as inset |
| 5. “By morning, a letter is waiting…” | Light changes from night to morning; envelope/letter glows on table or screen | HeyGen | Emotional payoff of waiting |
| 5. “A future partner. A mentor. Even the self who gave up…” | Three distinct spaces/figures: warm kitchen/table; ordered study/workroom; dimmer unused room or empty chair | HeyGen | Avoid real faces/public figures; archetypes only |
| 6. “Listen… like a voicemail…” | Sound-wave-like gold thread over dark room; figure listens with phone low, not glued to face | HeyGen + graphics | Can use existing waveform design as nonqualifying overlay |
| 6. “Then you make one choice…” | Four simple choice states visualized as doors/paths/thread directions, then one small real-world action | HeyGen + UI inset | Product capture may show the choice mechanic if current |
| 7. “The line remembers…” | A thread continuing through successive nights/mornings; previous note echoes forward | HeyGen | Continuity is a differentiator; make it legible |
| 8. “Over weeks, you build a constellation…” | Individual lights/personas gather into a star map over a night room or black-blue field | HeyGen + graphics | Strong signature shot; can transition into actual constellation UI |
| 9. “Private by design…” | Quiet device/network split visual: local ink on device, a restrained protected path outward when needed | HeyGen/graphics | Keep honest; do not overclaim local-only |
| 10. “One word a day. And the line answers.” | Return to 2:47 room, now calmer; one word on screen; gold answer-light; end card | HeyGen + graphics | Resolve emotionally rather than listing features |

Approximate generated footage: 68–74 seconds. Product capture/titles/end card: 18–24 seconds. Final: about 90–95 seconds.

### Signature shot

The signature shot should be the **constellation of selves** forming from voices that previously appeared as separate rooms/lights. This is unique to Future Selves and is more ownable than generic letter footage.

## 9. Existing footage audit

`video/futureselves-demo/assets/` already contains files such as `firstrun.mp4` and `seg-*.mp4`. Do not assume they are contest-safe.

Before reuse, classify each asset:

- **Safe as supplementary footage:** original product screen recording, original screen capture, original motion graphics, or static design assets controlled by the owner.
- **Unsafe:** moving footage generated by Runway/Pika/Luma/Kling/MiniMax/Hailuo or any video-generation model outside HeyGen MCP, even if it was made for this project.
- **Uncertain:** treat as unsafe until provenance is reconstructed.

If existing screen captures show an outdated interface, either omit them or re-record the current deployed app. Do not patch stale UI with generated imagery in a way that misrepresents the product.

## 10. Text, captions, and sound

### Voiceover

Use the existing Kokoro `af_heart` recording at `video/futureselves-demo/assets/vo.wav` unless the owner directs otherwise.

Do not re-record casually. The script and captions are already synchronized. If any line changes, regenerate or re-time captions from the new transcript.

### Captions

Keep captions verbatim and readable. Captions/title graphics are non-qualifying motion graphics but can share screen time with qualifying footage. They do not need to consume the full screen.

### Music and sound

- quiet night room tone
- paper/ink/soft textile foley
- restrained piano/ambient texture
- no commercial music
- no dramatic trailer riser
- audio rights must be documented even though audio is not part of the AI-video footage ban

## 11. Production workflow

Use the existing HyperFrames production structure where possible. Suggested contest workspace:

```text
video/futureselves-demo/
  assets/heygen/              # untouched original HeyGen exports
  assets/heygen/prompts/      # prompt/version records
  heygen-provenance.csv       # machine-readable clip record
  heygen-provenance.md        # human-readable runtime math and disclosure draft
  HEYGEN-REVIEW.md            # optional local status/review notes
```

If the contest cut diverges destructively from the existing composition, copy or branch the project before replacing footage. Do not lose the current working Firebase/demo cut.

### Required provenance fields

For every clip:

```csv
shot_id,filename,heygen_video_id,prompt_version,generated_at,duration_sec,runtime_start,runtime_end,screen_area_pct,qualifying,notes
```

Also track every non-qualifying segment:

```csv
segment_id,source,type,runtime_start,runtime_end,screen_area_pct,rights_basis,notes
```

`heygen-provenance.md` must include:

- total runtime
- qualifying seconds and percentage
- non-qualifying seconds and percentage
- overlap/picture-in-picture assumptions
- video IDs in timeline order
- final export checksum or file size/date
- disclosure/copy draft
- voiceover generation/tool disclosure

## 12. Editing guidance

HyperFrames is the natural assembly system because captions, transcript timing, typography, and existing assets already live here.

Principles:

1. Treat generated footage as cinematic scenes, not stock B-roll. Each shot must correspond to a line or emotional turn.
2. Use ink, light, doorway, and constellation transitions. Avoid EnigmaGift's miniature folded-room device.
3. Hide 768p limitations with darkness, paper grain, soft contrast, shallow focus, and intentional composition rather than AI upscaling.
4. Product UI should feel like a quiet artifact inside the film, not a screen recording pasted on top.
5. Preserve caption legibility over generated footage with scrims or placement, but do not make captions the visual center.
6. Run the HyperFrames checks and inspect frames after every substantive composition edit, per `video/futureselves-demo/AGENTS.md`.

## 13. Acceptance criteria before owner review

A production agent may call the candidate complete only when all are true:

- [ ] Final runtime is 90–95 seconds.
- [ ] Qualifying HeyGen MCP runtime is at least 75% of total runtime, not merely the 70% legal minimum.
- [ ] No other AI-generated video/upscaled/enhanced footage is present.
- [ ] Existing reused footage has been audited and classified as product capture/graphics/stills or excluded.
- [ ] Every qualifying clip has an original file and video ID recorded.
- [ ] `heygen-provenance.csv` and `heygen-provenance.md` are complete.
- [ ] Captions match the existing VO verbatim.
- [ ] First five seconds establish the night-time emotional register with sound off.
- [ ] The constellation/continuity differentiator is visually clear.
- [ ] Privacy wording remains precise and does not overclaim local-only inference.
- [ ] No therapy/clinical/transformation guarantee is implied.
- [ ] Music, sound, voiceover, and image sources are documented.
- [ ] AI-generated-content and synthetic-voice disclosure copy is drafted.
- [ ] X post copy and Typeform answers are drafted but not submitted.
- [ ] Final export, thumbnail/frame still, and provenance pack are stored in one folder for owner comparison.

## 14. Suggested X/Typeform copy — draft only, do not post

Draft X copy:

```text
#HeyGenVideoContest @HeyGenMCP

One word a day. And the line answers.

A short film for Future Selves about hearing from the you who already made it.

AI-generated content disclosure: most footage was generated with HeyGen Video 1.0 through HeyGen MCP during the contest period; narration is synthesized; product captures, captions, graphics, and sound are original or controlled by the entrant.
```

Draft category answer: `Best Story or Skit`

Draft tools answer:

> HeyGen Video 1.0 via HeyGen MCP for qualifying footage; HyperFrames assembly and captions; existing synthesized narration generated locally with Kokoro and transcribed for timing; original motion graphics/product capture; owned or controlled sound. No other AI video-generation tools used for moving footage.

## 15. Timeline to the deadline

### Nov 26

- Test HeyGen MCP generation.
- Generate the constellation/test shot first because it is the signature visual.
- Audit existing `seg-*.mp4` and `firstrun.mp4` provenance.
- Lock whether product UI appears at all.

### Nov 27

- Generate primary clips for the night, threshold, morning-letter, persona-spaces, choice, continuity, and constellation beats.
- Record IDs immediately.

### Nov 28

- Assemble rough cut over existing VO/captions.
- Keep Firebase submission work separate; do not break the product build.

### Nov 29

- Finish transitions, grade, sound, captions, end card.
- Validate provenance/runtime math.
- Export review master.

### Nov 30

- Polish only after Firebase submission obligations are safe.
- Final master plus provenance pack delivered to the owner.

### Dec 1

Reserved for owner submission mechanics only. Do not use this day for generation unless the owner explicitly asks.

## 16. Anti-goals

- No generic AI-companion montage.
- No chatbot conversation visualized as floating message bubbles for the whole film.
- No physical treasure hunt or clue-object mystery grammar.
- No celebrity/historical persona.
- No medical/therapeutic promises.
- No fake feature screens.
- No public WIP posts.
- No submission/posting without owner approval.
