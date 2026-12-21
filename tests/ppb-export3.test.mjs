// What export 3 of the PPB extractor adds (owner decisions of December
// 2026): the printed note on Figure 17.II, the value axis of each series,
// the Victims' Rights Advocate as its own office, the implementing office
// of each Section 23 result, stable result ids with aliases for old links,
// and the "Evaluation activities" of each fascicle.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const units = ppb.entities.flatMap((entity) =>
  [
    ...entity.overview,
    ...entity.subprogrammes.flatMap((programme) => programme.sections),
  ].map((unit) => ({ entity, unit })),
);
const records = units.flatMap(({ entity, unit }) =>
  ["performance", "planned"].flatMap((kind) =>
    unit[kind].map((result) => ({ entity, unit, kind, result })),
  ),
);
const figures = records.flatMap(({ result }) => result.figures);

test("Figure 17.II: the chart and the text both as printed, with the note", () => {
  const noted = records.filter(({ result }) => result.sourceNotes);
  assert.equal(noted.length, 1);
  const [note] = noted[0].result.sourceNotes;
  assert.equal(note.figure, "Figure 17.II");
  assert.equal(note.paragraph, "17.29");
  assert.match(note.text, /57/);
  assert.match(note.text, /14 per cent/);
  assert.ok(noted[0].result.figures.some((f) => f.label === note.figure));
  assert.ok(
    noted[0].result.blocks.some((block) => block.number === note.paragraph),
  );
  // The panel shows the note.
  assert.match(
    readFileSync(
      "src/components/variants/shared/card/ResultDetailPanel.tsx",
      "utf8",
    ),
    /<SourceNotes/,
  );
});

test("two value axes: one scale per side, never one shared scale", async () => {
  const two = figures.filter((figure) =>
    figure.series.some((series) => series.axis === "secondary"),
  );
  assert.equal(two.length, 29);
  for (const figure of figures)
    for (const series of figure.series) {
      assert.ok(["primary", "secondary"].includes(series.axis), figure.label);
      assert.equal(typeof series.chartType, "string", figure.label);
    }
  // Fig. 31.II.II (JIU): reports issued (bars, left) and the percentage of
  // reports on more than one organization (line, right).
  const jiu = figures.find((figure) => figure.label === "Figure 31.II.II");
  assert.deepEqual(
    jiu.series.map((series) => [series.axis, series.chartType]),
    [
      ["primary", "bar"],
      ["secondary", "line"],
    ],
  );
  const T = await moduleAt("src/lib/budget-time-series.ts");
  const series = T.figureTimeSeries(jiu, ppb.edition - 2);
  assert.ok(T.twoAxes(series));
  assert.deepEqual(
    series.map((entry) => entry.axis),
    ["primary", "secondary"],
  );
  // The chart draws a scale per side; the details make one chart of a
  // two-axis figure.
  const chart = readFileSync("src/components/BudgetTimeChart.tsx", "utf8");
  assert.match(chart, /scaleOf\("secondary"\)\.ticks/);
  assert.match(
    readFileSync("src/components/BudgetResultDetails.tsx", "utf8"),
    /twoAxes\(series\)/,
  );
  // The card thumbnail keeps the main axis only.
  assert.match(readFileSync("src/lib/result-thumbnail.ts", "utf8"), /twoAxes/);
});

test("the Victims' Rights Advocate is its own office (D10)", () => {
  const vra = ppb.entities.find((entity) => entity.id === "vra");
  assert.ok(vra);
  assert.equal(vra.code, "VRA");
  const own = records.filter(({ entity }) => entity.id === "vra");
  assert.ok(own.length > 0);
  for (const { unit } of own) assert.equal(unit.symbol, "A/81/6 (Sect. 24)");
  assert.equal(
    records.filter(({ entity }) => entity.id === "ohchr").length,
    24,
  );
});

test("every Section 23 result names its implementing office", async () => {
  const { budgetEntities } = await moduleAt("src/lib/programme-budget.ts");
  const names = new Set(budgetEntities.map((entity) => entity.name));
  const twentyThree = records.filter(({ unit }) => unit.section === "23");
  assert.equal(twentyThree.length, 31);
  for (const { result } of twentyThree) {
    assert.ok(names.has(result.implementingEntity.name), result.title);
    assert.ok(result.implementingEntity.source, result.title);
  }
});

