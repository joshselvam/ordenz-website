import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { cpSync, readFileSync, writeFileSync, rmSync } from "node:fs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const appCheckoutCandidates = [
  process.env.APP_ROOT_FOR_TEST,
  join(root, "..", "ordenz-review-1abc710-wt"),
  join(root, "..", "ordenz-app-1abc710-ref-wt"),
  join(root, "..", "ordenz-readme-offline-wt"),
  join(root, "..", "Ordernest-pos-AI"),
].filter(Boolean);
const findAppRoot = () => appCheckoutCandidates.find((p) => fs.existsSync(join(p, "server/public/js/plan-prices.js")));
const read = (p) => fs.readFileSync(join(root, p), "utf8");

test("align-check.mjs reads APP_ROOT from the environment", () => {
  assert.match(read("scripts/align-check.mjs"), /process\.env\.APP_ROOT/);
});

test("website-test.yml still runs align-check when the sibling app exists", () => {
  const yml = read(".github/workflows/website-test.yml");
  assert.match(yml, /align-check\.mjs/);
});

test("align-check exits 2 and mentions APP_ROOT when the app checkout is missing", () => {
  const fake = join(tmpdir(), `ordenz-align-missing-${process.pid}-${Date.now()}`);
  const r = spawnSync(process.execPath, ["scripts/align-check.mjs"], {
    cwd: root,
    env: { ...process.env, APP_ROOT: fake },
    encoding: "utf8",
  });
  assert.equal(r.status, 2);
  assert.match(r.stderr + r.stdout, /APP_ROOT/i);
});

test("align-check against a real app checkout prints No mismatches or MISMATCHES", (t) => {
  const appRoot = findAppRoot();
  if (!appRoot) return t.skip("no app checkout with server/public/js/plan-prices.js");
  const r = spawnSync(process.execPath, ["scripts/align-check.mjs"], {
    cwd: root,
    env: { ...process.env, APP_ROOT: appRoot },
    encoding: "utf8",
  });
  assert.ok(r.status === 0 || r.status === 1, `unexpected exit ${r.status}: ${r.stderr}`);
  const out = `${r.stdout}${r.stderr}`;
  assert.match(out, /No mismatches|MISMATCHES/);
});

test("align-check C5 flags Starter Grab & Go copy when app grabGo is off on Starter", (t) => {
  const base = findAppRoot();
  if (!base) return t.skip("no app checkout with server/public/js/plan-prices.js");
  const fake = join(tmpdir(), `ordenz-align-grabgo-off-${process.pid}-${Date.now()}`);
  cpSync(base, fake, { recursive: true });
  t.after(() => {
    try {
      rmSync(fake, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  });
  const patchGrabGoOff = (rel, re) => {
    const file = join(fake, rel);
    writeFileSync(file, readFileSync(file, "utf8").replace(re, "$1false"));
  };
  patchGrabGoOff("server/public/js/plan-tiers.js", /(starter:\s*\{[^}]*grabGo:\s*)true/);
  patchGrabGoOff("server/src/modules.js", /(starter:\s*\{[^}]*grabGo:\s*)true/);
  const r = spawnSync(process.execPath, ["scripts/align-check.mjs"], {
    cwd: root,
    env: { ...process.env, APP_ROOT: fake },
    encoding: "utf8",
  });
  assert.equal(r.status, 1);
  assert.match(r.stdout + r.stderr, /C5 app keeps Grab & Go off Starter/);
});

test("align-check P1 flags plan-tiers vs modules starter.grabGo disagreement", (t) => {
  const base = findAppRoot();
  if (!base) return t.skip("no app checkout with server/public/js/plan-prices.js");
  const fake = join(tmpdir(), `ordenz-align-grabgo-drift-${process.pid}-${Date.now()}`);
  cpSync(base, fake, { recursive: true });
  t.after(() => {
    try {
      rmSync(fake, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  });
  // Manufacture a disagreement whatever the current baseline: set modules.js
  // starter.grabGo to the OPPOSITE of plan-tiers.js. (The old test flipped
  // true->false, which became a no-op once Grab & Go moved off Starter and both
  // files settled on false — so no disagreement was produced and the detector
  // never fired. Deriving the opposite keeps this self-test valid either way.)
  const tiersFile = join(fake, "server/public/js/plan-tiers.js");
  const tiersGg = (/starter:\s*\{[^}]*grabGo:\s*(true|false)/.exec(
    readFileSync(tiersFile, "utf8"),
  ) || [])[1];
  assert.ok(tiersGg === "true" || tiersGg === "false", "read plan-tiers.js starter.grabGo");
  const opposite = tiersGg === "true" ? "false" : "true";
  const modulesFile = join(fake, "server/src/modules.js");
  const patchedModules = readFileSync(modulesFile, "utf8").replace(
    /(starter:\s*\{[^}]*grabGo:\s*)(true|false)/,
    `$1${opposite}`,
  );
  assert.match(patchedModules, new RegExp(`starter:\\s*\\{[^}]*grabGo:\\s*${opposite}`),
    "modules.js starter.grabGo was patched to disagree with plan-tiers.js");
  writeFileSync(modulesFile, patchedModules);
  const r = spawnSync(process.execPath, ["scripts/align-check.mjs"], {
    cwd: root,
    env: { ...process.env, APP_ROOT: fake },
    encoding: "utf8",
  });
  assert.equal(r.status, 1);
  assert.match(r.stdout + r.stderr, /starter\.grabGo.*disagrees with modules\.js/);
});