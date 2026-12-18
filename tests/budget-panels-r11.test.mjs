// Budget panels and data of r11 (10 Dec 2026, owner answers to the budget
// review): the pointer paragraph to the performance measure leaves the
// reading text; "Mandates and background" is imported for the office
// panel; no share line; a subprogramme without a mandate list of its own
// shows its office's list; evaluations stay at the level the budget
// prints them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const mandates = JSON.parse(
  readFileSync("data/secretariat-mandates-2027.json", "utf8"),
);
const read = (path) => readFileSync(path, "utf8");
const { budgetEntities } = await moduleAt("src/lib/programme-budget.ts");
const { paragraphNumberPattern } = await moduleAt("src/lib/budget-text.ts");

const records = ppb.entities.flatMap((entity) =>
  [
    ...entity.overview,
    ...entity.subprogrammes.flatMap((programme) => programme.sections),
  ].flatMap((unit) => [...unit.performance, ...unit.planned]),
);

// The rule of scripts/import-programme-budget.mjs (review R11 M1).
const pointer =
  /^(?:[\dA-Z]+(?:\.[\dIVXA-Z]+)*\.?\s+)?(?:Expected )?progress towards the objective\b/i;
const isPointer = (line) => pointer.test(line) && line.includes("presented in");

test("the pointer paragraph to the performance measure leaves the reading text (908), 2 cross-references stay", () => {
  let dropped = 0;
  const kept = [];
  for (const result of records) {
    // The printed narrative: the source blocks, unchanged.
    const printed = result.blocks
      .filter((block) => block.narrative)
      .map((block) => block.raw.replace(/\t/g, " ").trim());
    const lines = result.narrative.split("\n");
    assert.ok(
      lines.every((line) => line.trim()),
      result.title,
    );
    if (isPointer(printed.at(-1) ?? "")) {
      if (lines.length === printed.length) {
        kept.push(lines.at(-1));
        continue;
      }
      // Exactly the last printed paragraph is gone.
      assert.equal(lines.length, printed.length - 1, result.title);
      dropped += 1;
    } else assert.equal(lines.length, printed.length, result.title);
    for (const line of lines) assert.ok(!isPointer(line), line.slice(0, 80));
  }
  assert.equal(dropped, 908);
  assert.equal(kept.length, 2);
  for (const line of kept) assert.match(line, /\(A\/81\/6 \(Sect\. 16\)\)/);
  // The original stays the printed text (citation and "Show original").
  const sp7 = records.find((result) =>
    result.title.startsWith("Enhanced cooperation between the League of Arab"),
  );
  assert.doesNotMatch(sp7.narrative, /Progress towards the objective/);
  assert.ok(
    sp7.blocks.some(
      (block) =>
        block.narrative && /^3\.I\.100\tProgress towards/.test(block.raw),
    ),
  );
});

