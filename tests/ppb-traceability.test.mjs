// Traceability of the PPB 2027 texts (review C1, C2; PPB fidelity export):
// every result links the page that holds its own text, every citation
// comes from the printed source blocks, "Show original" shows those
// blocks verbatim, and "no value" stays null from the data to the card.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const C = await moduleAt("src/lib/budget-citation.ts");
const H = await moduleAt("src/lib/result-highlight.ts");
const T = await moduleAt("src/lib/budget-time-series.ts");
const { indexedBudgetResults } = await moduleAt(
  "src/lib/budget-result-index.ts",
);
const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const edition = ppb.edition;

const units = ppb.entities.flatMap((entity) => [
  ...entity.overview,
  ...entity.subprogrammes.flatMap((programme) => programme.sections),
]);
const records = units.flatMap((unit) =>
  ["performance", "planned"].flatMap((kind) =>
    unit[kind].map((result) => ({ unit, kind, result })),
  ),
);
const findFigure = (label) => {
  const found = records.filter(({ result }) =>
    result.figures.some((figure) => figure.label === label),
  );
  assert.equal(found.length, 1, label);
  return found[0].result;
};

test("all 951 results link the page of their own first narrative line (C1)", () => {
  assert.equal(records.length, 951);
  const references = [...indexedBudgetResults.values()].flat();
  assert.equal(references.length, 951);
  let fromBlocks = 0;
  for (const { result, unit } of records) {
    const where = `${result.symbol}: ${result.title}`;
    const first = result.blocks.find(
      (block) => block.narrative && block.page !== null,
    );
    if (!first) {
      // A fallback to the unit's start page only where the data says why.
      assert.ok(result.pageMissReason, where);
      assert.equal(result.source, undefined, where);
      continue;
    }
    assert.equal(result.page, first.page, where);
    assert.equal(
      result.source,
      C.budgetDocumentHref(result.symbol, first.page),
      where,
    );
    assert.notEqual(result.source, undefined, where);
    assert.ok(unit.symbol === result.symbol, where);
    fromBlocks += 1;
  }
  assert.equal(fromBlocks, 951);
  for (const { reference, result } of references)
    assert.equal(reference.source, result.source, reference.title);
});

test("citations name the printed paragraphs and pages of the blocks", () => {
  for (const { result } of records) {
    const { citation } = C.narrativeSource(result);
    const lines = result.blocks.filter((block) => block.narrative);
    assert.ok(lines.length, result.title);
    assert.equal(citation.symbol, result.symbol);
    assert.deepEqual(
      citation.pages,
      [...new Set(lines.map((block) => block.page))].sort((a, b) => a - b),
    );
    assert.ok(citation.pages.includes(result.page), result.title);
  }
  // Review examples (Sect. 30 p. 15; Sect. 1 CAAC was all p. 52).
  const oios = findFigure("Figure 30.VIII");
  assert.equal(
    C.citationText(C.narrativeSource(oios).citation),
    "A/81/6 (Sect. 30), paras 30.49–30.50, p. 15",
  );
  assert.equal(
    C.citationText(C.instrumentSource(oios, oios.figures[0]).citation),
    "A/81/6 (Sect. 30), Figure 30.VIII, p. 15",
  );
  // CAAC (Sect. 1): para. 1.124 is on p. 55, para. 1.126 on p. 56.
  const page = (title) =>
    records.find(({ result }) => result.title === title).result.page;
  assert.equal(
    page("Decrease in the verified number of children in detention"),
    55,
  );
  assert.equal(
    page(
      "increase in the signature of action plans, handover protocols and other commitments between the United Nations and parties to conflict to end and prevent grave violations against children",
    ),
    56,
  );
  const fiscal = records.find(({ result }) =>
    result.tables.some((table) => table.label === "Table 17.4"),
  ).result;
  assert.equal(
    C.citationText(C.instrumentSource(fiscal, fiscal.tables[0]).citation),
    "A/81/6 (Sect. 17), Table 17.4, p. 14",
  );
  assert.equal(C.paragraphLocator(["9.2"]), "para. 9.2");
  assert.equal(C.pageText([15, 16, 17]), "pp. 15–17");
});

