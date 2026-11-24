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
 * App Check site key for the web app, public. This is a **reCAPTCHA Enterprise
 * (Fraud Defense)** key, not the classic v3 key: Firebase disables the classic
 * provider for new App Check registrations (the secret-key field renders
 * disabled with "reCAPTCHA Classic is deprecated, please use Google Cloud Fraud
 * Defense instead"). Classic keys still minted at
 * `google.com/recaptcha/admin` therefore cannot be registered at all.
 *
 * Provisioned 2026-11-24 against `projects/futureselves-hybrid-ai`:
 *   gcloud services enable recaptchaenterprise.googleapis.com
 *   POST recaptchaenterprise.googleapis.com/v1/projects/.../keys
 *     { webSettings: { integrationType: SCORE,
 *                      allowedDomains: [futureselves.vercel.app, localhost] } }
 *
 * The returned key id is this string; it was then registered on the Firebase
 * App Check > Apps page under "Fraud Defense" for `Future Selves Web`, which is
 * what actually authorises AI Logic calls. Free tier: 10,000 assessments/month,
 * no billing account attached (project is still on Spark).
 */
export const FIREBASE_APPCHECK_SITE_KEY = "6LcbMTAuAAAAAM8iArIQNhRp4LDKRfufxlgQ5KeT";
