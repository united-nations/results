// The snapshot against the printed PDF (R12): a small sample of figure
// labels, narrative paragraphs and outline paragraphs, copied by eye from
// the PDF pages (tests/fixtures/ppb-pdf-sample.json). Also: no paragraph
// number in any reading text (N1), a paragraph locator for every
// numbered outline citation (N2) and pinned status counts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const C = await moduleAt("src/lib/budget-citation.ts");
const B = await moduleAt("src/lib/budget-text.ts");
const H = await moduleAt("src/lib/result-highlight.ts");
const { sourceBlocks } = await moduleAt(
  "src/components/variants/shared/card/text.ts",
);
const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const sample = JSON.parse(
  readFileSync("tests/fixtures/ppb-pdf-sample.json", "utf8"),
);
const units = ppb.entities.flatMap((entity) => [
  ...entity.overview,
  ...entity.subprogrammes.flatMap((programme) => programme.sections),
]);
const records = units.flatMap((unit) =>
  ["performance", "planned"].flatMap((kind) =>
    unit[kind].map((result) => ({ unit, kind, result })),
  ),
);
const flat = (text) => text.replace(/[\s ]+/g, " ").trim();

test("figure labels as the PDF prints them (R12, N4)", () => {
  for (const expected of sample.figures) {
    const figure = records
      .filter(({ unit }) => unit.symbol === expected.symbol)
      .flatMap(({ result }) => result.figures)
      .find((entry) => entry.label === expected.label);
    assert.ok(figure, expected.label);
    assert.equal(figure.page, expected.page, expected.label);
    for (const [name, points] of Object.entries(expected.series)) {
      const series = figure.series.find((entry) => entry.name === name);
      assert.ok(series, `${expected.label} ${name}`);
      for (const [category, printed] of Object.entries(points)) {
        const point = series.points.find(
          (entry) => flat(entry.category) === category,
        );
        const where = `${expected.label} ${name} ${category}`;
        assert.ok(point, where);
        assert.equal(flat(C.printedNumberText(point.printed)), printed, where);
        assert.equal(point.value === null, printed === "–", where);
      }
    }
  }
});

test("narrative paragraphs on their PDF page, read without their number (R12, N1)", () => {
  for (const expected of sample.narratives) {
    const found = records.flatMap(({ unit, result }) =>
      unit.symbol === expected.symbol
        ? result.blocks
            .filter(
              (block) => block.narrative && block.number === expected.number,
            )
            .map((block) => ({ result, block }))
        : [],
    );
    assert.equal(found.length, 1, expected.number);
    const { result, block } = found[0];
    assert.equal(block.page, expected.page, expected.number);
    assert.ok(
      flat(block.raw).startsWith(`${expected.number} ${expected.start}`),
      expected.number,
    );
    const reading = B.formatBudgetText([result.narrative]).flatMap((entry) =>
      entry.kind === "list" ? [] : [entry.text],
    );
    assert.ok(
      reading.some((text) => text.startsWith(expected.start)),
      `${expected.number} read without its number`,
    );
  }
});

test("outline paragraphs on their PDF page, cited by their number (R12, N2)", () => {
  for (const expected of sample.outline) {
    const groups = units
      .filter((unit) => unit.symbol === expected.symbol)
      .flatMap((unit) => [...unit.origin.objectives, ...unit.origin.strategy])
      .filter((group) =>
        group.some((block) =>
          flat(block.text).startsWith(`${expected.number}. ${expected.start}`),
        ),
      );
    assert.ok(groups.length >= 1, expected.number);
    for (const group of groups) {
      const block = group.find((entry) =>
        flat(entry.text).startsWith(`${expected.number}.`),
      );
      assert.equal(block.page, expected.page, expected.number);
      const { citation } = C.outlineSource(expected.symbol, group);
      // "para. 136" or a range that holds it ("paras 211–217").
      const [first, last = first] = citation.locator
        .replace(/^paras?\.? /, "")
        .split("–")
        .map(Number);
      const number = Number(expected.number);
      assert.ok(first <= number && number <= last, citation.locator);
    }
  }
});

const numberAtStart = new RegExp(`^(?:${B.paragraphNumberPattern})\\s`, "u");

