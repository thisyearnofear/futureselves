# Deploying this app

Two deployment systems, and they are not interchangeable:

| What | Where | How it ships |
|---|---|---|
| **Web client** | Vercel (`vercel.json`: `turbo run build --filter=@futureselves/mobile`, output `apps/default/dist`) | Auto-deploy on push to `main` |
| **Backend** | Convex **prod** `useful-fly-881` (`https://useful-fly-881.convex.cloud`) | **Manual** `npx convex deploy` — no CI does it |

The client reads its backend address from `apps/default/.env` →
`EXPO_PUBLIC_CONVEX_URL=https://useful-fly-881.convex.cloud`. That is prod. There
is no staging.

## The trap that makes a deploy silently do nothing

`packages/backend/.env.local` selects `CONVEX_DEPLOYMENT=dev:hidden-fox-800`. On
this machine that deployment is **not reachable** (`npx convex env list` →
*"You don't have access to the selected project"*), so plain CLI commands look
like they work and change nothing you can observe.

The key that actually reaches prod lives in the **root** `.env`:
`CONVEX_DEPLOY_KEY=prod:useful-fly-881|…`. Export it and the CLI targets prod:

```bash
cd packages/backend
export CONVEX_DEPLOY_KEY="$(python3 -c "
import pathlib
for line in pathlib.Path('../../.env').read_text().splitlines():
    if line.startswith('CONVEX_DEPLOY_KEY='):
        print(line.split('=',1)[1].strip())")"
npx convex deploy
```

**Do not use `npm run deploy`.** That script is
`convex deploy --env-file ../../.env`, and `--env-file` writes the whole file into
the *deployment's* environment — which for this repo means client-side
`EXPO_PUBLIC_*` values and local URLs landing in prod's env. Deploy the code
separately from the environment, always.

## Verify a deploy landed (do not trust the command's own success message)

```bash
npx convex function-spec > /tmp/after.json     # with the deploy key exported
```

Then diff against the spec you captured *before*. This is how the 2026-11-24
deploy was checked: function count and identifiers, plus a probe for fields the
new code adds (`todayChoice`, `recentChoices`, `epigraphQuote`, `getMemoryLedger`).
A deploy that "seemed to do nothing" means a different deployment changed —
diff the spec, do not re-run the deploy.

## Environment variables (prod, as of 2026-11-24)

Set: `ANTHROPIC_API_KEY`, `ELEVENLABS_API_KEY`, `FEATHERLESS_API_KEY`,
`REPLICATE_API_TOKEN`, `BLOOM_PROJECT_ENV`, `BLOOM_PROXY_AUTH_TOKEN`,
`BLOOM_TRUSTED_ORIGINS`, `JWT_PRIVATE_KEY`, `JWKS`, `SITE_URL`.

**Missing, and it matters:** `REVENUECAT_WEBHOOK_SECRET`. Without it the
RevenueCat webhook (`packages/backend/convex/http.ts`) cannot authenticate, so
entitlements only ever arrive through the client-side
`syncEntitlementFromClient` path — i.e. a purchase made on another device, or a
lapse/refund processed by RevenueCat, never reaches the backend. Set it before
anyone pays for "Awakened".

Optional, absent by design: `VENICE_API_KEY` (third fallback), `MELIUS_API_KEY`
(the Last Voicemail pipeline; the route already degrades).

## Deploy record

**2026-11-24 — prod caught up with `main`.** Prod was several craft passes behind
while Vercel had already shipped the new client, which meant live code was calling
functions that did not exist there (`memory.getMemoryLedger`) and reading state
fields the deployed validator never returned. Additive only — no schema change, no
index change, no data migration (`Schema validation complete`, `No indexes are
deleted by this push`).

Now live that was not: `epigraphQuote`/`epigraphLabel` continuity (a letter can
quote the note you sent back), the `question` letter shape (days 4, 8, 12…),
`memory.getMemoryLedger` + the memory screen, `face.*` client-avatar functions,
`voicemail.getPremiumVoicemailContext`, `todayChoice` + `recentChoices` on
`game.getState`, the partial-save fix in `saveTransmissionResponse` (saving a note
no longer erases the reaction), and the eight live bugs the typecheck pass fixed
(`currentSynthesis` missing from the state validator, `toPersonaReturn` dropping
`tier`/`premiumSource`/`voicemailCredits`, the `api.voicemail_native` reference,
the `football.ts` filter misuse, and others — see `docs/typecheck.md`).

Functions added by that push: `memory.js:getMemoryLedger`,
`face.js:generateAvatarUploadUrl`, `face.js:getAvatarPrompt`,
`face.js:saveClientAvatar`, `voicemail.js:getPremiumVoicemailContext`.
