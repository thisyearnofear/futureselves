#!/usr/bin/env node
/**
 * verify-design-register.mjs — the lintable part of docs/design.md, enforced.
 *
 * The stylecard already forbids these patterns in prose ("never fontWeight
 * 900", "no new rgba(255,255,255,…) literals", "the primary button is the only
 * special material", no emoji-as-iconography). What it could not do is stop
 * the next violation. This script can. See docs/convergence-plan.md Phase 0.
 *
 * Two modes:
 *
 *   node scripts/verify-design-register.mjs           census — repo-wide count
 *                                                     per rule per file;
 *                                                     exits 0 (or 1 with --fail)
 *   node scripts/verify-design-register.mjs --staged  ratchet — checks staged
 *                                                     blobs (git show :file)
 *                                                     and exits 1 on any
 *                                                     error-severity violation.
 *                                                     Wired into
 *                                                     .githooks/pre-commit.
 *   --count                                           prints only the total
 *                                                     (for other scripts).
 *
 * The ratchet shape is deliberate: existing violations never block a commit,
 * but a file you touch must be cleaned to be committed — remaining passes are
 * forced to be small.
 */

import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

const SCAN_DIRS = ["apps/default/components", "apps/default/app"];
const SCAN_EXT = /\.(ts|tsx)$/;

// ── Allowlists: each entry is a known, accepted deviation ────────────────────
// Removing a deviation means removing its entry. Add nothing here without a
// comment saying why the deviation is legitimate.

/** Non-background gradients allowed only in these files (§ Materials: the
 *  primary button is "the only special material"). */
const GRADIENT_EXEMPT = new Set([
  "apps/default/components/ui/primary-button.tsx", // the one special material
  "apps/default/components/transmission-player.tsx", // letter aura — pending convergence
  "apps/default/components/transmission-share-card.tsx", // share image material
  "apps/default/components/player-card.tsx", // football surface — pending convergence
]);

/** Emoji-range characters allowed in these files only. */
const EMOJI_EXEMPT = new Set([
  "apps/default/app/landing.tsx", // alchemical glyphs (✶✺✦…) are the art direction
  "apps/default/components/cold-start-progress.tsx", // model-lane icons
  "apps/default/components/architecture-diagram.tsx", // diagram iconography
  "apps/default/components/transmission-player.tsx", // 🖥/☁ lane labels (craft pass 1)
]);

/** The one background gradient every screen may use. */
const APP_BG = new Set(["#080a17", "#11162b", "#21172d"]);

// ── Helpers ──────────────────────────────────────────────────────────────────

function stripComments(source) {
  return source
    // Blank out block comments char-for-char except newlines, so reported
    // line numbers still match the file on disk.
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .split("\n")
    .map((line) => line.replace(/\/\/.*$/, ""))
    .join("\n");
}

/** [{ line, text }] for every match of re (global) in code. */
function findLines(code, re) {
  const lines = code.split("\n");
  const out = [];
  lines.forEach((text, i) => {
    re.lastIndex = 0;
    if (re.test(text)) out.push({ line: i + 1, text: text.trim() });
  });
  return out;
}

const COLOR_LITERAL = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g;

/** LinearGradient `colors={[ … ]}` literals containing a color outside APP_BG. */
function findAccentGradients(code) {
  const out = [];
  const lines = code.split("\n");
  lines.forEach((text, i) => {
    for (const m of text.matchAll(/colors=\{\s*\[([^\]]*)\]/g)) {
      const entries = m[1].match(COLOR_LITERAL) ?? [];
      const foreign = entries.filter((c) => !APP_BG.has(c.toLowerCase()));
      if (foreign.length > 0) {
        out.push({ line: i + 1, text: `colors: ${foreign.join(", ")}` });
      }
    }
  });
  return out;
}

// ── Rules ────────────────────────────────────────────────────────────────────
// severity "error" fails --staged mode; "warn" is census-only for now.

