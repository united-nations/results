import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const data = JSON.parse(read("public/data/secretariat-deliverables-2027.json"));
const evidence = JSON.parse(read("data/secretariat-deliverables-sources.json"));
const snapshot = JSON.parse(read("data/ppb-2027.json"));
const { entities, budgetSections } = snapshot;

// What the deliverables mapping reads of data/ppb-2027.json: the entities
// without their results (performance, planned, origin) and the budget
// sections. python/14-import_secretariat_deliverables.py records the
// sha256 of this projection (mappingProjectionSha256) next to the sha256
// of the whole snapshot it read (mappingSnapshotSha256). A results import
// that changes only results keeps the projection, so the deliverables stay
// bound to it without a mapping run that did not happen (R6).
const resultKeys = new Set(["performance", "planned", "origin"]);
const strip = (value) =>
  Array.isArray(value)
    ? value.map(strip)
    : value && typeof value === "object"
      ? Object.fromEntries(
          Object.entries(value)
            .filter(([key]) => !resultKeys.has(key))
            .map(([key, item]) => [key, strip(item)]),
        )
      : value;
const mappingProjectionSha256 = createHash("sha256")
  .update(JSON.stringify({ entities: strip(entities), budgetSections }))
  .digest("hex");

test("deliverable observations preserve source scopes, periods, missingness and document links", () => {
  assert.equal(
    new Set(data.records.map((item) => item.id)).size,
    data.records.length,
  );
  assert.equal(
    data.records.length,
    evidence.numericLeaves + evidence.narrativeLeaves,
  );
  assert.equal(evidence.retrievedAt, data.retrievedAt);
  assert.match(evidence.mappingSnapshotSha256, /^[0-9a-f]{64}$/);
  assert.equal(evidence.mappingProjectionSha256, mappingProjectionSha256);
  assert.deepEqual(
    [...new Set(data.records.map((item) => item.categoryCode))].sort(),
    ["A", "B", "C", "D", "E"],
  );
  for (const item of data.records) {
    const url = new URL(item.source);
    assert.equal(url.origin, "https://documents.un.org");
    assert.equal(url.searchParams.get("s"), item.symbol);
    assert.equal(
      new Set(
        item.observations.map((entry) => `${entry.year}:${entry.measure}`),
      ).size,
      item.observations.length,
    );
    for (const entry of item.observations) {
      assert.ok(entry.value === null || Number.isFinite(entry.value));
      if (entry.measure === "actual") assert.equal(entry.year, 2025);
    }
    if (item.kind === "narrative") assert.equal(item.observations.length, 0);
    if (item.attribution === "matched-entity") {
      const entity = entities.find((entity) => entity.id === item.entity.id);
      assert.ok(entity);
      assert.equal(item.entity.name, entity.name);
      assert.equal(item.priority, entity.mainPriority || "Other budget units");
    } else assert.ok(item.entity.id.startsWith("source-"));
  }
  // A printed 0 stays 0; a printed "–" is no value (null), never 0. The
  // PDF prints "–" for these two 2025 actuals (A/81/6 (Sect. 3)/Add.3,
  // p. 80; Add.4, p. 32), checked by the coordinator in December 2026.
  for (const item of data.records)
    for (const entry of item.observations) {
      if (entry.raw?.trim() === "0") assert.equal(entry.value, 0, item.id);
      if (entry.raw?.trim() === "–") assert.equal(entry.value, null, item.id);
    }
  for (const [symbol, title] of [
    ["A/81/6 (Sect. 3)/Add.3", "Annual programme of work of the Committee"],
    [
      "A/81/6 (Sect. 3)/Add.4",
      "Communiqué of the Cameroon-Nigeria Mixed Commission",
    ],
  ]) {
    const found = data.records.filter(
      (item) => item.symbol === symbol && item.title === title,
    );
    assert.equal(found.length, 1, title);
    const actual = found[0].observations.find(
      (entry) => entry.year === 2025 && entry.measure === "actual",
    );
    assert.deepEqual([actual.raw, actual.value], ["–", null], title);
  }
  assert.ok(
    data.records.some((item) =>
      item.observations.some((entry) => entry.value === null),
    ),
  );
});

test("human-rights attribution and component distinctions survive the deliverables export", () => {
  const humanRights = data.records.filter(
    (item) => item.symbol === "A/81/6 (Sect. 24)" && item.subprogramme,
  );
  assert.ok(humanRights.length > 100);
  assert.ok(humanRights.every((item) => item.entity.id === "ohchr"));
  const components = data.records.filter(
    (item) => item.sourceLevel === "component",
  );
  // 310 since December 2026: two printed subtotals (29A.27, 29B.16) and two
  // "Administration:" headings (29A.17, 29A.31) are no longer leaves.
  assert.equal(components.length, 310);
  assert.ok(
    components.every(
      (item) =>
        item.component &&
        item.componentNumber &&
        !/^Component\s+\d+[.]?$/i.test(item.component) &&
        item.programme === item.subprogramme.name,
    ),
  );
  assert.ok(
    data.records.some(
      (item) =>
        item.sourceLevel === "programme" &&
        item.programme === "Programme-wide deliverables",
    ),
  );
});

