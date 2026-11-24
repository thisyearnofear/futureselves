# Type safety: from 153 errors to 0

As of Nov 2026 both TypeScript projects compile clean:

```
npx tsc --noEmit -p apps/default/tsconfig.json   # 0 errors
cd packages/backend && npx tsc --noEmit           # 0 errors
```

That number was **153** before this pass, and the standing convention in
`AGENTS.md` was "do not increase it". The baseline is now zero: any error is a
regression.

## What was actually wrong

Three things, in order of blast radius.

### 1. `...(authTables as any)` in `schema.ts`

```ts
export default defineSchema({
  ...(authTables as any),   // ← this
  personas: defineTable({ ... }),
});
```

Spreading an `any` into the schema object made TypeScript infer the schema as
`SchemaDefinition<any, true>`, so `DataModel` degraded to `GenericDataModel`
(a shape with an index signature and no table names). Everything downstream
followed: `ctx.db.query("transmissions")` returned untyped documents,
`withIndex(...)` handed back a bare `IndexRange` with no `.eq`, `.filter`
callbacks received `any`, and `Doc<"personas">` was `any`. Every "index range"
and "implicit any" error in the repo was this line's fault.

Fixed by spreading `authTables` untyped-by-hand but correctly typed by the
package. The `as any` was presumably there because the auth tables once
disagreed with the local `convex` version — see the next section.

### 2. Two `convex` installations

`packages/backend/node_modules/convex` held **1.42.1** while both
`package.json`s declare **1.36.1** (root `node_modules` had 1.36.1). `npm ls
convex` reported it as `invalid`, and TypeScript was resolving
`convex/server` types from the nested copy while `convex-helpers` and
`@convex-dev/*` used the root one — two incompatible universes of
`QueryCtx`/`Id`/`Validator` types, producing `TS2719: Two different types with
this name exist, but they are unrelated`.

Fixed by removing the stale `packages/backend/node_modules/convex` entry from
the (git-ignored) `package-lock.json` and reinstalling. **If it ever reappears,
`npm ls convex` must show a single version** — run that after any `npm install`,
`npx convex dev`, or `expo install`. A fresh clone is clean, because nothing in
any `package.json` asks for 1.42.1: the duplicate was a local install artifact,
which is also why it never showed up in review.

### 3. Circular inference in actions that call their own module

An action that calls `api.voicemail.saveVoicemail` from inside
`voicemail.ts` makes its own type depend on itself; TypeScript gives up and
types the handler's return as `any`, which then poisons every value in the
body. The fix is an explicit return type (see `PremiumVoicemailResult` and
`NativeVoicemailResult`). Same shape of fix for `getState`, which builds its
result through helpers that take the same return type.

## The live bugs this uncovered

None of these could be seen while the types were collapsed. All are fixed:

| Bug | Effect |
|---|---|
| `stateReturnValidator` had no `currentSynthesis` | `getState` returned a field the validator didn't declare. The weekly synthesis could never survive return validation — the panel existed and could never populate. |
| `toPersonaReturn` dropped `tier`, `premiumSource`, `voicemailCredits` | The client's persona never carried the entitlement, and the premium voicemail gate compared `undefined` to `"premium"` — it could never pass. The gate now reads those fields through `voicemail.getPremiumVoicemailContext`. |
| `api.voicemail_native.generateNativeVoicemail` | The module was `voicemail.native.ts`, and **Convex skips `*.native.ts`** (React Native's platform-suffix convention), so the module was never bundled or deployed on any deployment. `api.voicemail_native` did not exist; naming the key `api["voicemail.native"]` only moved the failure into a hand-patched `_generated/api.d.ts`. Fixed at the cause: renamed `voicemailNative.ts`. |
| `football.ts` used `.filter((s) => s.completedAt …)` | Convex's filter predicate receives a `FilterBuilder`, not the document. The predicate never filtered; progress calculations silently included unfinished sessions. |
| `primary-button.tsx` used `<Animated.View>` without importing `Animated` | Would crash for any consumer of the shared button. |
| `expo-file-system` was not installed at all | Three modules imported it (`audio-cache`, `audit-log`, `local-voicemail`), and SDK 54+ moved the mutable API to `expo-file-system/legacy`. Native audio caching was dead on arrival. |
| `synthesis.ts` passed a `RegisteredMutation` to `runMutation` | Weekly synthesis could not save its own result. |
| `VoicePickerProps` typed `string`, draft typed `FirstVoiceCastMember` | Any string could be written into the draft's voice field. |

## Keeping it at zero

- **`npm run typecheck`** (turbo) before every commit. Both projects must print
  `0`.
- **Do not add `as any` to make a schema fit.** If a spread or a validator
  disagrees with the installed `convex`, fix the version, not the type.
- **`returns:` is now required for new queries and mutations.** It was
  previously impossible to add one without an error; `memory.getMemoryLedger`
  is the model (`memoryLedgerReturnValidator` + the same shape declared once on
  the client).
- **Explicit return types on actions that call back into their own module.**
- **`@ts-expect-error` is a smell**: six of them existed purely for this
  collapse and were deleted once the cause was fixed. Prefer fixing the cause.
- `packages/backend/tsconfig.json` maps `@/lib/*` to `apps/default/lib/*` to
  match `vitest.config.ts`, so the backend tests that exercise pure client
  helpers also typecheck.
- `_generated/` is produced by `npx convex codegen`. It needs project access, so
  on this machine it only runs with `CONVEX_DEPLOY_KEY` exported (the locally
  selected dev deployment is unreachable and codegen refuses without it).
  **Never hand-patch `_generated/api.d.ts`.** If codegen does not list a module
  you expect, the module is invisible to Convex, not mis-named: Convex skips
  `*.native.ts` (`voicemail.native.ts` was silently dead for months) and test
  files. Rename the file so the bundler sees it. A hand-patched key makes the
  call site typecheck against an API that does not exist, and the next real
  codegen deletes it — which is how the `voicemail.native` error resurfaced on
  2026-11-24 after being "fixed" in this file's earlier revision.
