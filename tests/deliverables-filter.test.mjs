// The deliverables filter (plan §3.8): several offices or budget parts in
// `by`, in the key form of the results filter; an old link with one bare
// office id still works.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const K = await moduleAt(
  "src/components/deliverable-variants/shared/budget-keys.ts",
);
const data = JSON.parse(
  readFileSync("public/data/secretariat-deliverables-2027.json", "utf8"),
);
const { budgetSections } = JSON.parse(
  readFileSync("data/ppb-2027.json", "utf8"),
);
const parts = new Map(
  budgetSections.map((entry) => [entry.section, entry.part.number]),
);

test("a line falls under its part, section, office and subprogramme", () => {
  const line = data.records.find(
    (item) => item.entity.id === "un-ohrlls" && item.subprogramme,
  );
  assert.ok(line);
  assert.deepEqual(K.budgetKeys(line, parts), [
    `part:${parts.get(line.budgetSection.number)}`,
    `section:${line.budgetSection.number}`,
    "entity:un-ohrlls",
    `programme:un-ohrlls:${line.subprogramme.id}`,
  ]);
  assert.equal(K.subprogrammeNumber(line.subprogramme.id), "1");
  // Every line has a section with a part.
  for (const item of data.records)
    assert.ok(parts.has(item.budgetSection.number), item.id);
});

test("`by` reads old and new links", () => {
  const read = (search) => K.readOffices(new URLSearchParams(search));
  // The old single value, with or without "entity:".
  assert.deepEqual(read("by=dppa"), ["entity:dppa"]);
  assert.deepEqual(read("by=entity:DPPA"), ["entity:dppa"]);
  // Several, in the form of the results filter.
  assert.deepEqual(read("by=entity:dppa&by=section:29A&by=section:29A"), [
    "entity:dppa",
    "section:29A",
  ]);
  assert.deepEqual(read(""), []);
});
