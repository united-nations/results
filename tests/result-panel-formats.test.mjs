// The result panel by printed format (D1–D3) and its one chart design (E):
// the pure helpers over the real records of data/ppb-2027.json, for all
// six formats, and a coverage check: every series of every printed figure
// and every cell of every printed table shows exactly once in the panel
// (in the key value or under "over the years").
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const require = createRequire(import.meta.url);
const load = (name) => import(pathToFileURL(require.resolve(name)).href);
const { renderToStaticMarkup } = await load("react-dom/server");
const { createElement: h } = await load("react");
const H = await moduleAt("src/lib/result-highlight.ts");
const T = await moduleAt("src/lib/budget-time-series.ts");
const { resultVerdict } = await moduleAt("src/lib/result-verdict.ts");
const D = await moduleAt("src/components/variants/shared/card/describe.ts");
const { FigureSummary } = await moduleAt(
  "src/components/variants/shared/card/FigureChart.tsx",
);
const { FigureTable, MeasureTable } = await moduleAt(
  "src/components/variants/shared/card/SeriesTable.tsx",
);
const { readMoreAt } = await moduleAt("src/components/look/PanelKit.tsx");

const edition = 2027;
const reported = edition - 2;
// The records as the site reads them (data/ppb-2027.json with the
// reviewed readings and Section 23 links of src/lib/programme-budget.ts).
const { budgetEntities } = await moduleAt("src/lib/programme-budget.ts");

// Every record with the list it stands in (as SecretariatOverview reads
// them), its key value and its verdict.
const records = budgetEntities.flatMap((entity) =>
  [
    ...entity.overview,
    ...entity.subprogrammes.flatMap((programme) => programme.sections),
  ].flatMap((section) =>
    [
      ...section.performance.map((record) => [record, "performance"]),
      ...section.planned.map((record) => [record, "planned"]),
    ].map(([record, list]) => ({
      record,
      kind: record.part?.kind ?? null,
      highlight: H.resultHighlight(record, list, edition),
      progress: resultVerdict(record, edition).progress,
    })),
  ),
);

const formats = [
  "performance",
  "performance_and_target",
  "response_provided",
  "proposed_plan",
  "planned_results",
  "response_expected",
];
const reportFormats = new Set(formats.slice(0, 3));
const isActual = (highlight) =>
  highlight.kind === "figure"
    ? highlight.valueType === "actual"
    : highlight.type === "actual";

test("the data holds the six formats and no other", () => {
  assert.deepEqual(
    [...new Set(records.map((entry) => entry.kind))].sort(),
    [...formats].sort(),
  );
});

test("an unknown format fails loudly", () => {
  const highlight = records.find((entry) => entry.highlight).highlight;
  assert.throws(() => D.keyHeading("unknown", highlight));
  assert.throws(() => D.narrativeHeading("unknown", edition));
  assert.throws(() => D.showsVerdict("new_format"));
});

test("key heading: by format and value, never an achievement for a plan", () => {
  for (const kind of formats) {
    const own = records.filter(
      (entry) => entry.kind === kind && entry.highlight,
    );
    assert.ok(own.length > 0, `${kind}: a record with a key value`);
    for (const { record, highlight } of own) {
      const heading = D.keyHeading(kind, highlight);
      const where = `${kind}: ${record.title}`;
      // The heading names the year (or school year) of the value.
      assert.ok(heading.includes(D.highlightPeriod(highlight)), where);
      if (!isActual(highlight)) {
        // Only planned: the same heading in every format.
        for (const other of formats)
          assert.equal(D.keyHeading(other, highlight), heading, where);
        continue;
      }
      const report = D.keyHeading("performance", highlight);
      const plan = D.keyHeading("proposed_plan", highlight);
      assert.notEqual(report, plan, where);
      assert.equal(heading, reportFormats.has(kind) ? report : plan, where);
      if (!reportFormats.has(kind)) {
        assert.doesNotMatch(heading, /achiev|result/i, where);
        // A plan with a target names the target year too.
        const target =
          highlight.kind === "figure"
            ? highlight.target?.period
            : highlight.target && String(highlight.target.year);
        if (target) assert.ok(heading.includes(target), where);
      }
    }
  }
});

test("key heading before the record loads (format null): a plan", () => {
  const { highlight } = records.find(
    (entry) => entry.highlight && isActual(entry.highlight),
  );
  assert.equal(
    D.keyHeading(null, highlight),
    D.keyHeading("proposed_plan", highlight),
  );
});

