// Highlights from 2024 annual reports of UN system organizations, compiled
// by hand by Lennart Klein for impacts.unfck.org (repository
// kleinlennart/un-impacts). Each sentence is mapped to the organization
// card of this site with an explicit table; an unknown name throws.
// Licence: not stated in the source repository (to be confirmed with the
// author before this data is merged); the attribution travels with it.
// Usage: node scripts/prepare-un-impacts.mjs <un-impacts checkout> <revision>
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { buildUnImpacts, impactsFile } from "./lib/un-impacts.mjs";

const [root, rev] = process.argv.slice(2);
if (!root || !rev)
  throw new Error(
    "Usage: node scripts/prepare-un-impacts.mjs <un-impacts checkout> <revision>",
  );
const revision = execFileSync(
  "git",
  ["-C", root, "rev-parse", "--verify", `${rev}^{commit}`],
  { encoding: "utf8" },
).trim();
const text = execFileSync(
  "git",
  ["-C", root, "show", `${revision}:${impactsFile}`],
  { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
);
// The cards, the CEB rows that are part of a card and the organizations
// that left the page (data/system-entities.json).
const snapshot = JSON.parse(readFileSync("data/system-entities.json", "utf8"));
const cards = [
  ...snapshot.entities.map((entity) => entity.code),
  ...Object.keys(snapshot.mergedInto),
  ...snapshot.removed.map((row) => row.code),
];

const output = buildUnImpacts({ text, revision, cards });
writeFileSync(
  "data/un-impacts-2024.json",
  `${JSON.stringify(output, null, 2)}\n`,
);
const byId = new Map(output.records.map((record) => [record.id, record]));
console.log(`${output.records.length} records at ${revision.slice(0, 7)}`);
console.log("Card leads:");
for (const id of output.leads) console.log(`  ${byId.get(id).text}`);
