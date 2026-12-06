// Highlights from 2024 annual reports of UN system organizations, compiled
// by hand by Lennart Klein for impacts.unfck.org (repository
// kleinlennart/un-impacts). Each sentence is mapped to the organization
// card of this site with an explicit table; an unknown name throws.
// Licence: not stated in the source repository (to be confirmed with the
// author); the attribution travels with the data.
// Usage: node scripts/prepare-un-impacts.mjs [../un-impacts] [revision]
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parseCsv } from "./lib/csv.mjs";
import { nameMap } from "./lib/un-impacts-map.mjs";

const [root = "../un-impacts", rev = "HEAD"] = process.argv.slice(2);
const revision = execFileSync("git", ["-C", root, "rev-parse", rev], {
  encoding: "utf8",
}).trim();
const file = "data/input/impacts.csv";
const text = execFileSync("git", ["-C", root, "show", `${revision}:${file}`], {
  encoding: "utf8",
  maxBuffer: 16 * 1024 * 1024,
});

/** Results card codes (data/system-entities.json). */
const cards = new Set(
  JSON.parse(readFileSync("data/system-entities.json", "utf8")).entities.map(
    (entity) => entity.code,
  ),
);

const expectedRecords = 126;
const rows = parseCsv(text);
assert.deepEqual(
  Object.keys(rows[0]),
  ["id", "entity", "highlight", "impact"],
  "Unexpected columns in impacts.csv",
);
assert.equal(rows.length, expectedRecords, "Record count changed");

const seen = new Set();
const records = rows.map((row) => {
  const id = Number(row.id);
  assert.ok(Number.isInteger(id) && id > 0, `Bad id: ${row.id}`);
  assert.ok(!seen.has(id), `Duplicate id: ${id}`);
  seen.add(id);
  const target = nameMap[row.entity];
  if (!target) throw new Error(`Unmapped entity name: ${row.entity}`);
  if (target.code !== null && !cards.has(target.code))
    throw new Error(`Mapped to an unknown card: ${target.code}`);
  const display = row.impact.trim();
  const highlight = row.highlight.trim();
  assert.ok(display, `Empty sentence: ${id}`);
  assert.ok(
    display.startsWith(highlight),
    `Sentence ${id} does not start with its highlight`,
  );
  return {
    id,
    entity: row.entity,
    code: target.code,
    ...(target.department ? { department: target.department } : {}),
    report: target.report,
    highlight,
    text: display,
    searchText: display
      .replace(/[‐‑]/g, "-")
      .replace(/\s+/g, " ")
      .toLowerCase(),
  };
});
const unused = Object.keys(nameMap).filter(
  (name) => !records.some((record) => record.entity === name),
);
assert.deepEqual(unused, [], `Map names without records: ${unused}`);

const output = {
  title: "UN Impacts",
  site: "https://impacts.unfck.org",
  compiledBy: "Lennart Klein",
  attribution: "Compiled by Lennart Klein, impacts.unfck.org",
  method:
    "Sentences selected and written by hand from the organizations' 2024 annual reports. No page reference per sentence.",
  licence:
    "Not stated in the source repository; to be confirmed with the author.",
  reportYear: 2024,
  source: {
    repository: "kleinlennart/un-impacts",
    file,
    revision,
    url: `https://github.com/kleinlennart/un-impacts/blob/${revision}/${file}`,
    sha256: createHash("sha256").update(text).digest("hex"),
  },
  records: records.sort((a, b) => a.id - b.id),
};
writeFileSync(
  "data/un-impacts-2024.json",
  `${JSON.stringify(output, null, 2)}\n`,
);
const byCode = new Map();
for (const record of records) {
  const key = record.code ?? `(${record.entity})`;
  byCode.set(key, (byCode.get(key) ?? 0) + 1);
}
console.log(`${records.length} records at ${revision.slice(0, 7)}`);
console.log(
  [...byCode]
    .sort((a, b) => b[1] - a[1])
    .map(([code, count]) => `${String(count).padStart(3)}  ${code}`)
    .join("\n"),
);
