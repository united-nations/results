// The noun for each budget entity (src/lib/entity-noun.ts): every entity
// of the budget has one, so the panels never fall back to "office" for a
// department, a mission or a court.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const { entityNoun } = await moduleAt("src/lib/entity-noun.ts");
const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));

test("every budget entity has a noun; names that state one keep it", () => {
  for (const entity of ppb.entities) {
    const noun = entityNoun(entity);
    assert.match(noun, /^[a-z]+( [a-z]+)*$/, entity.id);
    if (/^Department\b/.test(entity.name)) assert.equal(noun, "department");
    if (/^Office\b/.test(entity.name)) assert.equal(noun, "office");
    if (/\bMission\b/.test(entity.name)) assert.equal(noun, "mission");
    if (/^Panel of Experts\b/.test(entity.name)) assert.equal(noun, "panel");
  }
});

test("an entity the rules do not know throws", () => {
  assert.throws(
    () => entityNoun({ id: "new", name: "Something New" }),
    /No noun for entity new/,
  );
});