test("deliverables use canonical budget sections and explicit source hierarchy", () => {
  // The mapping reads two datasets of the results export: they must be
  // the snapshot's (the export manifest itself may differ).
  assert.deepEqual(
    evidence.hierarchySource.inputs.map((input) => [input.path, input.sha256]),
    ["document_outline", "results_objectives"].map((name) => [
      `portal-data/ppb/${name}/2027.json`,
      snapshot.hashes[name],
    ]),
  );
  for (const item of data.records) {
    const sectionNumber = /\(Sect\.\s*([0-9]+[A-Z]?)\)/.exec(item.symbol)?.[1];
    assert.equal(item.budgetSection.number, sectionNumber, item.id);
    assert.deepEqual(
      item.budgetSection.programme,
      budgetSections.find((section) => section.section === sectionNumber)
        ?.programme ?? null,
      item.id,
    );
    assert.equal(item.budgetSection.id, `section:${sectionNumber}`, item.id);
    assert.equal(
      item.budgetSection.name,
      budgetSections.find((section) => section.section === sectionNumber).title,
      item.id,
    );
    assert.ok(item.sourceUnitPath, item.id);
    if (item.subprogramme)
      assert.equal(item.programme, item.subprogramme.name, item.id);
    const entity = entities.find((entity) => entity.id === item.entity.id);
    const expectedDetails =
      !!entity &&
      (!item.subprogramme ||
        entity.subprogrammes.some(
          (programme) => programme.id === item.subprogramme.id,
        ));
    assert.equal(item.detailsAvailable, expectedDetails, item.id);
  }
});

test("ESCAP component deliverables retain their subprogramme and descriptive regional owners", () => {
  const components = data.records.filter(
    (item) => item.entity.id === "escap" && item.component,
  );
  assert.equal(components.length, 50);
  assert.ok(
    components.every(
      (item) =>
        item.subprogramme.id === "19-sp-8" &&
        item.subprogramme.name === "Subregional activities for development",
    ),
  );
  assert.deepEqual(
    [...new Set(components.map((item) => item.component))].sort(),
    [
      "Subregional activities for development in East and North-East Asia",
      "Subregional activities for development in North and Central Asia",
      "Subregional activities for development in South and South-West Asia",
      "Subregional activities for development in South-East Asia",
      "Subregional activities for development in the Pacific",
    ].sort(),
  );
});

test("historical UN-Habitat deliverables retain original owners and omit unavailable Details", () => {
  const historical = data.records.filter(
    (item) =>
      item.entity.id === "un-habitat" &&
      [
        "15-sp-1-reduced-spatial-inequality-and-poverty-in-communities-across-the-urban-rural-continuum",
        "15-sp-2-enhanced-shared-prosperity-of-cities-and-regions",
      ].includes(item.subprogramme?.id),
  );
  assert.equal(historical.length, 12);
  assert.ok(
    historical.every(
      (item) =>
        item.detailsAvailable === false &&
        item.sourceUnitPath.includes(item.subprogramme.name),
    ),
  );
  const current = data.records.filter(
    (item) =>
      item.entity.id === "un-habitat" &&
      ["15-sp-1", "15-sp-2"].includes(item.subprogramme?.id),
  );
  assert.ok(current.length > 0);
  assert.ok(
    current.every(
      (item) =>
        item.detailsAvailable &&
        !/Reduced spatial inequality|Enhanced shared prosperity/.test(
          item.subprogramme.name,
        ),
    ),
  );
});

test("uses upstream subcategories while retaining printed variants and categories", () => {
  const narrative = data.records.find((row) =>
    row.description.startsWith("Dat abases and substantive digital materials:"),
  );
  assert.equal(narrative.categoryCode, "D");
  assert.equal(
    narrative.standardizedSubcategory,
    "Databases and substantive digital materials",
  );
  const missions = data.records.filter((row) =>
    row.hierarchy.includes("monitoring and investigating missions"),
  );
  assert.ok(missions.length > 0);
  for (const row of missions)
    assert.equal(
      row.standardizedSubcategory,
      "Fact-finding, monitoring and investigation missions (number of missions)",
    );
  assert.ok(
    data.records.every((row) => Object.hasOwn(row, "standardizedSubcategory")),
  );
});