test("'Mandates and background' of 97 offices, without paragraph numbers", () => {
  const texts = ppb.mandatesAndBackground;
  const ids = Object.keys(texts);
  assert.equal(ids.length, 97);
  const known = new Set(ppb.entities.map((entity) => entity.id));
  const numberAtStart = new RegExp(`^(?:${paragraphNumberPattern})\\s`, "u");
  for (const id of ids) {
    assert.ok(known.has(id), id);
    for (const part of texts[id]) {
      assert.match(part.symbol, /^A\/81\/6 \(Sect\. /);
      assert.match(part.source, /#page=\d+$/);
      const lines = part.text.split("\n");
      assert.equal(lines.length, part.blocks.length, id);
      for (const line of lines)
        assert.doesNotMatch(line, numberAtStart, `${id}: ${line.slice(0, 40)}`);
      // The printed paragraphs hold the numbers.
      assert.ok(
        part.blocks.some((block) => numberAtStart.test(block.text)),
        id,
      );
    }
  }
  // Not in `entities` (the deliverables mapping hashes them); joined on
  // the site's entities.
  assert.ok(ppb.entities.every((entity) => !entity.mandatesAndBackground));
  const dppa = budgetEntities.find((entity) => entity.id === "dppa");
  assert.match(
    dppa.mandatesAndBackground[0].text,
    /^The Department of Political and Peacebuilding Affairs is responsible for all Secretariat matters/,
  );
  // The overview of a section with several offices stays a section text.
  assert.deepEqual(
    Object.entries(ppb.sectionTexts)
      .filter(([, text]) => text.mandatesAndBackground)
      .map(([section]) => section),
    ["29", "35"],
  );
});

test("a subprogramme without its own mandate list shows its office's list", () => {
  const empty = Object.entries(mandates.subprogrammes).filter(([, scopes]) =>
    scopes.every((scope) => scope.count === 0),
  );
  // 40 since the registry refresh of 18 Dec 2026: three subprogrammes that
  // the budget prints under an earlier name (ODA 4, UN-Habitat 3 and 4)
  // are now listed with no scope of their own.
  assert.equal(empty.length, 40);
  for (const [key] of empty) {
    const office = key.split(":")[0];
    const offices = Object.entries(mandates.entities).filter(([scope]) =>
      scope.endsWith(`:${office}`),
    );
    assert.ok(
      offices.some(([, scopes]) => scopes.some((scope) => scope.count > 0)),
      key,
    );
  }
  assert.equal(mandates.entities["3:dppa"][0].count, 217);
  const panel = read("src/components/variants/n6-stories/ProgrammePanel.tsx");
  assert.match(
    panel,
    /`The budget lists mandates for \$\{acronym\} as a whole`/,
  );
});

test("money: the amount and the Open UN link only, no share (owner, 10 Dec 2026)", () => {
  for (const file of [
    "src/components/variants/n6-stories/ProgrammePanel.tsx",
    "src/components/variants/n6-stories/BudgetPanel.tsx",
    "src/components/variants/n6-stories/model.ts",
  ]) {
    const text = read(file);
    assert.doesNotMatch(text, /sectionShareBase|shareNote|Less than 0\.1%/);
  }
});

test("every text at its level: office texts and evaluations on the office panel", () => {
  const panel = read("src/components/variants/n6-stories/ProgrammePanel.tsx");
  // A subprogramme links to its office; no office text or list on it.
  assert.match(panel, /question="Who runs it\?"/);
  assert.match(panel, /<OfficeEvaluationsPointer/);
  assert.doesNotMatch(panel, /About \$\{acronym\}`\}/);
  const order = [
    "<Facts",
    'question="Selected results"',
    "<OfficeBackground",
    "<Aims",
    'question="Who runs it?"',
    "<OfficeEvaluationsPointer",
  ].map((part) =>
    panel.indexOf(part, panel.indexOf("function ProgrammePanelBody")),
  );
  assert.ok(
    order.every((at) => at > 0),
    String(order),
  );
  assert.deepEqual(
    order,
    order.toSorted((a, b) => a - b),
  );
  const budget = read("src/components/variants/n6-stories/BudgetPanel.tsx");
  const section = budget.slice(
    budget.indexOf("function SectionLevelBody"),
    budget.indexOf("function OfficeLevelBody"),
  );
  // The section panel: only the evaluations printed for a whole fascicle.
  assert.match(section, /<SectionEvaluations/);
  assert.doesNotMatch(section, /<OfficeEvaluations|<OfficeBackground/);
  const office = budget.slice(budget.indexOf("function OfficeLevelBody"));
  assert.match(office, /<OfficeBackground/);
  assert.match(office, /<OfficeEvaluations/);
  const evaluations = read(
    "src/components/variants/n6-stories/Evaluations.tsx",
  );
  assert.match(
    evaluations,
    /`The budget reports evaluations for \$\{office\} as a whole, not for each programme\.`/,
  );
});

test("section panel: its own text first, then its programmes (review M2)", () => {
  const budget = read("src/components/variants/n6-stories/BudgetPanel.tsx");
  const section = budget.slice(
    budget.indexOf("function SectionLevelBody"),
    budget.indexOf("function OfficeLevelBody"),
  );
  assert.ok(
    section.indexOf("<SectionTexts") > 0 &&
      section.indexOf("<SectionTexts") < section.indexOf("<UnitRows"),
  );
  // Section 23/35 texts are open sections with "Read more" (review S5).
  const texts = read("src/components/variants/n6-stories/SectionTexts.tsx");
  assert.match(texts, /<PanelReadMore/);
  assert.doesNotMatch(texts, /<PanelDisclosure/);
});

test("a panel finds the office level among all units of the view (review S9)", async () => {
  const { officeLevelFor } = await moduleAt(
    "src/components/variants/n6-stories/office-level.ts",
  );
  const section = (number) => ({ id: `section:${number}`, number });
  const entity = { id: "ohchr", code: "OHCHR", name: "OHCHR" };
  const component = { key: "ohchr", entity, section: section("23") };
  const programme = {
    key: "ohchr:24-sp-1",
    subprogrammeId: "24-sp-1",
    entity,
    section: section("24"),
  };
  // Seen alone (one area's units), the component looks like the office.
  assert.equal(officeLevelFor(component, [component]), null);
  assert.deepEqual(officeLevelFor(component, [component, programme]), {
    kind: "office",
    section: "section:24",
    entity: "ohchr",
  });
  // The view's panels (result and programme) look among all units.
  const view = read("src/components/variants/n6-stories/View.tsx");
  assert.match(view, /officeLevelFor\(unit, allUnits\)/);
  const budget = read("src/components/variants/n6-stories/BudgetPanel.tsx");
  assert.match(budget, /officeLevelFor\(unit, units\)/);
});
