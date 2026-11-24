/**
 * Firebase web config for the #BuildHybridAI build.
 *
 * These five values are **public by design** — they ship in the HTML of every
 * Firebase web app and are identifiers, not credentials. Access control lives in
 * App Check and Firebase security rules, not in these strings.
 *
 * They are committed for the same reason `lib/convex-endpoint.ts` is: while they
 * lived only in the hosting dashboard, the deployed build silently ran without
 * them. `isFirebaseConfigured()` was false on `futureselves.vercel.app`, so
 * `getAIProvider()` fell through to `"cloud"` and every visitor saw the legacy
 * pipeline instead of the hybrid one this project is submitted on. Local builds
 * looked perfect, because `apps/default/.env` had the values.
 *
 * The App Check **debug** token is a credential and stays in the environment
 * (`EXPO_PUBLIC_FIREBASE_APPCHECK_DEBUG_TOKEN`, dev only). The production
 * reCAPTCHA v3 site key is public and belongs here once it exists.
 */

export const FIREBASE_WEB_CONFIG = {
  apiKey: "AIzaSyCauv1ZRevDyeFF-HyPcVsmZLMl4TmBj34",
  authDomain: "futureselves-hybrid-ai.firebaseapp.com",
  projectId: "futureselves-hybrid-ai",
  appId: "1:351378596053:web:021d4f4b80fb01c1db025c",
  messagingSenderId: "351378596053",
} as const;

/**
 * reCAPTCHA v3 site key used by App Check in production. Public. Empty until the
 * key is registered for the `futureselves.vercel.app` origin in the Firebase
 * console; while it is empty and no debug token is present, `lib/firebase.ts`
 * warns that AI calls will fail auth.
 */
export const FIREBASE_APPCHECK_SITE_KEY = "";