test("objective and strategy citations come from the printed outline", () => {
  let cited = 0;
  for (const unit of units)
    for (const key of ["objectives", "strategy"]) {
      assert.equal(unit.origin[key].length, unit[key].length);
      unit[key].forEach((text, index) => {
        const origin = unit.origin[key][index];
        assert.ok(origin.length, `${unit.symbol} ${key} ${index}`);
        // The printed paragraphs make up the text, line by line.
        assert.equal(
          origin.map((block) => block.text.replace(/\s+/g, " ")).join(" "),
          text.replace(/\s+/g, " "),
        );
        const { citation, original } = C.outlineSource(unit.symbol, origin);
        assert.ok(citation.pages.length, `${unit.symbol} ${key}`);
        assert.deepEqual(
          C.originalText(original),
          origin.map((block) => block.text),
        );
        cited += 1;
      });
    }
  assert.ok(cited > 500, `${cited}`);
});

test("'Show original' shows the source blocks verbatim", () => {
  let instruments = 0;
  for (const { result } of records) {
    const { original } = C.narrativeSource(result);
    assert.deepEqual(
      C.originalText(original),
      result.blocks
        .filter((block) => block.role === "result_heading" || block.narrative)
        .map((block) => block.raw),
    );
    // Paragraph numbers, tabs and note letters stay in the original.
    for (const block of result.blocks.filter((entry) => entry.number))
      assert.ok(block.raw.startsWith(block.number), block.raw.slice(0, 40));
    // Every printed block of a table or figure is in exactly one
    // original view.
    const covered = new Set();
    for (const instrument of [...result.tables, ...result.figures]) {
      const blocks = C.instrumentBlocks(result, instrument.position);
      const { original: shown } = C.instrumentSource(result, instrument);
      assert.deepEqual(
        C.originalText(shown),
        blocks.map((block) => block.raw),
      );
      for (const block of blocks) {
        assert.ok(!covered.has(block.position), result.title);
        covered.add(block.position);
      }
      instruments += 1;
    }
    for (const block of result.blocks)
      if (
        !block.narrative &&
        !["result_heading", "part_heading"].includes(block.role)
      )
        assert.ok(
          covered.has(block.position),
          `${result.title}: ${block.role}`,
        );
  }
  assert.ok(instruments > 900, `${instruments}`);
});

test("a printed '–' stays no value: data, chart, table and card (A4)", () => {
  let nulls = 0;
  for (const { result, kind } of records) {
    for (const figure of result.figures) {
      for (const series of figure.series)
        for (const point of series.points)
          if (point.value === null) nulls += 1;
          else assert.ok(Number.isFinite(point.value), figure.label);
      // Charts: no null point is drawn.
      for (const series of T.figureTimeSeries(figure, edition - 2, 1) ?? [])
        for (const point of series.points)
          assert.ok(Number.isFinite(point.value), figure.label);
      // Tables: a null row stays a row without a value.
      const rows = T.figureDisplayRows(figure, edition - 2);
      for (const row of rows)
        assert.ok(row.value === null || Number.isFinite(row.value));
    }
    const shown = H.resultHighlight(result, kind, edition);
    if (shown?.kind !== "figure") continue;
    for (const point of [...shown.actual, ...shown.planned])
      assert.ok(Number.isFinite(point.value), result.title);
  }
  assert.ok(nulls > 1000, `${nulls} null points`);
  // Fig. 2.IV (Sect. 2 p. 15) prints "N/A" for 2025.
  const meetings = findFigure("Figure 2.IV").figures.find(
    (figure) => figure.label === "Figure 2.IV",
  );
  const rows = T.figureDisplayRows(meetings, edition - 2);
  assert.ok(
    rows.some(
      (row) =>
        row.category.startsWith("2025") &&
        row.value === null &&
        row.printed === "N/A",
    ),
  );
  // Fig. 17.I prints "–", "–", 110: the card shows 110, never 0.
  const women = records.find(({ result }) =>
    result.figures.some((figure) => figure.label === "Figure 17.I"),
  );
  const card = H.resultHighlight(women.result, women.kind, edition);
  assert.equal(card.value, 110);
  assert.deepEqual(
    card.actual.map((point) => point.value),
    [110],
  );
});

