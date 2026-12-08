import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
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
  const candidates = [
    process.env.APP_ROOT_FOR_TEST,
    join(root, "..", "ordenz-readme-offline-wt"),
    join(root, "..", "Ordernest-pos-AI"),
  ].filter(Boolean);
  const appRoot = candidates.find((p) => fs.existsSync(join(p, "server/public/js/plan-prices.js")));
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