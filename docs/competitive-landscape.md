# Competitive landscape — what is actually ours

Researched 2026-11-23 (Tavily + primary sources). Purpose: stop asserting
differentiation and start substantiating it — and be honest about where
competitors are better, because that list is the craft backlog.

## The set

**Direct — "a future self talks to you"**

| Product | Mechanic | Format | Price | What it is |
|---|---|---|---|---|
| **FutureSelf: AI Journal** (Viktor Vestlund, iOS) | You write 1–3 lines; a future-self reply arrives, tone-selectable (coach / mentor / philosopher / warrior), delivery schedulable from instant to a future date; streaks; timeline; E2E encryption | **Text** | Free + IAP | The closest thing to us in the store, name included |
| **Future You** (MIT Media Lab) | A 30-minute conversation with an AI-generated future self, with an aged portrait | Text chat | Research artifact | Not a product — but it's the *evidence* |
| Rosebud | Chat-style journal; asks follow-ups; memory of past entries; voice input + replies read aloud | Text-first, voice in/out | **$12.99/mo, $107.99/yr** — **retired its free plan 2026-09-30, citing the cost of running its memory system** | Category leader |
| Mindsera | Mentor personas; voice mode + spoken call mode | Text + voice | **$33/mo, $299/yr** | Premium positioning |
| Reflection | Free unlimited journaling, voice or typed, two-way voice call | Text + voice | Free tier + paid | The free-tier pressure |
| Stoic | Short daily check-ins, mood, 4 AI mentors | Text + voice notes | $6.99 premium / $12.99 AI | Cheap end |
| Day One | Journal of record | Text + audio entries | $49.99–74.99/yr | The archive |

**Adjacent — identity and ritual**

- **Delphi.ai / Second Me** — digital twins of *you*, for distributing your expertise to *other people*. Opposite privacy posture, opposite audience.
- **Finch** — the craft reference, not the concept: self-care pet, **widgets as the retention unlock**.
- **Duolingo** — the streak literature: "streaks are about losing, not learning."
- **Co-Star** — proof that a notification written in a *voice* out-performs a notification written in a system voice.

## The science we are standing on

MIT Media Lab's **Future You** ran a **preregistered N=344** study: a brief
interaction with an AI-generated future self produced **significantly reduced
anxiety** and **increased future self-continuity** versus controls, with the
control group's negative affect *rising* over the same period. Published,
replicated framing: "the first study demonstrating personalized AI-generated
characters improving future self-continuity and wellbeing."

This matters for two reasons. It de-risks the mechanic — we are not selling a
vibe. And it exposes the gap: **their version is a single session.** A single
conversation moved affect; nobody has tested what a *serialized* one does.

## What is actually ours

**1. The artifact is an incoming audio letter, not a reply.**
Every app in the set models voice as an *input* (speak your entry) or a
*read-back* (hear the assistant's answer). In Future Selves the future self
**speaks first**, unprompted, in a specific voice, as a thing that arrived
while you were away. That is a different object — a voicemail — and it changes
what the product is: correspondence, not conversation. Nothing in the set
ships that daily artifact.

**2. Serialized continuity, not memory.**
Competitors have memory: they recall your entries and reference them. We have
*serialization*: a cliffhanger yesterday is the opening of today, open threads
carry week to week, choices chain into consequences, and a divergence score
warps the map. Memory is a feature; a serial is a reason to return that isn't
loss-aversion. Given MIT's single-session result, "what does 30 days of this
do?" is the most interesting unasked question in the category — and we are
the only ones structured to ask it.

**3. A cast, not a tone.**
"Coach / mentor / philosopher / warrior" is one assistant in different hats.
We ship characters with names, registers, and fates (the ghost, the flatlined,
the ceiling, the dissolver) plus a constellation that shows which of them
have spoken. A voicemail from a *person* is plausible; a voicemail from a
persona selector is not.

**4. The entitlement is the inference mode.**
No competitor couples billing to *where inference runs*. That coupling is the
answer to the category's most visible failure: **Rosebud retired its free plan
on 2026-09-30 and named the cost of its memory system as the reason.** Per-user
inference that repeats daily is the structural problem in this market, and
`PREFER_ON_DEVICE` is a structural answer — not a discount, not a trial, not a
credit system.

That four-way claim is defensible, checkable in the app (the pill, the
inference panel), and survives being read by someone who has tried Rosebud.

## Where they are better — the honest list

This is the backlog, not a footnote.

| Gap | Who does it better | What it costs us |
|---|---|---|
| **Two-way voice conversation** | Reflection (voice call on iOS/Android), Mindsera (call mode) | We have Live, but web-only and Awakened-only. A judge on Safari gets nothing |
| **Time to first value** | Rosebud, Reflection: one screen, start typing | Our onboarding is five screens of beautiful questions before a single word of payoff |
| **Presence outside the app** | Finch: widgets are the retention engine | We have notifications (good ones — they quote the cliffhanger) and nothing on a home screen |
| **Memory the user can inspect** | Rosebud surfaces what it remembers | Our continuity is narrative; the machine's model of you is invisible |
| **Cross-device archive** | Day One | Convex syncs, but there's no "your letters, anywhere" story |
| **Trust language** | Day One, Rosebud ship plain-language privacy pages | `docs/privacy-posture.md` exists; it isn't in the product |

The first two are the ones that actually matter for the next 30 days: a
conversation gap on the demo path, and an onboarding that spends the user's
patience before it spends its own craft.

## Consequences for the craft pass

1. ✅ **Make the wait carry the thesis** — the wait now names the lane
   (`Writing on this device` / `Writing through Firebase`), derived from the
   environment rather than from optimism, and the pill states the fact on
   arrival (`docs/craft-pass.md`, finding 2).
2. ✅ **Read fast, feel slow** — the 12.6s typewriter was deleted for a
   ~1.1s cascade, and the letter is now set in one typography in both render
   states (`components/letter.tsx`). Nothing in the arrival delays legibility.
3. ✅ **Front-load the artifact** — the first letter now arrives unasked at the
   end of onboarding, in the client-side AI modes, with no check-in word
   required (`docs/craft-pass.md`, pass 2).
4. ○ **What they own that we do not** — two-way live voice off web, and an
   inspectable memory. Both are queued in `docs/craft-pass.md`.
