// public/data/programme-links-2027.json (scripts/prepare-programme-links.mjs)
// is copied by Mandates and Open UN: it must be made from the data files
// this site shows, so the three sites show the same numbers.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

const links = JSON.parse(
  readFileSync("public/data/programme-links-2027.json", "utf8"),
);
const sha = (path) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");

test("the programme links are made from the current data files", () => {
  const rerun = "run node scripts/prepare-programme-links.mjs";
  assert.equal(
    links.sources.mandates.sha256,
    sha("data/secretariat-mandates-2027.json"),
    rerun,
  );
  assert.equal(
    links.sources.expenditure.dataSha256,
    sha("data/secretariat-expenditure-2025.json"),
    rerun,
  );
  assert.equal(links.sources.results.sha256, sha("data/ppb-2027.json"), rerun);
});

test("every row links to all three sites where it has data", () => {
  const rows = Object.entries(links.rows);
  assert.ok(rows.length > 290);
  for (const [key, row] of rows) {
    assert.match(row.results.href, /^https:\/\/results\.un\.org\//, key);
    for (const scope of row.mandates)
      assert.match(scope.href, /^https:\/\/mandates\.un\.org\//, key);
    if (row.expenditure)
      assert.match(
        row.expenditure.href,
        /^https:\/\/open\.un\.org\/secretariat\/programme-budget\/\?year=2025&stage=expenditure/,
        key,
      );
  }
  const row = links.rows["desa:9-sp-1"];
  assert.equal(row.level, "subprogramme");
  assert.equal(row.number, 1);
  assert.ok(row.mandates[0].count > 0 && row.results.count > 0);
  assert.ok(row.expenditure.amount > 0);
});

test("the indexes point to rows", () => {
  for (const keys of [
    ...Object.values(links.byMandatesRow),
    ...Object.values(links.byOpenNode),
  ])
    for (const key of keys) assert.ok(links.rows[key], key);
});
