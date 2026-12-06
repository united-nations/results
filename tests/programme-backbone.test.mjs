import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const bytes = read("data/programme-backbone.json");
const backbone = JSON.parse(bytes);
const index = JSON.parse(read("data/programme-backbone-results-index.json"));
const results = JSON.parse(read("data/ppb-2027.json"));

test("the sidecar holds the digest of the snapshot", () => {
  const [digest, name] = read("data/programme-backbone.json.sha256")
    .toString()
    .trim()
    .split(/\s+/);
  assert.equal(name, "programme-backbone.json");
  assert.equal(createHash("sha256").update(bytes).digest("hex"), digest);
});

test("keys are upper-case entity codes and <section>-<number>", () => {
  assert.equal(backbone.edition, results.edition);
  for (const [key, entity] of Object.entries(backbone.entities)) {
    assert.equal(key, entity.key);
    assert.equal(key, entity.code.toUpperCase());
    for (const sp of entity.subprogrammes)
      assert.equal(backbone.subprogrammes[sp].entity, key);
  }
  for (const [key, record] of Object.entries(backbone.subprogrammes)) {
    assert.equal(key, `${record.entity}:${record.sp}`);
    assert.match(record.sp, /^\d+[A-Z]?-\d+(-[a-z0-9-]+)?$/);
    assert.ok(record.sp.startsWith(`${record.section}-${record.number}`));
    assert.ok(backbone.entities[record.entity].subprogrammes.includes(key));
  }
  for (const [pair, keys] of Object.entries(backbone.bySectionNumber)) {
    assert.ok(keys.length > 1);
    for (const key of keys)
      assert.ok(backbone.subprogrammes[key].sp.startsWith(pair));
  }
});

test("facets keep their datasets apart and are complete", () => {
  const records = [
    ...Object.values(backbone.entities),
    ...Object.values(backbone.subprogrammes),
  ];
  for (const record of records) {
    const { mandates, resources, results: facet } = record.facets;
    assert.deepEqual(Object.keys(record.facets).sort(), [
      "mandates",
      "resources",
      "results",
    ]);
    if (mandates) {
      // A check of the extract, not a figure shown on the page.
      const bodies = Object.values(mandates.byBody).reduce((a, b) => a + b);
      assert.equal(bodies, mandates.count);
      assert.ok(mandates.examples.length <= 5);
      assert.ok(["subprogramme", "entity"].includes(mandates.scope));
    }
    if (resources) {
      assert.ok(resources.lines.length >= 1);
      for (const line of resources.lines) {
        assert.ok(line.nodeIds.includes(line.nodeId));
        assert.equal("total" in line, false);
        if (resources.lines.length > 1) assert.ok(line.label);
      }
    }
    if (facet) {
      assert.equal(facet.results, facet.achieved + facet.planned);
      assert.ok(facet.examples.length <= 4);
    }
  }
});

test("every Results subprogramme has a record with its results", () => {
  for (const entity of results.entities)
    for (const programme of entity.subprogrammes) {
      const hit = index[`${entity.id}:${programme.id}`];
      assert.ok(hit, `${entity.id}:${programme.id}`);
      const record = backbone.subprogrammes[`${hit.entity}:${hit.sp}`];
      assert.equal(record.facets.results.programmeId, programme.id);
    }
  for (const [id, hit] of Object.entries(index))
    assert.ok(
      hit.sp
        ? backbone.subprogrammes[`${hit.entity}:${hit.sp}`]
        : backbone.entities[hit.entity],
      id,
    );
});

test("each listed result has its id on Results; programme links open a unit", async () => {
  const { moduleAt } = await import("./moduleAt.mjs");
  const { indexedBudgetResults } = await moduleAt(
    "src/lib/budget-result-index.ts",
  );
  const { programmeUnitKey } = await moduleAt("src/lib/secretariat-context.ts");
  const { backboneLinks } = await moduleAt(
    "src/components/look/programme-backbone.ts",
  );
  const entries = [...indexedBudgetResults.values()].flat();
  const ids = new Set(entries.map((entry) => entry.reference.id));
  const units = new Set(entries.map((entry) => programmeUnitKey(entry)));
  const links = backboneLinks({ mandates: "M", open: "O", results: "" });
  const records = [
    ...Object.values(backbone.entities),
    ...Object.values(backbone.subprogrammes),
  ];
  let examples = 0;
  for (const record of records) {
    const facet = record.facets.results;
    if (!facet) continue;
    for (const example of facet.examples) {
      examples += 1;
      assert.ok(ids.has(example.id), `${record.key}: ${example.title}`);
      assert.equal(
        links.result(example),
        `/secretariat/results/?result=${example.id}`,
      );
    }
    const href = new URL(links.results(facet), "http://x");
    const programme = href.searchParams.get("programme");
    if (programme)
      assert.ok(units.has(programme), `${record.key}: ${programme}`);
    else assert.match(href.searchParams.get("by"), /^(entity|programme):/);
  }
  assert.ok(examples > 500);
});
