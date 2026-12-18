// The programmes each area of work shows first (data/lead-programmes-2027.json):
// every entry names a programme, or an office without subprogrammes, that the
// budget data has under that area, so a renamed programme fails here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) =>
  JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
const lead = read("data/lead-programmes-2027.json");
const ppb = read("data/ppb-2027.json");

test("every lead programme exists in its area of work", () => {
  for (const [area, entries] of Object.entries(lead.areas)) {
    assert.ok(
      ppb.priorities.some((p) => (p.name ?? p) === area) ||
        ppb.entities.some((e) => e.mainPriority === area),
      `unknown area ${area}`,
    );
    for (const [code, name] of entries) {
      const entity = ppb.entities.find(
        (e) => e.code === code && e.mainPriority === area,
      );
      assert.ok(entity, `${area}: no office ${code}`);
      if (name === null)
        assert.equal(
          entity.subprogrammes?.length ?? 0,
          0,
          `${code} has subprogrammes`,
        );
      else
        assert.ok(
          entity.subprogrammes.some((s) => s.name === name),
          `${code}: no programme "${name}"`,
        );
    }
  }
});
