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
      assert.equal(facet.results, facet.achieved + facet.newForBudgetYear);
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

test("the programme page counts what the results page counts (D1, Section 23 under its office)", async () => {
  const { moduleAt } = await import("./moduleAt.mjs");
  const { indexedBudgetResults } = await moduleAt(
    "src/lib/budget-result-index.ts",
  );
  const { resultAchievement } = await moduleAt("src/lib/result-highlight.ts");
  const { secretariatResultCounts, isAchieved } = await moduleAt(
    "src/lib/result-counts.ts",
  );
  // The rows as the results page builds them (the fields the counts read).
  const rows = [...indexedBudgetResults.values()].flat().map((entry) => {
    const achievement = resultAchievement(entry.result, results.edition);
    return {
      id: entry.reference.id,
      reference: { entity: entry.reference.entity },
      priority: "any",
      ...(achievement ? { achievement } : {}),
    };
  });
  const shared = secretariatResultCounts(rows);
  const facets = Object.values(backbone.entities)
    .map((entity) => entity.facets.results)
    .filter(Boolean);
  // In total.
  const sum = (key) => facets.reduce((total, facet) => total + facet[key], 0);
  assert.equal(sum("results"), shared.results);
  assert.equal(sum("achieved"), shared.achieved);
  assert.equal(sum("results"), 951);
  assert.equal(sum("achieved"), 925);
  // Per office.
  const byEntity = Map.groupBy(rows, (row) => row.reference.entity);
  for (const facet of facets) {
    const own = byEntity.get(facet.entityId) ?? [];
    const counts = secretariatResultCounts(own);
    assert.equal(facet.results, counts.results, facet.entityId);
    assert.equal(facet.achieved, counts.achieved, facet.entityId);
  }
  for (const [entity, own] of byEntity)
    assert.ok(
      facets.some((facet) => facet.entityId === entity && own.length),
      `no programme page record counts the results of ${entity}`,
    );
  // Section 23: no results under the two budget units.
  for (const facet of facets)
    if (/advisory-services$/.test(facet.entityId))
      assert.equal(facet.results, 0, facet.entityId);
  // Each example tag says what the card status says.
  const row = new Map(rows.map((entry) => [entry.id, entry]));
  const records = [
    ...Object.values(backbone.entities),
    ...Object.values(backbone.subprogrammes),
  ];
  for (const record of records)
    for (const example of record.facets.results?.examples ?? []) {
      assert.equal(
        example.achieved,
        isAchieved(row.get(example.id)),
        example.title,
      );
      assert.equal(
        example.year,
        example.achieved ? results.edition - 2 : results.edition,
      );
    }
});
