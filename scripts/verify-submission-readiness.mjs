#!/usr/bin/env node
/**
 * verify-submission-readiness.mjs — pre-flight for the #BuildHybridAI entry.
 *
 * Checks the requirements that live *in the repo* and that no other tool will
 * catch: open-source licence visible to judges, a README that shows AI Logic
 * called at runtime, the hybrid call site actually present, and no unfilled
 * placeholders in the Devpost draft.
 *
 * It cannot check the deployed build (that needs the live URL) — run the
 * app and look at the inference panel for that. Exit code is non-zero when a
 * blocking check fails, so it can gate a release script.
 *
 * Usage: node scripts/verify-submission-readiness.mjs
 */

import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const results = [];

function check(name, blocking, fn) {
  let detail = "";
  let ok = false;
  try {
    const outcome = fn();
    if (typeof outcome === "string") {
      detail = outcome;
      ok = true;
    } else {
      ok = Boolean(outcome.ok);
      detail = outcome.detail ?? "";
    }
  } catch (error) {
    detail = error instanceof Error ? error.message : String(error);
  }
  results.push({ name, blocking, ok, detail });
}

function read(path) {
  return readFileSync(join(root, path), "utf8");
}

/**
 * Strip comments before scanning source. Several checks look for strings that
 * also appear in warnings ("do NOT use <retired-model>"), and a comment is not
 * a call. Naive on purpose: URLs lose their `//` tail, which no check needs.
 */
function readCode(path) {
  return read(path)
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

// ── Repo-level submission requirements ───────────────────────────────────────

check("Open-source licence present", true, () => {
  if (!existsSync(join(root, "LICENSE"))) return { ok: false, detail: "no LICENSE file" };
  const licence = read("LICENSE");
  const id = licence.includes("MIT License")
    ? "MIT"
    : licence.includes("Apache License")
      ? "Apache-2.0"
      : "unrecognised";
  return { ok: id !== "unrecognised", detail: `${id} — must also be detected in the repo About section` };
});

check("README explains how Firebase AI Logic is used", true, () => {
  const readme = read("README.md");
  const hasHeading = /##\s+How this uses Firebase AI Logic/i.test(readme);
  const hasCallSite = readme.includes("lib/firebase-ai.ts");
  const hasMode = readme.includes("PREFER_ON_DEVICE");
  return {
    ok: hasHeading && hasCallSite && hasMode,
    detail: `heading=${hasHeading} callSite=${hasCallSite} inferenceMode=${hasMode}`,
  };
});

check("Hybrid call site exists at runtime", true, () => {
  const source = readCode("apps/default/lib/firebase-ai.ts");
  const imports = /from\s+"firebase\/ai"/.test(source);
  const calls = /getGenerativeModel\(/.test(source);
  const modes = /InferenceMode\.(PREFER_ON_DEVICE|PREFER_IN_CLOUD)/.test(source);
  return {
    ok: imports && calls && modes,
    detail: `import=${imports} getGenerativeModel=${calls} inferenceMode=${modes}`,
  };
});

check("No retired TTS model id in the source", true, () => {
  const source = readCode("apps/default/lib/firebase-tts.ts");
  const retired = source.includes("gemini-2.5-flash-preview-tts");
  return {
    ok: !retired,
    detail: retired ? "gemini-2.5-flash-preview-tts is retired — premium voice will silently fall back" : "ok",
  };
});

check("Onboarding path does not reach third-party AI in firebase mode", true, () => {
  const source = readCode("apps/default/app/index.tsx");
  const gated = /if\s*\(\s*isLocalMode\(\)\s*\|\|\s*isFirebaseMode\(\)\s*\)\s*return/.test(source);
  return {
    ok: gated,
    detail: gated ? "generateDailyTransmission is gated" : "onboarding still calls the Anthropic/ElevenLabs action unconditionally",
  };
});

check("Inference panel is mounted at the root", false, () => {
  const layout = read("apps/default/app/_layout.tsx");
  const mounted = /<InferenceLanePanel\s*\/>/.test(layout);
  return { ok: mounted, detail: mounted ? "mounted" : "panel missing from _layout.tsx" };
});

check("Web on-device readiness probes the Prompt API", false, () => {
  const hook = readCode("apps/default/hooks/use-ondevice-readiness.ts");
  const probes = /LanguageModel/.test(hook) && /downloadprogress/.test(hook);
  return {
    ok: probes,
    detail: probes
      ? "probes availability + reports download progress"
      : "web readiness is still hardcoded",
  };
});

// ── Design register census (see docs/convergence-plan.md) ────────────────────

check("Design register violations (repo census)", false, () => {
  const out = execSync("node scripts/verify-design-register.mjs --count", {
    cwd: root,
    encoding: "utf8",
  }).trim();
  const n = Number.parseInt(out, 10);
  return {
    ok: n === 0,
    detail: `${n} violation(s) remaining — npm run verify:design for the census`,
  };
});

// ── Devpost draft completeness ───────────────────────────────────────────────

check("Devpost draft has no unfilled placeholders", false, () => {
  const path = "docs/devpost-submission.md";
  if (!existsSync(join(root, path))) return { ok: false, detail: `${path} missing` };
  const draft = read(path);
  // `‹…›` in the status note is prose ("fill the four placeholders"), not one —
  // only the exact literal is excluded, so real placeholders like `‹https://…›`
  // and `‹https://youtube.com/…›` are honestly reported as unfilled.
  const open = (draft.match(/‹[^›]+›/g) ?? []).filter((m) => m !== "‹…›");
  return {
    ok: open.length === 0,
    detail: open.length === 0 ? "complete" : `fill: ${open.join(", ")}`,
  };
});

// ── Report ───────────────────────────────────────────────────────────────────

const pad = (s, n) => (s.length >= n ? s : s + " ".repeat(n - s.length));
let blockingFailures = 0;

console.log("\n#BuildHybridAI submission readiness\n");
for (const r of results) {
  const mark = r.ok ? "PASS" : r.blocking ? "FAIL" : "WARN";
  if (!r.ok && r.blocking) blockingFailures += 1;
  console.log(`  ${pad(mark, 5)} ${pad(r.name, 52)} ${r.detail}`);
}
console.log(
  `\n${results.filter((r) => r.ok).length}/${results.length} checks pass` +
    (blockingFailures ? ` — ${blockingFailures} blocking failure(s)\n` : "\n"),
);

if (blockingFailures > 0) process.exitCode = 1;