test("result ids are stable; every old id opens its result (F7)", async () => {
  const { indexedBudgetResults, budgetResultId } = await moduleAt(
    "src/lib/budget-result-index.ts",
  );
  const ids = new Set(
    [...indexedBudgetResults.values()]
      .flat()
      .map((entry) => entry.reference.id),
  );
  assert.equal(ids.size, 952);
  for (const { kind, result } of records)
    assert.ok(ids.has(budgetResultId(kind, result)), result.title);
  // The id names the result in the budget: kind, fascicle, label, title.
  const { kind, result } = records[0];
  assert.equal(
    budgetResultId(kind, result),
    createHash("sha256")
      .update(
        JSON.stringify([
          "ppb-result",
          kind,
          result.symbol,
          result.label,
          result.title,
        ]),
      )
      .digest("hex"),
  );
  const aliases = JSON.parse(
    readFileSync("data/result-id-aliases-2027.json", "utf8"),
  );
  assert.ok(Object.keys(aliases).length >= 951);
  for (const [from, to] of Object.entries(aliases)) {
    assert.ok(ids.has(to), `alias ${from}`);
    assert.ok(!ids.has(from), `alias ${from} is a current id`);
  }
  // The programme backbone uses the same ids.
  const backbone = readFileSync("data/programme-backbone.json", "utf8");
  const backboneIds = [...backbone.matchAll(/"id":"([0-9a-f]{64})"/g)].map(
    (match) => match[1],
  );
  assert.ok(backboneIds.length > 800, String(backboneIds.length));
  for (const id of backboneIds) assert.ok(ids.has(id), id);
});

test("evaluations: the pinned file, every block placed, Section 35 skipped", async () => {
  const bytes = readFileSync("data/evaluations-2027.json");
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    "d20fb48ca76967fe3d91def1031f76b22084a9516f2c3439597e3500b619a8ac",
  );
  assert.match(
    readFileSync("scripts/import-ppb-2027.mjs", "utf8"),
    /d20fb48ca76967fe3d91def1031f76b22084a9516f2c3439597e3500b619a8ac/,
  );
  const raw = JSON.parse(bytes.toString("utf8"));
  const E = await moduleAt("src/lib/evaluations.ts");
  const { offices, shared, sections, blocks } = E.evaluations;
  assert.deepEqual(E.skippedEvaluations, ["A/81/6 (Sect. 35)#43"]);
  assert.equal(Object.keys(blocks).length, raw.blocks.length - 1);
  // Each shown block stands under one office or one section.
  const placed = [...Object.values(offices), ...Object.values(sections)].flat();
  assert.deepEqual(placed.toSorted(), Object.keys(blocks).toSorted());
  for (const id of Object.values(shared).flat())
    assert.ok(Object.values(sections).flat().includes(id), id);
  assert.deepEqual(Object.keys(sections).toSorted(), ["24", "3"]);
  // Reviewed name: the Cyprus good offices mission.
  assert.deepEqual(offices["gom-cyprus"], ["A/81/6 (Sect. 3)/Add.2#81"]);
  // Sect. 13 prints per subprogramme; ITC is the one office.
  assert.equal(offices.itc.length, 1);
  assert.equal(blocks[offices.itc[0]].symbol, "A/81/6 (Sect. 13)");
  // Nothing reworded: each item is in the printed paragraphs, each with a
  // citation and its printed paragraph(s).
  const printed = raw.blocks
    .flatMap((block) => block.paragraphs)
    .flatMap(function lines(paragraph) {
      return [paragraph.text, ...(paragraph.items ?? []).flatMap(lines)];
    })
    .join("\n");
  let items = 0;
  for (const block of Object.values(blocks)) {
    assert.ok(
      block.completed.length +
        block.changed.length +
        block.planned.length +
        block.other.length >
        0,
      block.id,
    );
    const all = (list) =>
      list.flatMap((item) => [item, ...all(item.items ?? [])]);
    for (const entry of [
      ...all(block.completed),
      ...block.changed,
      ...all(block.planned),
      ...block.other,
    ]) {
      items += 1;
      assert.ok(printed.includes(entry.text), entry.text);
      assert.equal(entry.citation.symbol, block.symbol);
      assert.match(entry.citation.locator, /^para\. /);
      assert.equal(entry.citation.pages.length, 1, entry.text);
      assert.ok(entry.original.length > 0);
      assert.ok(
        entry.original.some((line) => line.raw.includes("\t")),
        "Show original keeps the printed tab",
      );
    }
    // The heading shows without its printed number and tab.
    if (block.printedOffice)
      assert.doesNotMatch(block.printedOffice, /^(?:[IVXLC]+|\d+)\.\s|\t/);
  }
  assert.equal(items, 196);
  // No evaluator is shown when the budget prints none.
  const none = Object.values(blocks)
    .flatMap((block) => [...block.completed, ...block.planned])
    .find(
      (item) => item.text === "Evaluations on capacity-building activities",
    );
  assert.deepEqual(none.evaluators, []);
  assert.equal(E.withoutHeadingNumber("IV.\tEthics Office"), "Ethics Office");
});