test("text heading: by format, not by whether a 2025 value exists", () => {
  const report = D.narrativeHeading("performance", edition);
  const plan = D.narrativeHeading("proposed_plan", edition);
  assert.notEqual(report, plan);
  assert.ok(report.includes(String(reported)));
  assert.ok(plan.includes(String(edition)));
  for (const kind of formats)
    assert.equal(
      D.narrativeHeading(kind, edition),
      reportFormats.has(kind) ? report : plan,
    );
  // Plan formats with a 2025 value get the plan heading all the same.
  assert.ok(
    records.some(
      (entry) =>
        !reportFormats.has(entry.kind) &&
        entry.highlight &&
        isActual(entry.highlight),
    ),
  );
});

test("verdict: only for performance and target", () => {
  for (const kind of formats)
    assert.equal(D.showsVerdict(kind), kind === "performance_and_target");
  assert.equal(D.showsVerdict(null), false);
  // Other formats have verdicts in their text that the panel leaves to
  // the text.
  assert.ok(
    records.some(
      (entry) => entry.progress && entry.kind !== "performance_and_target",
    ),
  );
});

test("verdict repeated: only when the whole text shows and says it all", () => {
  const counts = { repeated: 0, kept: 0 };
  for (const { record, progress, kind } of records) {
    if (!progress || kind !== "performance_and_target") continue;
    const repeated = D.verdictRepeated(progress, record.narrative, readMoreAt);
    counts[repeated ? "repeated" : "kept"]++;
    const text = record.narrative.replace(/\s+/g, " ");
    if (repeated) {
      assert.ok(text.length <= readMoreAt, record.title);
      for (const part of [progress.printed, progress.planned, progress.actual])
        if (part) assert.ok(text.includes(part.replace(/\s+/g, " ")));
    }
    // A text behind "Read more" never replaces the verdict line.
    assert.equal(D.verdictRepeated(progress, record.narrative, 0), false);
    // Nor a text without the printed phrase.
    assert.equal(
      D.verdictRepeated(
        progress,
        record.narrative.replace(progress.printed, ""),
        Infinity,
      ),
      false,
    );
  }
  assert.ok(counts.repeated > 0 && counts.kept > 0, JSON.stringify(counts));
});

/** The points of a figure as figureTimeSeries reads them, by year. */
function printedPoints(figure) {
  return (T.figureTimeSeries(figure, reported, 1) ?? []).flatMap((series) =>
    series.points.map((point) => point),
  );
}

test("figure series: each group's values are printed values of its figure", () => {
  let groups = 0;
  for (const { record, highlight } of records)
    for (const figure of record.figures) {
      const view = H.figureSeriesHighlights(
        record,
        figure,
        reported,
        highlight,
      );
      if (view.kind !== "series") continue;
      const printed = printedPoints(figure);
      for (const entry of view.entries) {
        groups++;
        const points = [...entry.highlight.actual, ...entry.highlight.planned];
        assert.ok(points.length > 0, figure.label);
        for (const point of points)
          assert.ok(
            printed.some(
              (source) =>
                source.year === point.year &&
                // largerScale divides by 1,000 when the scale moves up.
                (Math.abs(source.value - point.value) < 1e-9 ||
                  Math.abs(source.value - point.value * 1000) < 1e-6),
            ),
            `${figure.label} ${point.year}: ${point.value}`,
          );
        if (view.domain !== undefined)
          assert.ok(
            points.every((point) => point.value <= view.domain),
            figure.label,
          );
      }
      // A shared scale only for groups of one unit.
      if (view.domain !== undefined) {
        const units = new Set(
          view.entries.map(({ highlight: entry }) =>
            [entry.percent, entry.scale, entry.currency, entry.measure].join(),
          ),
        );
        assert.equal(units.size, 1, figure.label);
      }
    }
  assert.ok(groups > 400, `${groups} groups`);
});