test("no reading text starts with a paragraph number of any form (N1)", () => {
  let lines = 0;
  for (const { result } of records) {
    const numbers = new Set(
      result.blocks.flatMap((block) => (block.number ? [block.number] : [])),
    );
    for (const entry of B.formatBudgetText([result.narrative])) {
      const texts =
        entry.kind === "list"
          ? entry.items.flatMap((item) => [item.text, ...item.children])
          : [entry.text];
      for (const text of texts) {
        lines += 1;
        assert.doesNotMatch(text, numberAtStart, text.slice(0, 60));
        for (const number of numbers)
          assert.ok(!text.startsWith(`${number} `), text.slice(0, 60));
      }
    }
  }
  // Objective and strategy texts as the panels show them.
  for (const unit of units)
    for (const block of sourceBlocks([...unit.objectives, ...unit.strategy]))
      if (block.kind === "paragraph") {
        lines += 1;
        assert.doesNotMatch(block.text, numberAtStart, block.text.slice(0, 60));
      }
  // 908 narratives lose their pointer paragraph at import (r11).
  assert.ok(lines > 2900, String(lines));
  assert.equal(
    B.formatBudgetText(["A.2 The subprogramme’s work contributed."])[0].text,
    "The subprogramme’s work contributed.",
  );
});

test("every numbered outline citation names its paragraphs (N2)", () => {
  let cited = 0;
  for (const unit of units)
    for (const group of [...unit.origin.objectives, ...unit.origin.strategy]) {
      if (!group.some((block) => numberAtStart.test(block.text))) continue;
      cited += 1;
      const { citation } = C.outlineSource(unit.symbol, group);
      assert.ok(
        citation.locator,
        `${unit.symbol}: ${group[0].text.slice(0, 50)}`,
      );
    }
  assert.ok(cited > 500, String(cited));
});

test("status counts are pinned (R12, D1)", () => {
  // Key: record kind, PPB format of the part (A/81/6 prints "Programme
  // performance in 2025", "Programme performance in 2025 and target for
  // 2027", "Proposed programme plan for 2027", ...) and what makes it
  // "Achieved in 2025": a 2025 actual chart point (figure), a 2025 actual
  // table row (measure), the format itself ("Programme performance in
  // 2025", with or without "and target for 2027": "narrative"), or none.
  // 926 of 952 achieved (para. 23.127, a 2025 response printed as text
  // only, is the "response_provided:narrative" entry). A change here changes what the
  // cards, the filter and the home page say: review it, then update.
  const counts = {};
  for (const { kind, result } of records) {
    const achievement = H.resultAchievement(result, ppb.edition);
    const format = result.part?.kind ?? "unknown";
    const key = `${kind}:${format}:${achievement?.source ?? "none"}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  assert.deepEqual(Object.fromEntries(Object.entries(counts).sort()), {
    "performance:performance:figure": 70,
    "performance:performance:measure": 182,
    "performance:performance:narrative": 3,
    "performance:performance_and_target:figure": 1,
    "performance:response_provided:figure": 4,
    "performance:response_provided:measure": 7,
    "performance:response_provided:narrative": 1,
    "planned:performance_and_target:figure": 200,
    "planned:performance_and_target:measure": 237,
    "planned:performance_and_target:narrative": 10,
    "planned:planned_results:figure": 1,
    "planned:planned_results:measure": 3,
    "planned:proposed_plan:figure": 90,
    "planned:proposed_plan:measure": 99,
    "planned:proposed_plan:none": 25,
    "planned:response_expected:figure": 8,
    "planned:response_expected:measure": 10,
    "planned:response_expected:none": 1,
  });
});

test("UNRoD Fig. 3.III.IV gives its own fact (N3: generic data names)", () => {
  const { result, kind } = records.find(({ result }) =>
    result.figures.some((figure) => figure.label === "Figure 3.III.IV"),
  );
  const shown = H.resultHighlight(result, kind, ppb.edition);
  assert.equal(shown.label, "Claims decided by the Board");
  assert.equal(H.figureValueText(shown, shown.value), "4,206");
  assert.equal(H.figureValueText(shown, shown.target.value), "4,500");
  assert.equal(H.resultAchievement(result, ppb.edition).source, "figure");
});

test("printed numbers read the same with or without digit groups (N4)", () => {
  // Export 2 gives "38000"; export 3 will give "38 000". Both show
  // "38 000" with a no-break space.
  for (const [given, shown] of [
    ["38000", "38 000"],
    ["38 000", "38 000"],
    ["38 000", "38 000"],
    ["1013393", "1 013 393"],
    ["1 013 393", "1 013 393"],
    ["$754200", "$754 200"],
    ["25 257a", "25 257a"],
    ["12345.6", "12 345.6"],
    ["999", "999"],
    ["2.76", "2.76"],
    ["$5.31", "$5.31"],
    ["100%", "100%"],
    ["–", "–"],
  ])
    assert.equal(C.printedNumberText(given), shown, given);
});