const RULES = [
  {
    id: "font-weight",
    severity: "error",
    name: 'fontWeight "800"/"900" (spec caps UI at 600–700; display serif is 400)',
    test: (code) => findLines(code, /fontWeight\s*:\s*["']?(800|900)["']?\b/),
  },
  {
    id: "raw-rgba",
    severity: "error",
    name: "raw rgba(255,255,255/0,0,0) literal — use COLORS/HAIRLINE from design-tokens",
    test: (code) =>
      findLines(
        code,
        /rgba\(\s*(255\s*,\s*255\s*,\s*255|0\s*,\s*0\s*,\s*0)\s*,/,
      ),
  },
  {
    id: "accent-gradient",
    severity: "error",
    name: "accent gradient — only the app background and the primary button get gradients",
    test: (code, path) =>
      GRADIENT_EXEMPT.has(path) ? [] : findAccentGradients(code),
  },
  {
    id: "emoji",
    severity: "error",
    name: "emoji-range character in UI source",
    test: (code, path) =>
      EMOJI_EXEMPT.has(path)
        ? []
        : findLines(
            code,
            /[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{2B00}-\u{2BFF}]/u,
          ),
  },
  {
    id: "alert-chrome",
    severity: "warn",
    name: "Alert.alert / window.prompt — cold-register chrome (fix in-register)",
    test: (code) =>
      findLines(code, /Alert\.alert|window\.(?:prompt|alert|confirm)/),
  },
];

// ── File collection ──────────────────────────────────────────────────────────

function walk(dir) {
  const abs = join(root, dir);
  if (!existsSync(abs)) return [];
  const out = [];
  for (const entry of readdirSync(abs)) {
    const p = join(abs, entry);
    const rel = join(dir, entry);
    if (statSync(p).isDirectory()) out.push(...walk(rel));
    else if (SCAN_EXT.test(entry)) out.push(rel);
  }
  return out;
}

function repoFiles() {
  return SCAN_DIRS.flatMap(walk).sort();
}

function stagedFiles() {
  const names = execSync("git diff --cached --name-only --diff-filter=ACMR", {
    cwd: root,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  return names.filter((n) => SCAN_DIRS.some((d) => n.startsWith(d)) && SCAN_EXT.test(n));
}

function readStaged(path) {
  return execSync(`git show :${JSON.stringify(path)}`, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
  });
}

// ── Run ──────────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const staged = args.includes("--staged");
const countOnly = args.includes("--count");
const fail = args.includes("--fail");

const files = staged ? stagedFiles() : repoFiles();

// violations: Map<ruleId, Map<path, hits[]>>
const violations = new Map(RULES.map((r) => [r.id, new Map()]));
let errorCount = 0;
let warnCount = 0;

for (const path of files) {
  let source;
  try {
    source = staged ? readStaged(path) : readFileSync(join(root, path), "utf8");
  } catch {
    continue; // staged blob vanished (renamed mid-commit) — nothing to check
  }
  const code = stripComments(source);
  for (const rule of RULES) {
    const hits = rule.test(code, path);
    if (hits.length > 0) {
      violations.get(rule.id).set(path, hits);
      if (rule.severity === "error") errorCount += hits.length;
      else warnCount += hits.length;
    }
  }
}

if (countOnly) {
  console.log(errorCount + warnCount);
  process.exit(0);
}

const pad = (s, n) => (s.length >= n ? s : s + " ".repeat(n - s.length));

console.log(
  staged
    ? "\nDesign register — staged-file ratchet (docs/design.md)\n"
    : "\nDesign register — repo census (docs/design.md)\n",
);

for (const rule of RULES) {
  const byFile = violations.get(rule.id);
  const total = [...byFile.values()].reduce((n, h) => n + h.length, 0);
  const mark = total === 0 ? "PASS" : rule.severity === "error" ? "FAIL" : "WARN";
  console.log(`  ${pad(mark, 5)} ${pad(rule.name, 78)} ${total || ""}`);
  if (!countOnly && total > 0) {
    for (const [path, hits] of [...byFile.entries()].sort()) {
      const shown = hits.slice(0, 3);
      const more = hits.length > shown.length ? ` (+${hits.length - shown.length} more)` : "";
      console.log(
        `        ${path}:${shown.map((h) => h.line).join(",")}${more}`,
      );
    }
  }
}

console.log(
  `\n${errorCount} blocking violation(s), ${warnCount} warning(s)` +
    ` across ${files.length} file(s) scanned\n`,
);

if (staged && errorCount > 0) {
  console.log(
    "pre-commit: staged files violate the design register.\n" +
      "  A file you touch must be cleaned to be committed (docs/convergence-plan.md).\n" +
      "  Census of what's left repo-wide: npm run verify:design\n",
  );
}

if ((staged || fail) && errorCount > 0) process.exitCode = 1;