test("coverage: every series once, every table cell at least once", () => {
  for (const { record, highlight } of records) {
    const where = `${record.symbol}: ${record.title}`;
    const blocks = H.resultDetailBlocks(record, highlight, reported);
    // Figures: each figure is below, or only its key group is above.
    for (const figure of record.figures) {
      const block = blocks.figures.filter((entry) => entry.figure === figure);
      assert.ok(block.length <= 1, where);
      const view = H.figureSeriesHighlights(
        record,
        figure,
        reported,
        highlight,
      );
      const keyHere =
        highlight?.kind === "figure" && highlight.source === figure.label;
      if (view.kind === "table") {
        assert.equal(block.length, 1, `${where}: ${figure.label} as a table`);
        assert.equal(keyHere, false, where);
        continue;
      }
      // Each printed series is in one group; each group drawn once.
      const series = T.figureTimeSeries(figure, reported, 1);
      assert.equal(
        view.entries.reduce((sum, entry) => sum + entry.series, 0),
        series.length,
        `${where}: ${figure.label} series`,
      );
      const keys = view.entries.filter((entry) => entry.key);
      assert.equal(keys.length, keyHere ? 1 : 0, where);
      const below = block[0]?.entries ?? [];
      assert.equal(below.length + keys.length, view.entries.length, where);
      for (const entry of below) assert.equal(entry.key, false, where);
    }
    // Tables: each cell with a value in the key statement or below; a
    // table below is whole and says more than the key.
    const above = H.highlightCells(highlight, record.measures);
    const belowCells = blocks.tables.flatMap((entry) => entry.cells);
    const empty = (cell) => /^[\s–—-]*$/.test(cell.value);
    const dropped = record.measures.filter(
      (cell) => !above.has(cell) && !belowCells.includes(cell),
    );
    for (const cell of dropped) assert.ok(empty(cell), `${where}: dropped`);
    for (const entry of blocks.tables)
      assert.ok(
        entry.cells.some((cell) => !empty(cell)),
        `${where}: blank`,
      );
    for (const entry of blocks.tables) {
      const own = record.measures.filter(
        (cell) => cell.table === entry.table.label,
      );
      assert.deepEqual(entry.cells, own, `${where}: whole table`);
      assert.ok(
        entry.cells.some((cell) => !above.has(cell) && !empty(cell)),
        `${where}: only the key`,
      );
    }
    for (const entry of blocks.tables)
      assert.ok(record.tables.includes(entry.table), where);
    if (highlight?.kind === "statement") {
      // The cells above are the ones the statement shows.
      const texts = new Set(
        [
          highlight.text,
          highlight.target?.text,
          ...(highlight.otherRows ?? []).map((other) => other.text),
        ].filter(Boolean),
      );
      assert.ok(above.size > 0, where);
      for (const cell of above)
        assert.ok(
          texts.has(
            H.stripFootnoteMarkers(cell.value)
              .split("\n")
              .map((line) => line.replace(/\s+/g, " ").trim())
              .filter(Boolean)
              .join("\n"),
          ),
          where,
        );
    }
  }
});

test("series charts: every value of every series below the key value is on the page", () => {
  for (const { record, highlight } of records) {
    const blocks = H.resultDetailBlocks(record, highlight, reported);
    for (const { view, entries } of blocks.figures) {
      if (view.kind !== "series") continue;
      for (const entry of entries) {
        const html = renderToStaticMarkup(
          h(FigureSummary, {
            figure: entry.highlight,
            edition,
            detail: true,
            domain: view.domain,
          }),
        );
        const points = [...entry.highlight.actual, ...entry.highlight.planned];
        // A chart for two years or more (its name lists every value), the
        // values in words for one (E3).
        const years = new Set(points.map((point) => point.year));
        assert.equal(/role="img"/.test(html), years.size > 1);
        for (const point of points)
          assert.ok(
            html.includes(point.period),
            `${record.title}: ${point.period}`,
          );
      }
    }
  }
});

test("tables: every cell and every printed point of a figure table shows", () => {
  let tables = 0;
  for (const { record, highlight } of records) {
    const blocks = H.resultDetailBlocks(record, highlight, reported);
    for (const { table, cells } of blocks.tables) {
      tables++;
      const html = renderToStaticMarkup(
        h(MeasureTable, {
          measures: cells,
          label: table.label,
          highlightYear: reported,
        }),
      );
      for (const cell of cells) assert.ok(html.includes(`>${cell.year}<`));
      assert.equal(
        (html.match(/<tr\b/g) ?? []).length -
          (html.match(/<thead/g) ?? []).length,
        cells.length,
        table.label,
      );
    }
    for (const { figure, view } of blocks.figures) {
      if (view.kind !== "table") continue;
      tables++;
      const html = renderToStaticMarkup(
        h(FigureTable, { figure, reportedThrough: reported, label: "x" }),
      );
      const rows = T.figureDisplayRows(figure, reported);
      assert.equal(
        (html.match(/<tr\b/g) ?? []).length - 1,
        rows.length,
        figure.label,
      );
    }
  }
  assert.ok(tables > 300, `${tables} tables`);
});

test("result panel: no full page loads, no second chart design", () => {
  const panel = readFileSync(
    "src/components/variants/shared/card/ResultDetailPanel.tsx",
    "utf8",
  );
  assert.doesNotMatch(panel, /location\.assign/);
  assert.doesNotMatch(panel, /<BudgetResultDetails\b/);
  assert.doesNotMatch(panel, /\.toUpperCase\(\)/);
});
