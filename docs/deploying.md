# Deploying this app

Two deployment systems, and they are not interchangeable:

| What | Where | How it ships |
|---|---|---|
| **Web client** | Vercel (`vercel.json`: `turbo run build --filter=@futureselves/mobile`, output `apps/default/dist`), live at `futureselves.vercel.app` | Auto-deploy on push to `main` |
| **Backend** | Convex **prod** `kindly-corgi-249`, region **EU (Ireland)**, `https://kindly-corgi-249.eu-west-1.convex.cloud` / site `https://kindly-corgi-249.eu-west-1.convex.site` | **Manual** `npx convex deploy` — no CI does it |

The client reads its backend address from `apps/default/.env` →
`EXPO_PUBLIC_CONVEX_URL=https://kindly-corgi-249.eu-west-1.convex.cloud`. That is
prod. There is no staging.

> **2026-11-24 — prod was migrated.** The previous production deployment
> (`useful-fly-881`) belonged to a Convex project **not owned by the account used
> day to day**, and the owning account's plan lapsed, which **paused** it. A paused
> deployment rejects every function call with *"Cannot run functions while this
> deployment is paused"*. Production was rebuilt as `kindly-corgi-249` on the
> current account: schema deployed, 370 rows imported, all 11 env vars copied, the
> RevenueCat webhook repointed. See **Deploy record** at the end.

## Which deployment am I actually pointed at?

Three places can disagree, so establish this before changing anything:

| Source | Command |
|---|---|
| What the CLI targets | `npx convex env list` (fails or shows the wrong project if the key/local config is stale) |
| What the client bundle targets | `grep EXPO_PUBLIC_CONVEX_URL apps/default/.env` (Expo reads the **app** dir, not the repo root) |
| What the *hosted* client targets | its own Vercel env var — neither of the above; verified only by the live site |