test("two-row tables keep both rows apart for the same year (B3)", () => {
  const twoRow = records.filter(({ result }) =>
    result.measures.some((measure) => measure.row === 2),
  );
  assert.equal(twoRow.length, 11);
  for (const { result } of twoRow)
    for (const table of result.tables.filter((entry) => entry.rows > 1)) {
      const cells = result.measures.filter(
        (measure) => measure.table === table.label,
      );
      // One cell per row, year and type: never two values in one cell.
      const keys = cells.map((cell) => `${cell.row}|${cell.year}|${cell.type}`);
      assert.equal(new Set(keys).size, keys.length, table.label);
      assert.ok(cells.every((cell) => cell.row >= 1));
    }
  // Table 17.4 (Sect. 17 p. 14): 2025 row 1 and row 2.
  const fiscal = records.find(({ result }) =>
    result.tables.some((table) => table.label === "Table 17.4"),
  );
  const card = H.resultHighlight(fiscal.result, fiscal.kind, edition);
  assert.equal(card.kind, "statement");
  assert.equal(card.source, "Table 17.4");
  assert.equal(card.row, 1);
  assert.match(card.text, /^An additional 710 partners/);
  assert.equal(card.otherRows.length, 1);
  assert.match(card.otherRows[0].text, /^Local governments strengthen links/);
});

test("printed unit lines and legend names (A5, A13)", () => {
  const card = (label) => {
    const { result } = records.find(({ result }) =>
      result.figures.some((figure) => figure.label === label),
    );
    const kind = records.find((record) => record.result === result).kind;
    return H.resultHighlight(result, kind, edition);
  };
  // Sect. 15 p. 15 prints "(Millions)" over two value axes (Land tenure
  // 364–460 on the left, Basic services 2.2–3.46 on the right), and 15.42
  // states neither series ("2.8 billion" is the world figure, R4). The
  // card shows no figure from it: "444 million" or "2.76 million" would
  // be guesses.
  for (const label of ["Figure 15.IV", "Figure 23.IV"])
    assert.notEqual(card(label)?.kind, "figure", label);
  assert.equal(H.printedUnit("(Millions)", [2.76]).scale, "million");
  // Fig. 28.VIII: the data holds whole numbers under "(Millions)".
  const news = card("Figure 28.VIII");
  assert.equal(news.scale, undefined);
  assert.equal(H.figureValueText(news, news.value), "37.7M");
  // Sect. 2 p. 16 "(Percentage)".
  assert.equal(card("Figure 2.VII").percent, true);
  // Fig. 31.II.II, 3.V.III, 12.V and 10.V print no legend: their series
  // names are the axis titles (R3; PDF Sect. 31 p. 17, Sect. 3 p. 106,
  // Sect. 12 p. 27). The cards show the facts again.
  const names = (label) =>
    findFigure(label)
      .figures.find((figure) => figure.label === label)
      .series.map((series) => [series.name, series.nameFrom]);
  assert.deepEqual(names("Figure 31.II.II"), [
    ["Number of reports and notes issued", "axis title"],
    // As printed, with the typing error.
    ["Percantage of reports covering more than one organization", "axis title"],
  ]);
  assert.deepEqual(names("Figure 3.V.III"), [
    ["Number of Member States", "axis title"],
    ["Number of officials", "axis title"],
  ]);
  const fact = (label) => {
    const shown = card(label);
    return `${shown.label} ${H.figureValueText(shown, shown.value)} · target ${H.figureValueText(shown, shown.target.value)}`;
  };
  assert.equal(fact("Figure 3.V.III"), "Member States 10 · target 15");
  // "No. of" is "number of", not the word "no" (lower is better).
  assert.equal(
    fact("Figure 12.V"),
    "Biennial updates of NTM data 30 · target 50",
  );
  assert.equal(card("Figure 12.V").lowerIsBetter, undefined);
  assert.equal(
    fact("Figure 31.II.II"),
    "Reports and notes issued 6 · target 8",
  );
  // Template series ("Dividers") are not imported.
  for (const { result } of records)
    for (const figure of result.figures)
      for (const series of figure.series)
        assert.notEqual(series.dataName ?? series.name, "Dividers");
});

