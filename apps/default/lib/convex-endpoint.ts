/**
 * The one production backend this client talks to.
 *
 * This is a constant, not `process.env.EXPO_PUBLIC_CONVEX_URL`, on purpose. The
 * app has exactly one backend — there is no staging deployment — but the address
 * used to be supplied from two places that could drift from each other: the
 * repo's `apps/default/.env` and the Vercel project's own environment variable.
 * On 2026-11-24 both drifted at once: the Vercel value still named a deployment
 * that had been paused mid-migration, so every production build shipped a client
 * that could not run a single function, while local builds (reading a correct
 * `.env`) looked fine. The dashboard value also refused to update without an
 * interactive 2FA step, which made recovery depend on a human being present.
 *
 * A stale value in a dashboard can no longer break the live site. Change backends
 * by editing this file — that change goes through review like any other code.
 *
 * Site URL is the HTTP-actions host (`/revenuecat/webhook`, `/api/auth/*`); cloud
 * is the websocket/RPC host. Both belong to the same Convex deployment.
 */
export const CONVEX_CLOUD_URL = "https://kindly-corgi-249.eu-west-1.convex.cloud";

export const CONVEX_SITE_URL = "https://kindly-corgi-249.eu-west-1.convex.site";
