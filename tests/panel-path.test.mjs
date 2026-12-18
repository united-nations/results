// Panel paths of the Results page (owner, 18 Dec 2026): Area › Office ›
// Programme above a programme or a result, the place in the budget under
// it (Open UN knows only budget sections), and the subprogrammes of the
// 2025 structure that the 2025 annexes report next to the 2027 ones.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const {
  areaPath,
  budgetLine,
  compareUnits,
  earlierStructure,
  officeAreaPath,
  officeOpenedFrom,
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

const area = { id: "story-peace", label: "Peace and security" };
const dppa = {
  id: "dppa",
  code: "DPPA",
  name: "Department of Political Affairs",
};
const section = (number) => ({
  id: `section:${number}`,
  number,
  name: `Section ${number} name`,
});
const programme = {
  key: "dppa:3-sp-2",
  subprogrammeId: "3-sp-2",
  number: 2,
  name: "Electoral assistance",
  entity: dppa,
  section: section("3"),
  part: { number: "II", title: "Political affairs", order: 2 },
};
const officeLevel = { kind: "office", section: "section:3", entity: "dppa" };

test("path of a result or programme: area and office, each a link", () => {
  for (const current of ["result", "programme"]) {
    const steps = areaPath(programme, officeLevel, area, current);
    assert.deepEqual(
      steps.map((step) => [step.area ?? null, step.level]),
      [
        ["story-peace", null],
        [null, officeLevel],
      ],
    );
  }
});

test("path of an office without subprogrammes: area and office", () => {
  const office = {
    key: "osaa:entity",
    name: "Office of the Special Adviser on Africa",
    entity: {
      id: "osaa",
      code: "OSAA",
      name: "Office of the Special Adviser on Africa",
    },
    section: section("11"),
  };
  const steps = areaPath(office, null, area, "result");
  assert.deepEqual(
    steps.map((step) => step.level),
    [null, { kind: "unit", key: "osaa:entity" }],
  );
  assert.equal(areaPath(office, null, area, "programme").at(-1).level, null);
});

test("the place in the budget: part and section open the browser", () => {
  const steps = budgetLine(programme);
  assert.deepEqual(
    steps.map((step) => step.level),
    [
      { kind: "budget", part: "II" },
      { kind: "section", id: "section:3" },
      null,
    ],
  );
  // An office without subprogrammes ends at its section.
  assert.equal(
    budgetLine({ ...programme, subprogrammeId: undefined, number: undefined })
      .length,
    2,
  );
  assert.throws(
    () => budgetLine({ ...programme, section: undefined }),
    /no budget section/,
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

test("area path of an office: the area a link, the office current", () => {
  const steps = officeAreaPath(dppa, area);
  assert.deepEqual(
    steps.map((step) => [step.area ?? null, step.level]),
    [
      ["story-peace", null],
      [null, null],
    ],
  );
});