test("Fig. 15.IV and 23.IV: no main number on the card; the chart has both series", async () => {
  const H = await moduleAt("src/lib/result-highlight.ts");
  const T = await moduleAt("src/lib/budget-time-series.ts");
  for (const label of ["Figure 15.IV", "Figure 23.IV"]) {
    const { kind, result } = records.find(({ result }) =>
      result.figures.some((figure) => figure.label === label),
    );
    assert.notEqual(
      H.resultHighlight(result, kind, ppb.edition)?.kind,
      "figure",
      label,
    );
    const figure = result.figures.find((entry) => entry.label === label);
    const series = T.figureTimeSeries(figure, ppb.edition - 2);
    // The panel draws one chart with both series, a scale per printed axis.
    assert.deepEqual(
      series.map((entry) => [entry.name, entry.axis]),
      [
        ["Land tenure", "primary"],
        ["Basic services", "secondary"],
      ],
      label,
    );
    assert.ok(T.twoAxes(series), label);
    // The panel: two charts, each as printed and with no unit (the one
    // unit line fits either axis), on its own scale, and a note.
    const view = H.figureSeriesHighlights(result, figure, ppb.edition - 2);
    assert.equal(view.kind, "series", label);
    assert.equal(view.entries.length, 2, label);
    assert.equal(view.domain, undefined, label);
    assert.match(view.unitNote, /\(Millions\)/, label);
    for (const entry of view.entries)
      assert.equal(entry.highlight.scale, undefined, `${label} ${entry.name}`);
    assert.deepEqual(
      view.entries.map((entry) => entry.highlight.actual.at(-1).value),
      [444, 2.76],
      label,
    );
  }
});

test("no 'made by this site' marks on cards or in the panel (owner, 7 Dec 2026)", () => {
  // The source of the key figure or statement is behind the panel's
  // source icon instead (tests/ui-cleanup.test.mjs).
  for (const file of ["ResultCard.tsx", "ResultDetailPanel.tsx"]) {
    const text = readFileSync(
      `src/components/variants/shared/card/${file}`,
      "utf8",
    );
    assert.doesNotMatch(text, /SiteMade|siteMade|Chosen and labelled/, file);
  }
});

test("Section 23: strategy and objective note of the whole section (export 5)", () => {
  const text = ppb.sectionTexts["23"];
  assert.equal(text.symbol, "A/81/6 (Sect. 23)");
  assert.equal(text.strategy.length, 1);
  const [strategy] = text.strategy;
  assert.match(strategy.text, /^23\.13 /);
  assert.equal(strategy.blocks.length, 14);
  assert.ok(
    strategy.blocks.every((block) => block.page === 4 || block.page === 5),
  );
  assert.deepEqual(
    text.notes.map((note) => [note.kind, note.paragraph, note.paragraphPage]),
    [["objective_printed_elsewhere", "23.13", 4]],
  );
  assert.match(text.notes[0].raw, /^23\.13 /);
  // The panel shows them; Section 35 (no results, no panel) is kept only.
  assert.ok(ppb.sectionTexts["35"]);
  const panel = readFileSync(
    "src/components/variants/n6-stories/SectionTexts.tsx",
    "utf8",
  );
  // A plain pointer next to the citation, not a site paraphrase.
  assert.match(panel, /`See para\. \$\{paragraph\}\.`/);
  assert.doesNotMatch(panel, /implementing entity's fascicle/);
  assert.match(
    readFileSync("src/components/variants/n6-stories/BudgetPanel.tsx", "utf8"),
    /<SectionTexts section=\{section\.number\}/,
  );
  // Not in what the deliverables mapping reads.
  assert.ok(!("sectionTexts" in ppb.entities[0]));
});
