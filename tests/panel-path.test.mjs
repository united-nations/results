// Panel paths of the Results page (owner, 21 Dec 2026): one budget path,
// Part › Section › Office › Subprogramme, a one-office section as one
// step and as one panel; and the subprogrammes of the 2025 structure that
// the 2025 annexes report next to the 2027 ones.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const {
  budgetPath,
  canonicalLevel,
  compareUnits,
  resultStep,
  earlierStructure,
  officeOpenedFrom,
  sectionPath,
  subprogrammeLabel,
} = await moduleAt("src/components/variants/n6-stories/office-level.ts");

test("no two subprogrammes of an office in a section have the same label", () => {
  let earlier = 0;
  for (const entity of ppb.entities) {
    const bySection = Map.groupBy(
      entity.subprogrammes,
      (programme) => programme.id.split("-sp-")[0],
    );
    for (const [section, programmes] of bySection) {
      const labels = programmes.map((programme) =>
        subprogrammeLabel({
          key: `${entity.id}:${programme.id}`,
          subprogrammeId: programme.id,
          number: programme.number,
        }),
      );
      assert.equal(
        new Set(labels).size,
        labels.length,
        `${entity.id} in section ${section}: ${labels.join(", ")}`,
      );
      earlier += programmes.filter((programme) =>
        earlierStructure({ subprogrammeId: programme.id }),
      ).length;
    }
  }
  // UN-Habitat 3 and 4 (Section 15), ODA 4 (Section 4).
  assert.equal(earlier, 3);
});

test("the 2025 structure sorts after the 2027 subprogrammes", () => {
  const unit = (subprogrammeId, number, name) => ({
    subprogrammeId,
    number,
    name,
  });
  const units = [
    unit("15-sp-3-strengthened-climate-action", 3, "Strengthened climate"),
    unit("15-sp-4", 4, "Partnerships"),
    unit("15-sp-3", 3, "Knowledge"),
    unit("15-sp-1", 1, "Housing"),
  ];
  assert.deepEqual(
    units.toSorted(compareUnits).map((entry) => entry.subprogrammeId),
    ["15-sp-1", "15-sp-3", "15-sp-4", "15-sp-3-strengthened-climate-action"],
  );
  assert.equal(earlierStructure({ subprogrammeId: undefined }), false);
  assert.throws(
    () => subprogrammeLabel({ key: "x:1-sp-1", subprogrammeId: "1-sp-1" }),
    /no number/,
  );
});

const entity = (id, code) => ({ id, code, name: `${code} full name` });
const habitat = entity("un-habitat", "UN-Habitat");
const dpo = entity("dpo", "DPO");
const icj = entity("icj", "ICJ");
const part = (number) => ({ number, title: `Part ${number} title`, order: 1 });
const unit = (office, sectionNumber, partNumber, sp) => ({
  key: `${office.id}:${sp ? `${sectionNumber}-sp-${sp}` : "entity"}`,
  entity: office,
  subprogrammeId: sp ? `${sectionNumber}-sp-${sp}` : undefined,
  number: sp,
  name: sp ? `Subprogramme ${sp} name` : office.name,
  section: { id: `section:${sectionNumber}`, number: sectionNumber },
  part: part(partNumber),
});
const node = (number, partNumber, offices) => ({
  id: `section:${number}`,
  number,
  name: `Section ${number} name`,
  part: part(partNumber),
  offices: offices.map((units) => ({ entity: units[0].entity, units })),
});
const levels = (steps) => steps.map((step) => [step.label, step.level]);

const habitat15 = unit(habitat, "15", "IV", 1);
const section15 = node("15", "IV", [[habitat15, unit(habitat, "15", "IV", 2)]]);
const habitat23 = unit(habitat, "23", "V");
const section23 = node("23", "V", [[habitat23], [unit(dpo, "23", "V")]]);
const dpo5 = unit(dpo, "5", "II", 2);
const section5 = node("5", "II", [[dpo5], [unit(icj, "5", "II")]]);
const icj7 = unit(icj, "7", "III");
const section7 = node("7", "III", [[icj7]]);
const partIV = { kind: "budget", part: "IV" };

test("one-office section: one step, which opens the office", () => {
  const office = {
    kind: "office",
    section: "section:15",
    entity: "un-habitat",
  };
  assert.deepEqual(
    levels(budgetPath(habitat15, section15, { result: "Result 2" })),
    [
      ["Part IV", partIV],
      ["Section 15 · UN-Habitat", office],
      ["Subprogramme 1 name", { kind: "unit", key: habitat15.key }],
      ["Result 2", null],
    ],
  );
  // The subprogramme step is written out; its number is its title.
  const step = budgetPath(habitat15, section15, { result: "Result 2" }).at(-2);
  assert.equal(step.full, true);
  assert.equal(step.title, "Subprogramme 1");
  // A subprogramme panel: the path ends at itself, by number, plain.
  assert.deepEqual(levels(budgetPath(habitat15, section15, "programme")), [
    ["Part IV", partIV],
    ["Section 15 · UN-Habitat", office],
    ["Subprogramme 1", null],
  ]);
});

