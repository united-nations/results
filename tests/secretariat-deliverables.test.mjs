import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url));
const data = JSON.parse(read("public/data/secretariat-deliverables-2027.json"));
const evidence = JSON.parse(read("data/secretariat-deliverables-sources.json"));
const snapshot = JSON.parse(read("data/ppb-2027.json"));
const { entities, budgetSections } = snapshot;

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
  assert.equal(
    evidence.mappingSnapshotSha256,
    createHash("sha256").update(read("data/ppb-2027.json")).digest("hex"),
  );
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
  assert.ok(
    data.records.some((item) =>
      item.observations.some((entry) => entry.value === 0),
    ),
  );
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
  assert.equal(components.length, 314);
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
  assert.equal(
    evidence.hierarchySource.manifestSha256,
    snapshot.hashes.results_export_manifest,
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