`packages/backend/.env.local` selects `CONVEX_DEPLOYMENT=dev:hidden-fox-800`,
which is not reachable on this machine (*"You don't have access to the selected
project"*). So plain CLI commands look like they work and change nothing you can
observe. The key that actually reaches prod lives in the **root** `.env`:

```bash
cd packages/backend
export CONVEX_DEPLOY_KEY="$(python3 -c "
import pathlib
for line in pathlib.Path('../../.env').read_text().splitlines():
    if line.startswith('CONVEX_DEPLOY_KEY='):
        print(line.split('=',1)[1].strip())")"
npx convex env list
```

**Do not use `npm run deploy`.** That script is
`convex deploy --env-file ../../.env`, and `--env-file` writes the whole file into
the *deployment's* environment — which for this repo means client-side
`EXPO_PUBLIC_*` values and local URLs landing in prod's env. Deploy the code
separately from the environment, always.

## The trap: a paused, orphaned deployment still accepts a push

This is the most expensive lesson in this document. A deploy key can be **valid
for a deployment that the dashboard 404s**, because ownership is per-account and
the key is per-deployment. When that happened here:

- `npx convex deploy` printed success and **changed nothing observable** — the
  deployment was paused, and a paused deployment still accepts a push and still
  answers `function-spec`. My "verified" deploy was a **false green**: the spec
  diff I used as proof came from the same paused deployment, so it agreed with
  itself.
- The live error surfaced through a *third* system instead: RevenueCat's webhook
  test delivery returned **500 "Cannot run functions while this deployment is
  paused"**.
- The dashboard confirmed it: `dashboard.convex.dev/d/useful-fly-881` → 404, no
  search result, team Production slot empty, while `npx convex env list` /
  `function-spec` / `data` all worked fine on the same deployment name.

So: `function-spec` proves *code arrived somewhere*, never that the thing serving
traffic is healthy. The only cheap proof of health is a request that crosses a
process boundary — the webhook matrix in §6, or the live site.

## Verify a deploy landed (do not trust the command's own success message)

```bash
npx convex function-spec > /tmp/after.json     # with the deploy key exported
```

Then diff against the spec you captured *before*, and confirm the target printed by
the deploy itself (`✔ Deployed Convex functions to https://…`) matches the
deployment the client is pointed at. Diffing a spec against the same paused
deployment is how the false green above happened; the diff is only evidence when
the host in the URL is the host users hit.

## Environment variables (prod, 11 as of 2026-11-24)

`ANTHROPIC_API_KEY`, `BLOOM_PROJECT_ENV`, `BLOOM_PROXY_AUTH_TOKEN`,
`BLOOM_TRUSTED_ORIGINS`, `ELEVENLABS_API_KEY`, `FEATHERLESS_API_KEY`, `JWKS`,
`JWT_PRIVATE_KEY`, `REPLICATE_API_TOKEN`, `REVENUECAT_WEBHOOK_SECRET`,
`SITE_URL`.

Optional, absent by design: `VENICE_API_KEY` (third fallback), `MELIUS_API_KEY`
(the Last Voicemail pipeline; the route already degrades).

`BLOOM_*` belongs to the hackathon tooling path, not the product loop — leave it
set or remove it deliberately, but don't be surprised by it in `env list`.

### Copying env vars between deployments

`npx convex env get NAME` / `set NAME VALUE` with a different `CONVEX_DEPLOY_KEY`
per side is enough for single-line values:

```bash
OLD=$(…root .env, pre-migration…)  NEW=$(…new deployment key…)
for NAME in $(CONVEX_DEPLOY_KEY=$OLD npx convex env list | cut -d= -f1); do
  V=$(CONVEX_DEPLOY_KEY=$OLD npx convex env get "$NAME") || continue
  CONVEX_DEPLOY_KEY=$NEW npx convex env set "$NAME" "$V"
done
```

Three values need care:

- **`JWT_PRIVATE_KEY` is multi-line.** `env set NAME "$VALUE"` fails with
  `error: unknown option '<the PEM header line>'` because the argument begins with
  `-`, so the CLI parses the key as a flag; and splicing a PEM through shell
  quoting is exactly how newlines get lost. Use a file:
  `npx convex env set JWT_PRIVATE_KEY --from-file key.pem`.
- **Keep the same JWT key pair when importing a snapshot.** Imported
  `authSessions` / `authRefreshTokens` only verify against the original signing key,
  so regenerating it logs every existing user out.
- **`SITE_URL` follows the deployment.** It is the base `convex/auth.ts` builds
  OAuth redirects from, so it must name the deployment that is actually serving
  auth.

`env get` prints single-line values faithfully, so a PEM that comes back as one
line with spaces has been *stored* that way, not merely rendered that way. It is
still recoverable, and recoverable **provably**: base64 contains no spaces, so
strip the `BEGIN`/`END` markers, delete all whitespace, re-wrap at 64 columns, and
then check the private key against the deployment's own `JWKS`:

```python
key = serialization.load_pem_private_key(pem.encode(), password=None)
nums = key.public_key().public_numbers()   # compare b64url(n), b64url(e) to JWKS
```

If the derived public key equals `JWKS`, the reconstruction is exact — that is
what was done here (RSA-2048, matched on both `n` and `e`), and the same check
after `--from-file`'d the key proved the new deployment holds a usable pair.

## Moving data to a new deployment

```bash
# from the old deployment
npx convex export --path /tmp/prod-backup.zip
# into the new one (--replace: only the imported tables; use --replace-all to also clear the rest)
CONVEX_DEPLOY_KEY=$NEW npx convex import --replace -y /tmp/prod-backup.zip
```

Then **re-export and diff the counts per table** rather than trusting
`✔ Added N documents`. The migration here matched 20 tables / 370 documents
exactly, which is the only reason to believe it. `_tables` and `_components` count
too — including them catches a half-installed component tree.

## RevenueCat webhook (prod)

The webhook is the source of truth for entitlements; the client-side
`syncEntitlementFromClient` is only a latency patch. Its auth is a static header,
so the verification matrix is four curls — and it is the fastest health check this
backend has, because it needs no auth identity:

| Request | Expect | Means |
|---|---|---|
| no header | **401** `Unauthorized` | route deployed, secret present, rejecting |
| `Authorization: Bearer <secret>` | **401** | the scheme is bare, **not** `Bearer` |
| `Authorization: <secret>`, `{}` body | **400** `Malformed event` | passed auth, rejected the payload — handler live |
| RevenueCat dashboard → *Send test event* | **200** in the dashboard's delivery log | end to end |

Dashboard: project **Imperfect Breath** → Integrations → Webhooks → *Future Selves
- Convex prod (awakened)*. URL is
`https://kindly-corgi-249.eu-west-1.convex.site/revenuecat/webhook`; the
authorization value is the same string as `REVENUECAT_WEBHOOK_SECRET` and the
dashboard masks it after saving, so it can be confirmed present but never read
back.

## OAuth redirects follow the deployment

`@convex-dev/auth` sends providers through
`https://<deployment>.convex.site/api/auth/callback/<provider>`, so a deployment
move changes the URL a console must allow.

**Nothing to do today, and that is a fact rather than a guess:** the client only
ever calls `signIn("anonymous")` and `signIn("password")`
(`apps/default/components/auth-screen.tsx`), and neither deployment carries
`AUTH_GOOGLE_ID` / `AUTH_GITHUB_ID` / `AUTH_APPLE_*`. The Google/GitHub/Apple
providers are listed in `convex/auth.ts` but have no credentials and no UI entry
point, so they cannot break. Verified on the new host:
`/api/auth/callback/google` answers **302**, `/api/auth/signin/google` answers
**500** (no client id) — routes present, provider unconfigured.

If OAuth is ever enabled (the Shipaton release would like Google sign-in), the
callback to register is
`https://kindly-corgi-249.eu-west-1.convex.site/api/auth/callback/google`, the
secrets go in as `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`, and the UI needs a
button before any of it is reachable.

## What a deploy key cannot do

A deploy key is narrower than a login, and the difference bites exactly when you
want to check your work:

- **`npx convex insights` refuses it** — *"Insights require user-level
  authentication. Deploy keys and project keys cannot access team usage data."*
  Post-deploy error telemetry needs `npx convex login` as the project owner, or the
  dashboard.
- **Deployed queries cannot be smoke-tested from the CLI.** Every read on this
  backend is an `authQuery`; `npx convex run game:getState` has no identity and
  fails for the right reason. Proving the *behaviour* of a deploy is a human step.
- **A deploy key cannot prove ownership.** Whose project a deployment belongs to is
  a dashboard/account fact (see the trap above).

## Handling the deploy key itself

Dashboard → project → **Settings → Deploy Keys**. As of 2026-11-24 there is
exactly one live key, `vibe CLI 2`; the root `.env` `CONVEX_DEPLOY_KEY` holds its
value.

- **The value is shown once**, in the dialog that creates it, and never again (the
  list only shows the name). Capture it into a file with `chmod 600`, and treat the
  dialog as the only opportunity.
- **`npx convex env list` prints values, not just names.** Redirect it through
  `cut -d= -f1` (or Python) whenever the output could end up in a log, screenshot
  or transcript. That is how a key leaked during this migration.
- **Rotate, then prove both directions**: a brand-new key must answer
  `env list` **and** a real `npx convex deploy`; the retired key must fail with
  `401 AuthenticationFailed`. Rotating without checking the second half leaves a
  compromised key alive.
- **Delete the old key in the same sitting.** Creating the replacement is not
  rotation until the previous key is gone.

## Vercel: what it needs, and what it must never decide

**The backend address is no longer a Vercel setting.** It is
`apps/default/lib/convex-endpoint.ts`, a committed constant. The project's
`EXPO_PUBLIC_CONVEX_URL` variable still exists in the dashboard and is now
vestigial — the client does not read it. That is deliberate: the dashboard value
was wrong for hours during this migration, and could not be fixed without an
interactive 2FA step (see below), so it had the power to keep the live site
pointed at a paused deployment with no code change to review.

If the backend ever moves again, edit that file. Nothing else.

What Vercel still owns is the **build**, and it asks for a 6-digit authenticator
code **twice**: once to log in, and again as a step-up challenge before revealing
or editing any environment variable. Budget for both prompts. A cached CLI token
at `~/Library/Application Support/com.vercel.cli/auth.json` does not help — it
expires, and an expired one answers `403 invalidToken` with no refresh path from
outside the CLI.

Verify a deploy from the outside, without the dashboard:

```bash
curl -s https://futureselves.vercel.app/ | grep -o 'entry-[a-z0-9]*\.js'
curl -s https://futureselves.vercel.app/_expo/static/js/web/<that-file> \
  | grep -c kindly-corgi-249      # must be 1; 0 means the bundle is stale
```

## The build must be reproducible: the lockfile is committed

Vercel's install command is `npm install --force`. With `package-lock.json`
gitignored (as it was until 2026-11-24), every deploy resolved dependencies
fresh and could land an internally inconsistent set. It did:

```
Unable to resolve module expo/internal/bundle-origin
  from node_modules/expo-asset/build/AssetSources.js
```

`expo-asset` had resolved newer than `expo`; the newer one imports a module only
newer `expo` ships. The build errored, production kept serving the previous
bundle, and the deploy log blamed nothing more specific than
`turbo run build --filter=@futureselves/mobile exited with 1`.

So: `package-lock.json` is committed, and it is the single source of truth for
dependency versions. `npm install --force` at the repo root honours it. A
lockfile that is *newer* than `node_modules` is itself a trap — this machine built
fine while CI failed for exactly that reason — so after pulling, run
`npm install --force` and confirm `node -e "require('./node_modules/expo/package.json').version"`
matches the lockfile before concluding a build failure is mysterious.

## The build's *mode* is part of the deploy

Two settings decided, in a hosting dashboard, whether the deployed app ran the
pipeline it is submitted on: `EXPO_PUBLIC_AI_PROVIDER` and the five Firebase
identifiers. Neither was present on the Vercel project, `turbo.json` declared no
`env` (so Turbo's strict mode stripped undeclared variables anyway), and the
consequence was invisible from the repo: the live bundle contained no
`futureselves-hybrid-ai` string, `getAIProvider()` returned `"cloud"` on web, and
every visitor got the legacy pipeline while local builds were perfect.

Both are now facts in source: `apps/default/lib/firebase-config.ts` holds the
public web config (identifiers, not credentials — App Check and rules are the
access control), `getAIProvider()` reads it, and `turbo.json` declares `globalEnv`
so nothing is stripped silently. The App Check debug token is a credential and
must stay out of Vercel/production env; production web code ignores it even if
it is present, so it cannot replace the registered reCAPTCHA Enterprise provider
or be embedded in the public bundle.

Verify a deployed build's mode the same way as its backend URL — probe the bundle:

```bash
curl -s https://futureselves.vercel.app/ | grep -o 'entry-[a-z0-9]*\.js'
curl -s https://futureselves.vercel.app/_expo/static/js/web/<that-file> \
  | grep -c futureselves-hybrid-ai    # must be ≥1 in a hybrid build
```

A bundle without that string is not a hybrid build, whatever the dashboard says.
If a local debug token exists, also verify it did not leak into the production
bundle (`grep -F "$EXPO_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN" <that-file>` must
find nothing).

## Post-deploy check (human, five minutes)

Run these against the live web app after any backend deploy. Each one names a
specific function or field, so a failure points at the deploy rather than at "the
app".

| Check | What it proves | Fails if |
|---|---|---|
| Direct `/archive`, `/memory`, `/constellation` while signed out | deep links render the entry scene rather than a blank root | a protected Convex query fires before auth state is known |
| Direct `/archive?demo=day30` | demo deep links render the seeded archive without Convex | judge mode accidentally falls through to authenticated queries |
| Archive → **What the line remembers** | `memory.getMemoryLedger` exists and reads the ledger | the ledger query is missing (exactly what was broken on 2026-11-24) |
| Open a letter on a day *after* you wrote back | `continuity.epigraphQuote`/`epigraphLabel` are computed and returned | the client shows a letter with no epigraph ever — validator rejected the field |
| Answer the move, reload the page | `todayChoice` is in the state return; the close stays closed | the page asks you to answer again |
| Leave a line at the close, reload, then answer the reaction | `saveTransmissionResponse` writes only the fields it is handed | the note or the reaction vanishes when the other is saved |
| Sign in with Google | the provider's registered callback names **this** deployment | `redirect_uri_mismatch` (§ above) |
| RevenueCat webhook matrix (§6) | route, secret and entitlement sync path are live | 500 = paused deployment; 401 with the right secret = scheme/secret mismatch |

## Deploy record

**2026-11-30 — deep-link entrance + App Check hardening (`a8a66b9`).** Direct
signed-out entry to `/archive`, `/memory` and `/constellation` now renders the
entry scene rather than crashing on protected Convex reads; `?demo=day30` deep
links render their seeded surfaces. Production web builds now ignore the App
Check debug-token env var, and the inference panel reports rejected reCAPTCHA
attestation instead of merely reporting that a key is configured. Verified live:
signed-out `/archive` rendered the entrance, all three demo deep links rendered,
and the deployed bundle hash matched the locally exported production build.

**2026-11-24 (later) — prod rebuilt as `kindly-corgi-249`.** Old prod
`useful-fly-881` was paused and orphaned (not owned by this account, owning plan
lapsed). Rebuild:

1. created `kindly-corgi-249` (EU Ireland) on the current account;
2. `npx convex deploy` with the new key — schema, indexes and 12 components
   installed;
3. `npx convex import --replace` of the 74K snapshot → 370 documents, verified
   table-by-table by re-export;
4. copied all 11 env vars, reconstruct-then-prove for `JWT_PRIVATE_KEY` so imported
   auth sessions stay valid; `SITE_URL` repointed to the new site host;
5. RevenueCat webhook URL repointed; test delivery **200** (was 500 while paused);
   auth HTTP routes confirmed present on the new host (`/api/auth/callback/google`
   302, `/api/auth/signin/google` 500 for the unconfigured provider);
6. the deploy key rotated: a fresh key created (`vibe CLI 2`), proved by
   `env list` **and** a real `npx convex deploy`, installed into root `.env`, and
   both exposed keys (the original `macOS CLI - futureselves prod` and an
   intermediate) deleted — the retired key now returns `401 AuthenticationFailed`;
7. client repointed in the repo: root `.env` (`CONVEX_DEPLOYMENT`,
   `CONVEX_DEPLOY_KEY`, `EXPO_PUBLIC_CONVEX_URL`, `*_SITE_URL`, `SITE_URL`) and
   `apps/default/.env`, which had been clobbered into a two-line `PWD=`/`OLDPWD=`
   stub and now holds the `EXPO_PUBLIC_*` set again.

Two follow-ups came out of the live verification, both now closed:

- **The live bundle was stale for hours.** `package-lock.json` had been gitignored,
  so Vercel's fresh resolve produced a mismatched `expo`/`expo-asset` pair and
  every build after `17008be` errored. Committed the lockfile (see § The build must
  be reproducible).
- **The live bundle pointed at the paused deployment** even after a successful
  rebuild, because the address came from a Vercel env var that never updated —
  editing it needs an interactive 2FA step-up, and the variable's own history
  confirms it was never changed. Replaced with a committed constant
  (`apps/default/lib/convex-endpoint.ts`); see § Vercel: what it needs, and what it
  must never decide.

Verified against the live site afterwards, in a browser: `futureselves.vercel.app`
loads, **Begin full onboarding** signs in anonymously on the new backend, onboarding renders
(1/7 → 2/7 after a mutation), and a re-export shows `users +1`, `authAccounts +1`,
`authSessions +1` — i.e. the write reached the database, not just the UI. That
anonymous test user is still in prod with no persona attached.

OAuth consoles need nothing — see § OAuth redirects.

**2026-11-24 (earlier) — prod caught up with `main`.** Prod was several craft
passes behind while Vercel had already shipped the new client, which meant live
code was calling functions that did not exist there
(`memory.getMemoryLedger`) and reading state fields the deployed validator never
returned. Additive only — no schema change, no index change, no data migration
(`Schema validation complete`, `No indexes are deleted by this push`).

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