test("the printed part of each result is recorded, not used for status (D1)", () => {
  const kinds = Object.groupBy(records, ({ result }) => result.part.kind);
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(kinds).map(([kind, list]) => [kind, list.length]),
    ),
    {
      performance_and_target: 448,
      performance: 255,
      proposed_plan: 214,
      response_expected: 19,
      planned_results: 4,
      response_provided: 11,
    },
  );
});

test("no share of a target is made by the site (D4)", () => {
  // The site never sets a value against a target ("86 % of target"); it
  // quotes the budget's own verdict (src/lib/target-verdict.ts). The one
  // bar (r10) sets the 2025 actual against the 2025 plan that the verdict
  // names, and prints no ratio: tests/target-progress.test.mjs.
  assert.equal(H.targetShare, undefined);
  const { result, kind } = records.find(({ result }) =>
    result.figures.some((figure) => figure.label === "Figure 28.VII"),
  );
  const highlight = H.resultHighlight(result, kind, edition);
  assert.equal(highlight.source, "Figure 28.VII");
  assert.ok(!("share" in highlight) && !("targetShare" in highlight));
});

test("chart labels hold no private-use glyph; dash labels print '–' (R2)", () => {
  const text = readFileSync("data/ppb-2027.json", "utf8");
  assert.doesNotMatch(text, /[-]/u);
  const printed = records.flatMap(({ result }) =>
    result.figures.flatMap((figure) =>
      figure.series.flatMap((series) =>
        series.points.flatMap((point) =>
          point.printed === undefined ? [] : [point.printed],
        ),
      ),
    ),
  );
  for (const dash of ["‒", "_", "-", "—"])
    assert.ok(!printed.includes(dash), JSON.stringify(dash));
  // 298 U+F02D, 58 U+2012, 1 "_" (Fig. 28.I) and the typed "–" (393
  // points, some in results counted twice).
  assert.ok(printed.filter((value) => value === "–").length > 700);
});

test("values as printed come from the export, never from the chart data (R7)", () => {
  const points = records.flatMap(({ result }) =>
    result.figures.flatMap((figure) =>
      figure.series.flatMap((series) =>
        series.points.map((point) => ({ figure: figure.label, ...point })),
      ),
    ),
  );
  const at = (label, category) =>
    points.find(
      (point) =>
        point.figure === label &&
        point.category.replace(/\s+/g, " ").trim() === category,
    );
  // 28.VII: the chart prints "15" for 14.620147 (field code).
  assert.deepEqual(
    { ...at("Figure 28.VII", "2025") },
    {
      figure: "Figure 28.VII",
      category: "2025",
      value: 22.5,
      printed: "23",
      decimals: 0,
    },
  );
  // A typed label stays as typed: "2 963" (Fig. 1.XXI).
  assert.equal(at("Figure 1.XXI", "2025 (actual)").printed, "2 963");
  // A display unit: "44.5" for 44,532,212 under "(Millions)" has no
  // decimals in the unit of the value.
  const news = at("Figure 28.VIII", "2023 (actual)");
  assert.equal(news.printed, "44.5");
  assert.equal(news.decimals, undefined);
  // Every value has a printed form; no value has none or a dash.
  for (const point of points)
    if (point.value !== null) assert.ok(point.printed, JSON.stringify(point));
});
