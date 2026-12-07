// One command for the PPB 2027 results import (data/ppb-2027.json), then
// the OICT tag match and the programme backbone that depend on it.
//
// Usage (from any directory):
//   node scripts/import-ppb-2027.mjs <results export directory>
//        [--open-un <secretariat-overview-2025.json>]
//
// <results export directory> holds manifest.json, portal-data/,
// entity-overlay-2027.json and chart-annotations-2027.json (a
// results-only export of Programme Budget Data).
//
// Open UN inputs are pinned (R11): each file is read with `git show
// <commit>:<path>` from the Open UN repository next to this one (../open;
// its working tree may hold newer, unrelated changes), and its sha256
// must equal the pinned value.
// - The overview (third importer input): commit a015dd2. --open-un uses
//   another file; its checksum is then only recorded.
// - The programme backbone inputs: commit 3916367 (branch
//   redesign/across-sites of Open UN). Result ids (?result=<id>) are
//   hashes of the result records, so scripts/prepare-programme-backbone.mjs
//   runs again, on these pinned files.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const openRepo = resolve(repoRoot, "../open");
const overviewPin = {
  commit: "a015dd2",
  path: "public/data/secretariat-overview-2025.json",
  sha256: "96d5c41c861338784451a0cca23b5eb3b2c30b9c381d21b9b07cf4c379896548",
};
// The files prepare-programme-backbone.mjs reads from Open UN; the three
// data files are recorded in data/programme-backbone.json `sources`.
const backboneCommit = "391636734722d78a3fb6618c9552f78e16238503";
const backbonePins = {
  "public/data/budget-ppb-proposed-2027.json":
    "9c0a47b6eeac2e9a839926c271788155f36b6b82ddecb33acc0e7c7d6432e2b5",
  "public/data/budget-ppb-expenditure-2025.json":
    "d55341e8c6a6486e8e96e817831da7e15e0df2ede71efb9952e70e5983392d54",
  "src/data/sister-programmes-2027.json":
    "ea82517490dfe75f70a4a731cfcd8ff023cf6fe8e3fab869b1363752b776a1ad",
  "src/components/zoom-treemap/PpbPanel.tsx":
    "89d3d66032fbf2b7f1ead942aaae51dbeb24507ccae6f33edd789d0970136a65",
};

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  if (index < 0) return undefined;
  const value = args[index + 1];
  assert(value, `${name} needs a value`);
  args.splice(index, 2);
  return value;
};
const openUn = option("--open-un");
const [exportDir] = args;
if (!exportDir || args.length !== 1)
  throw new Error(
    "Usage: node scripts/import-ppb-2027.mjs <results export directory> [--open-un <file>]",
  );
const root = resolve(exportDir);
const run = (script, scriptArgs) =>
  execFileSync(process.execPath, [join(repoRoot, script), ...scriptArgs], {
    stdio: "inherit",
    cwd: repoRoot,
  });
/** A file of Open UN at a commit; its sha256 must be the pinned one. */
function pinned(commit, path, sha256) {
  const bytes = execFileSync(
    "git",
    ["-C", openRepo, "show", `${commit}:${path}`],
    { maxBuffer: 256 * 1024 * 1024 },
  );
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    sha256,
    `${openRepo} ${commit}:${path} is not the pinned file`,
  );
  return bytes;
}

const temp = mkdtempSync(join(tmpdir(), "ppb-2027-import-"));
try {
  let overview = openUn && resolve(openUn);
  if (!overview) {
    overview = join(temp, "secretariat-overview-2025.json");
    writeFileSync(
      overview,
      pinned(overviewPin.commit, overviewPin.path, overviewPin.sha256),
    );
  }
  const backboneOpen = join(temp, "open");
  for (const [path, sha256] of Object.entries(backbonePins)) {
    mkdirSync(dirname(join(backboneOpen, path)), { recursive: true });
    writeFileSync(
      join(backboneOpen, path),
      pinned(backboneCommit, path, sha256),
    );
  }
  run("scripts/import-programme-budget.mjs", [
    join(root, "portal-data"),
    join(root, "entity-overlay-2027.json"),
    overview,
    join(root, "chart-annotations-2027.json"),
  ]);
  run("scripts/match-oict-results.mjs", []);
  run("scripts/prepare-programme-backbone.mjs", ["--open", backboneOpen]);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
