/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as ai from "../ai.js";
import type * as auth from "../auth.js";
import type * as cast from "../cast.js";
import type * as choice_effects from "../choice_effects.js";
import type * as face from "../face.js";
import type * as football from "../football.js";
import type * as functions from "../functions.js";
import type * as game from "../game.js";
import type * as generate_sample from "../generate_sample.js";
import type * as http from "../http.js";
import type * as melius from "../melius.js";
import type * as memory from "../memory.js";
import type * as migrations from "../migrations.js";
import type * as rateLimit from "../rateLimit.js";
import type * as revenuecat from "../revenuecat.js";
import type * as seed from "../seed.js";
import type * as state_signals from "../state_signals.js";
import type * as synthesis from "../synthesis.js";
import type * as users from "../users.js";
import type * as validators from "../validators.js";
import type * as voice from "../voice.js";
import type * as voicemail from "../voicemail.js";
import type * as voicemail_native from "../voicemail.native.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  ai: typeof ai;
  auth: typeof auth;
  cast: typeof cast;
  choice_effects: typeof choice_effects;
  face: typeof face;
  football: typeof football;
  functions: typeof functions;
  game: typeof game;
  generate_sample: typeof generate_sample;
  http: typeof http;
  melius: typeof melius;
  memory: typeof memory;
  migrations: typeof migrations;
  rateLimit: typeof rateLimit;
  revenuecat: typeof revenuecat;
  seed: typeof seed;
  state_signals: typeof state_signals;
  synthesis: typeof synthesis;
  users: typeof users;
  validators: typeof validators;
  voice: typeof voice;
  voicemail: typeof voicemail;
  "voicemail.native": typeof voicemail_native;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  actionCache: import("@convex-dev/action-cache/_generated/component.js").ComponentApi<"actionCache">;
  migrations: import("@convex-dev/migrations/_generated/component.js").ComponentApi<"migrations">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  pushNotifications: import("@convex-dev/expo-push-notifications/_generated/component.js").ComponentApi<"pushNotifications">;
  workflow: import("@convex-dev/workflow/_generated/component.js").ComponentApi<"workflow">;
  agent: import("@convex-dev/agent/_generated/component.js").ComponentApi<"agent">;
  rag: import("@convex-dev/rag/_generated/component.js").ComponentApi<"rag">;
  crons: import("@convex-dev/crons/_generated/component.js").ComponentApi<"crons">;
  shardedCounter: import("@convex-dev/sharded-counter/_generated/component.js").ComponentApi<"shardedCounter">;
  aggregate: import("@convex-dev/aggregate/_generated/component.js").ComponentApi<"aggregate">;
};
