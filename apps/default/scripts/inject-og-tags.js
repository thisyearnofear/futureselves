/**
 * Post-export HTML rewriting for the web build.
 *
 * Two jobs, both of which must survive `expo export` (which regenerates
 * dist/index.html from scratch every build):
 *
 * 1. Open Graph / Twitter tags, so links to the site preview properly.
 * 2. The Chrome Origin-Trial meta tag, when a token is supplied.
 *
 * ## Why the Origin-Trial tag exists at all
 *
 * The on-device lane (`PREFER_ON_DEVICE`, Gemini Nano via the Prompt API) is a
 * Chrome *experimental* feature. Flags work on `localhost` with no ceremony, but
 * a real origin such as `futureselves.vercel.app` only gets `LanguageModel`
 * defined if it serves an Origin-Trial token. Without it the app does not crash
 * or warn — `LanguageModel` is simply undefined, the SDK silently falls back,
 * and every request reports `inferenceSource: "in_cloud"`. The single claim this
 * project is submitted on becomes invisible, and nothing in the UI looks broken.
 *
 * Provide the token and it is injected automatically:
 *
 *   EXPO_PUBLIC_ORIGIN_TRIAL_TOKEN="<long token from the trial console>"
 *
 * It is a public string (it ships in the HTML), but it is scoped to one origin
 * and expires, so it lives in the environment rather than in source. A header
 * works too (`Origin-Trial` in `vercel.json`); this keeps the token in one place
 * and needs no dashboard edit.
 */

const fs = require("fs");
const path = require("path");

const distPath = path.join(__dirname, "..", "dist", "index.html");

const ogTags = `
    <meta property="og:title" content="Future Selves" />
    <meta property="og:description" content="Every week, AI distills your reflections into a resonant summary and 2-3 concrete action items for the week ahead." />
    <meta property="og:image" content="/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
`;

let html = fs.readFileSync(distPath, "utf8");
let changed = false;

// Insert OG tags before the closing </head> tag
if (!html.includes("og:title")) {
  html = html.replace("</head>", `${ogTags}\n  </head>`);
  changed = true;
  console.log("✅ OG meta tags injected into index.html");
} else {
  console.log("ℹ️  OG meta tags already present");
}

// Origin Trial — Chrome's Prompt API (on-device Gemini Nano) needs this to exist
// on any origin that is not localhost.
const trialToken = (process.env.EXPO_PUBLIC_ORIGIN_TRIAL_TOKEN || "").trim();
if (trialToken) {
  if (html.includes('http-equiv="origin-trial"')) {
    console.log("ℹ️  Origin-Trial meta already present");
  } else {
    html = html.replace(
      "</head>",
      `  <meta http-equiv="origin-trial" content="${trialToken}" />\n  </head>`,
    );
    changed = true;
    console.log(
      "✅ Origin-Trial meta injected — on-device Gemini Nano can now fire on this origin",
    );
  }
} else {
  console.warn(
    "⚠️  No EXPO_PUBLIC_ORIGIN_TRIAL_TOKEN set — fine on modern Chrome, where " +
      "the Prompt API ships GA without a token; the env var is only needed for " +
      "older origin-trial builds. On-device still works on localhost either way.",
  );
}

if (changed) fs.writeFileSync(distPath, html);