test("several offices: Section › Office › Subprogramme", () => {
  assert.deepEqual(levels(budgetPath(dpo5, section5, { result: "Result 2" })), [
    ["Part II", { kind: "budget", part: "II" }],
    ["Section 5", { kind: "section", id: "section:5" }],
    ["DPO", { kind: "office", section: "section:5", entity: "dpo" }],
    ["Subprogramme 2 name", { kind: "unit", key: dpo5.key }],
    ["Result 2", null],
  ]);
});

test("Section 23: the path stays in Section 23, the office is the unit", () => {
  assert.deepEqual(
    levels(budgetPath(habitat23, section23, { result: "Result 2" })),
    [
      ["Part V", { kind: "budget", part: "V" }],
      ["Section 23", { kind: "section", id: "section:23" }],
      ["UN-Habitat", { kind: "unit", key: habitat23.key }],
      ["Result 2", null],
    ],
  );
  assert.equal(
    budgetPath(habitat23, section23, "programme").at(-1).level,
    null,
  );
  assert.throws(
    () => budgetPath(habitat23, section15, { result: "Result 2" }),
    /not in/,
  );
});

test("an office without subprogrammes alone in its section", () => {
  assert.deepEqual(levels(budgetPath(icj7, section7, { result: "Result 2" })), [
    ["Part III", { kind: "budget", part: "III" }],
    ["Section 7 · ICJ", { kind: "unit", key: icj7.key }],
    ["Result 2", null],
  ]);
  assert.deepEqual(levels(budgetPath(icj7, section7, "programme")), [
    ["Part III", { kind: "budget", part: "III" }],
    ["Section 7 · ICJ", null],
  ]);
});

test("office and section panels: the section a link only where it has a panel", () => {
  assert.deepEqual(levels(sectionPath(section5, "office")), [
    ["Part II", { kind: "budget", part: "II" }],
    ["Section 5", { kind: "section", id: "section:5" }],
  ]);
  assert.deepEqual(levels(sectionPath(section15, "office")), [
    ["Part IV", partIV],
    ["Section 15 · UN-Habitat", null],
  ]);
  assert.equal(sectionPath(section5, "section").at(-1).level, null);
});

test("a one-office section opens as its office; other levels as they are", () => {
  const sections = new Map(
    [section15, section23, section5, section7].map((entry) => [
      entry.id,
      entry,
    ]),
  );
  assert.deepEqual(
    canonicalLevel({ kind: "section", id: "section:15" }, sections),
    {
      kind: "office",
      section: "section:15",
      entity: "un-habitat",
    },
  );
  assert.deepEqual(
    canonicalLevel({ kind: "section", id: "section:7" }, sections),
    {
      kind: "unit",
      key: icj7.key,
    },
  );
  const several = { kind: "section", id: "section:5" };
  assert.equal(canonicalLevel(several, sections), several);
  assert.equal(canonicalLevel(partIV, sections), partIV);
  assert.throws(
    () => canonicalLevel({ kind: "section", id: "section:99" }, sections),
    /Unknown budget section/,
  );
});

test("an office panel opened from an area path knows its programme", () => {
  const units = [
    { key: "dppa:3-sp-2", results: [{ id: "r1" }] },
    { key: "dppa:3-sp-4", results: [{ id: "r2" }] },
  ];
  assert.equal(
    officeOpenedFrom({ kind: "unit", key: "dppa:3-sp-4" }, units),
    units[1],
  );
  assert.equal(officeOpenedFrom({ kind: "result", id: "r1" }, units), units[0]);
  // From the budget browser, a link, or another office's programme: none.
  assert.equal(
    officeOpenedFrom({ kind: "section", id: "section:3" }, units),
    null,
  );
  assert.equal(officeOpenedFrom(undefined, units), null);
  assert.equal(
    officeOpenedFrom({ kind: "unit", key: "osaa:entity" }, units),
    null,
  );
});

test("the result step: its printed number, else what it is", () => {
  const result = (label, kind) => ({ reference: { label }, kind });
  assert.equal(resultStep(result("Result 3", "planned"), 2027), "Result 3");
  assert.equal(
    resultStep(result("Result 1", "performance"), 2027),
    "Result 1 (2025)",
  );
  assert.equal(
    resultStep(result(undefined, "performance"), 2027),
    "Performance in 2025",
  );
  assert.equal(
    resultStep(result(undefined, "planned"), 2027),
    "Planned result",
  );
});
