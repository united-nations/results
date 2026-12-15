// Results from the 2025 annual reports: merges the verified extraction
// files (one per organization) into data/system-results-2025.json. Throws
// on a file that is not pass "verify", an unknown organization or an
// unmapped period; keeps only results with reviewed: true.
// Usage: node scripts/prepare-system-results-2025.mjs [data/sources/system-results-2025]
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildSystemResults2025 } from "./lib/system-results-2025.mjs";

const [directory = "data/sources/system-results-2025"] = process.argv.slice(2);
const files = readdirSync(directory)
  .filter((name) => name.endsWith(".json"))
  .sort()
  .map((name) => ({
    name,
    text: readFileSync(`${directory}/${name}`, "utf8"),
  }));
// The cards, the CEB rows that are part of a card and the organizations
// that left the page (data/system-entities.json).
const snapshot = JSON.parse(readFileSync("data/system-entities.json", "utf8"));
const cards = [
  ...snapshot.entities.map((entity) => entity.code),
  ...Object.keys(snapshot.mergedInto),
  ...snapshot.removed.map((row) => row.code),
];
const output = buildSystemResults2025({ files, cards, directory });
writeFileSync(
  "data/system-results-2025.json",
  `${JSON.stringify(output, null, 2)}\n`,
);
const counts = new Map();
for (const result of output.results)
  counts.set(result.code, (counts.get(result.code) ?? 0) + 1);
console.log(
  `${output.results.length} results from ${output.sources.length} organizations`,
);
for (const [code, count] of counts)
  console.log(`${String(count).padStart(4)}  ${code}`);
