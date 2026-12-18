import assert from "node:assert/strict";
import {
  objectiveSource,
  unitHeadingSource,
} from "./lib/programme-budget-sources.mjs";
import { verifyResultsExport } from "./lib/results-export.mjs";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [portalData, identityFile, expensesFile, annotationsFile] =
  process.argv.slice(2);
if (!portalData || !identityFile || !expensesFile || !annotationsFile) {
  throw new Error(
    "Usage: node scripts/import-programme-budget.mjs <PPB portal data directory> <2027 entity overlay JSON> <Open UN 2025 overview JSON> <2027 chart annotations JSON>",
  );
}
const edition = 2027;
const provenance = verifyResultsExport(
  portalData,
  identityFile,
  annotationsFile,
  edition,
);
const hashes = { results_export_manifest: provenance.sha256 };
function read(path, label) {
  const bytes =
    label === "open_un_financial_overview"
      ? readFileSync(path)
      : provenance.readInput(path);
  hashes[label] = createHash("sha256").update(bytes).digest("hex");
  return JSON.parse(bytes);
}
// The columns this importer reads that schema version 1 lacked: a missing
// column must stop the import, not read as undefined.
const requiredColumns = {
  ppb_figure_points: [
    "series_name_printed",
    "series_name_printed_source",
    "series_role",
    "label_text",
    "value_printed",
    "value_decimals",
    "value_cache",
    // Export 3: the value axis of each series (one scale per side).
    "series_chart_type",
    "series_axis",
    "series_axis_title",
    "series_axis_shown",
  ],
  results_figures: ["caption_position", "unit_line", "figure_notes"],
  results_performance_measures: ["row_index", "n_data_rows"],
  results_source_blocks: ["text_raw", "page", "page_miss_reason"],
  // Export 3: the office that does the work (Section 23 components, from
  // the caption of their deliverables table; annexes with their own
  // results, e.g. the Office of the Victims’ Rights Advocate).
  results_areas: ["implementing_entity", "implementing_entity_source"],
  results_performance_narratives: [
    "implementing_entity",
    "implementing_entity_source",
  ],
  results_source_notes: [
    "symbol",
    "result_position",
    "figure_label",
    "kind",
    "text",
    "paragraph_number",
    "paragraph_page",
    "figure_page",
  ],
};
function dataset(name) {
  const block = read(join(portalData, "ppb", name, `${edition}.json`), name);
  assert.equal(block.edition, edition);
  assert.equal(block.rows.length, block.n_rows);
  for (const column of requiredColumns[name] ?? [])
    assert(block.columns.includes(column), `${name} has no ${column}`);
  return block.rows.map((row) =>
    Object.fromEntries(
      block.columns.map((key, index) => [
        key,
        block.types[index] === "dict" && row[index] != null
          ? block.dict[key][row[index]]
          : row[index],
      ]),
    ),
  );
}
const identity = read(identityFile, "ppb_entity_dimension").entityDimension;
const expenses = read(expensesFile, "open_un_financial_overview");
assert.equal(identity.edition, edition);
assert.equal(expenses.meta.year, 2025);

const outline = dataset("document_outline");
const narratives = dataset("narratives");
const objectives = dataset("results_objectives");
const performance = dataset("results_performance_narratives");
const planned = dataset("results_areas");
const measures = dataset("results_performance_measures");
const figures = dataset("results_figures");
const figureLinks = dataset("results_figure_links");
const figurePoints = dataset("ppb_figure_points");
const sourceBlocks = dataset("results_source_blocks");
const sourceNotes = dataset("results_source_notes");
const annotations = read(annotationsFile, "chart_annotations");
const missingChartValues = new Set(
  annotations.missing.map((point) => JSON.stringify(point)),
);
const chartPercentages = new Map(
  annotations.percentages.map(([symbol, part, series, scale]) => [
    JSON.stringify([symbol, part, series]),
    scale,
  ]),
);
for (const name of ["narratives", "document_outline"]) {
  const source = identity.sourceFiles.find((item) =>
    item.path.includes(`/${name}/`),
  );
  assert.equal(
    hashes[name],
    source?.sha256,
    `The entity overlay was built against a different ${name} export.`,
  );
}

/** Offices without a priority area in the Open UN overview, with the area
 * the owner chose (December 2026). The Senior Representative (Iraq/Kuwait
 * missing persons and property, A/81/6 (Sect. 3)/Add.2) is a Sect. 3
 * political office like the others in "Maintenance of international peace
 * and security". */
const reviewedPriority = {
  "Senior Representative for the implementation of Security Council resolution 2792 (2025)":
    "Maintenance of international peace and security",
};
const usedReviewedPriority = new Set();
const priorities = [
  "Maintenance of international peace and security",
  "Promotion of sustained economic growth and sustainable development",
  "Effective coordination of humanitarian assistance efforts",
  "Effective functioning of the organization",
  "Drug control, crime prevention and combating terrorism",
  "Promotion and protection of human rights",
  "Promotion of international justice and law",
  "Development of Africa",
  "Disarmament",
];
assert.deepEqual(priorities.toSorted(), expenses.meta.priorities.toSorted());

const clean = (value) => String(value ?? "").trim();
// A chart label that is only a dash prints "no value". The Word charts
// type it in several ways: U+F02D (the Symbol-font minus, a private-use
// character that web fonts show as a box), U+2012 (figure dash), "_"
// (Figure 28.I, printed as a short dash) or "-". All become "–", the
// dash of the budget tables (R2). Any other private-use character stops
// the import.
const dashLabels = new Set(["\uF02D", "\u2012", "_", "-", "\u2014"]);
const dashStats = new Map();
function printedLabel(value) {
  const text = clean(value);
  if (dashLabels.has(text)) {
    const code = `U+${text.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`;
    dashStats.set(code, (dashStats.get(code) ?? 0) + 1);
    return "–";
  }
  assert(
    !/[\uE000-\uF8FF]/u.test(text),
    `Private-use character in a chart label: ${JSON.stringify(text)}`,
  );
  return text;
}

const nameKey = (value) =>
  clean(value)
    .normalize("NFKD")
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const slug = (value) => nameKey(value).replaceAll(" ", "-");
const leaf = (path) => clean(path).split(" > ").at(-1);
const plainHeading = (text) =>
  clean(text)
    .replace(/^(?:[IVXLCDM]+|\d+)[.)]\s+|^\([a-z]\)\s+/i, "")
    .replace(/^(?:Subprogramme|Component)\s+\d+\s*[-–—.:]\s*/i, "")
    .replace(
      /\s*[-–—]\s*A\.\s*Programmatic activities delivered through the regular programme of technical cooperation$/i,
      "",
    )
    .replace(
      /\s*[-–—]\s*(?:Objective|Regular budget resources|Strategy and external factors for \d+)$/i,
      "",
    );
const subprogrammeHeading = (text) => {
  const match = /^Subprogramme\s+(\d+)\s*[-–—.:]\s*(.+)$/i.exec(clean(text));
  return match && { number: Number(match[1]), name: clean(match[2]) };
};
const doc = (symbol, page) =>
  `https://documents.un.org/api/symbol/access?s=${encodeURIComponent(symbol)}&l=en&t=pdf${Number.isInteger(page) ? `#page=${page}` : ""}`;

const financeByCode = new Map(
  expenses.entities.map((entity) => [nameKey(entity.code), entity]),
);
const financeByName = Map.groupBy(expenses.entities, (entity) =>
  nameKey(entity.name),
);
const financeByBudgetLabel = Map.groupBy(
  expenses.records.filter(
    (record) =>
      record.budget_reporting_identity?.edition === edition &&
      record.budget_reporting_identity?.reportingYear === expenses.meta.year,
  ),
  (record) => nameKey(record.budget_reporting_identity.name),
);
const entitiesById = new Map(
  identity.entities.map((entity) => [entity.entityId, entity]),
);
const relationships = Map.groupBy(identity.relationships, (item) =>
  String(item.section),
);
const ownerBySection = new Map();
for (const [section, items] of relationships) {
  const owners = items.filter((item) => item.relationship === "section_owner");
  if (owners.length === 1)
    ownerBySection.set(section, entitiesById.get(owners[0].entityId));
}

const financeAliases = {
  "Ethics Office": "EO",
  UNEO: "EO",
  "RC system": "RCS",
  RCS: "RCS",
  "SEA Coordinator": "OSC-SEA",
  "SRSG-CAAC": "OSRSG-CAAC",
  "SRSG-SVC": "OSRSG-SVC",
  "SRSG-VAC": "OSRSG-VAC",
  UNOCT: "OCT",
  UNOMS: "OMBUD",
  "UNSDG SWEO": "SWEO",
  CMP: "CMP-CYPRUS",
};
const nameAliases = new Map(
  [
    [
      "Analytical Support and Sanctions Monitoring Team pursuant to resolutions 1526 (2004) and 2253 (2015) concerning Islamic State in Iraq and the Levant (Da’esh), Al-Qaida and the Taliban and associated individuals and entities",
      "ASM-AQMT",
    ],
    ["Office of the Focal Point for Delisting", "Focal Point"],
    // The 2027 Section 3/Add.2 fascicle documents the mission's rename.
    [
      "Mission of the Secretary-General’s Good Offices in Cyprus",
      "OSASG-Cyprus",
    ],
    [
      "Support for the implementation of Security Council resolution 1559 (2004)",
      "OSESG-SCRES1559",
    ],
  ].map(([name, code]) => [nameKey(name), code]),
);
function findFinance(entity) {
  const alias =
    financeAliases[entity.acronym] ??
    nameAliases.get(nameKey(entity.canonicalName));
  if (alias === "RCS") {
    const cells = expenses.records
      .filter((row) => row.original_code === "RCS")
      .map((row) => ({ priority_area: row.priority_area, amount: row.amount }));
    assert(
      cells.length,
      "The Resident Coordinator system has no original-code records.",
    );
    return { code: "RCS", name: entity.canonicalName, cells };
  }
  const code = financeByCode.get(nameKey(alias ?? entity.acronym));
  if (code) return code;
  const budgetCodes = new Set(
    (financeByBudgetLabel.get(nameKey(entity.canonicalName)) ?? []).map(
      (record) => record.code,
    ),
  );
  if (budgetCodes.size === 1)
    return financeByCode.get(nameKey([...budgetCodes][0]));
  const matches = financeByName.get(nameKey(entity.canonicalName));
  return matches?.length === 1 ? matches[0] : undefined;
}
const headingFor = new Map();
for (const row of outline.filter((row) => row.node_kind === "heading")) {
  const key = `${row.symbol}|${nameKey(plainHeading(row.text))}`;
  const values = headingFor.get(key) ?? [];
  values.push(row);
  headingFor.set(key, values);
}
const outlineByPosition = new Map(
  outline.map((row) => [`${row.symbol}|${row.position}`, row]),
);

const outlineBySymbol = Map.groupBy(outline, (row) => row.symbol);

const unitKey = (row) =>
  JSON.stringify([
    row.symbol,
    row.unit_type,
    row.unit_no,
    nameKey(row.unit_name),
  ]);
const resultKey = (row) =>
  JSON.stringify([
    row.context,
    nameKey(row.result_title),
    clean(row.result_label),
  ]);
const units = new Map();
function unit(row) {
  const key = unitKey(row);
  if (!units.has(key)) {
    units.set(key, { row, objectives: [], strategy: [], results: new Map() });
  }
  return units.get(key);
}
function result(row) {
  const owner = unit(row);
  const exact = resultKey(row);
  const sameTitle = [...owner.results.values()].filter(
    (item) =>
      item.context === row.context &&
      nameKey(item.title) === nameKey(row.result_title),
  );
  if (owner.results.has(exact)) return owner.results.get(exact);
  if (
    sameTitle.length === 1 &&
    nameKey(row.result_title) &&
    (!row.result_label || !sameTitle[0].label)
  ) {
    return sameTitle[0];
  }
  const item = {
    context: row.context,
    label: clean(row.result_label),
    title: clean(row.result_title),
    symbol: row.symbol,
    narrative: "",
    measures: [],
    figures: [],
  };
  Object.defineProperty(item, "positions", { value: new Set() });
  Object.defineProperty(item, "narrativeLines", { value: new Set() });
  Object.defineProperty(item, "tableRows", { value: new Map() });
  owner.results.set(exact, item);
  return item;
}
// Every row of a result names the document position of its heading
// (result_position); the source blocks hang on that position.
function ownResult(row) {
  const item = result(row);
  assert.equal(
    item.symbol,
    row.symbol,
    `Result spans documents: ${row.symbol}`,
  );
  assert(
    Number.isInteger(row.result_position),
    `No result position: ${row.symbol}, ${row.result_title}`,
  );
  item.positions.add(row.result_position);
  return item;
}
for (const row of objectives)
  unit(row).objectives.push(clean(row.objective_text));
const partKinds = new Set([
  "performance_and_target",
  "performance",
  "proposed_plan",
  "planned_results",
  "response_provided",
  "response_expected",
  "other",
]);
for (const row of [...performance, ...planned]) {
  const item = ownResult(row);
  item.narrative = clean(row.narrative);
  item.performanceYear = row.performance_year ?? undefined;
  // The printed part of the budget the result stands in. Recorded only:
  // the site's status rule does not read it (owner decision D1).
  assert(
    partKinds.has(row.ppb_part_kind),
    `Unknown part: ${row.ppb_part_kind}`,
  );
  item.part = {
    kind: row.ppb_part_kind,
    heading: clean(row.ppb_part_heading),
    ...(clean(row.ppb_container_heading)
      ? { container: clean(row.ppb_container_heading) }
      : {}),
    ...(clean(row.annex_heading) ? { annex: clean(row.annex_heading) } : {}),
  };
  for (const position of clean(row.narrative_positions).split("|"))
    if (position) item.narrativeLines.add(Number(position));
  // The office that does the work, as printed (export 3): set for the
  // Section 23 components and for annexes that are an office's own unit.
  const implementing = clean(row.implementing_entity);
  assert.equal(
    Boolean(implementing),
    Boolean(clean(row.implementing_entity_source)),
    `Implementing entity without its source: ${row.symbol} ${row.result_title}`,
  );
  if (implementing) {
    const entity = {
      name: implementing,
      source: clean(row.implementing_entity_source),
    };
    if (item.implementingEntity)
      assert.deepEqual(
        item.implementingEntity,
        entity,
        `Two implementing entities: ${row.symbol} ${row.result_title}`,
      );
    item.implementingEntity = entity;
  }
}
// Section 23 is the regular programme of technical cooperation: every one
// of its results names the office that does the work (R10).
for (const row of [...performance, ...planned])
  if (String(row.section) === "23")
    assert(
      clean(row.implementing_entity),
      `Section 23 result without an implementing entity: ${row.result_title}`,
    );
for (const row of measures) {
  const item = ownResult(row);
  const table = clean(row.table_label);
  assert(table, `Measure without table: ${row.symbol}, ${row.result_title}`);
  assert(
    Number.isInteger(row.row_index) && row.row_index >= 1,
    `Measure without row: ${row.symbol} ${table}`,
  );
  const rows = item.tableRows.get(table) ?? {
    position: row.table_position,
    caption: row.table_caption_position,
    unit: clean(row.unit_line),
    notes: clean(row.table_notes),
    rows: row.n_data_rows,
  };
  assert.equal(rows.rows, row.n_data_rows, `Row count differs in ${table}`);
  item.tableRows.set(table, rows);
  const value = clean(row.value_text ?? row.value_raw);
  if (!value) continue;
  item.measures.push({
    label: clean(row.measure_title ?? row.table_label),
    table,
    // A table with two data rows prints two cells per year; each keeps
    // its row (B3), so none is merged into or lost behind the other.
    ...(row.n_data_rows > 1 ? { row: row.row_index } : {}),
    year: row.calendar_year,
    type: row.value_type,
    value,
  });
}
const figureKey = (row) =>
  JSON.stringify([row.symbol, nameKey(row.figure_label)]);
const linksByFigure = Map.groupBy(
  figureLinks.filter(
    (row) => row.link_status === "linked_label" && row.figure_label,
  ),
  figureKey,
);
const pointsByFigure = Map.groupBy(figurePoints, figureKey);
for (const row of figures) {
  const item = ownResult(row);
  const key = figureKey(row);
  const matches = linksByFigure.get(key) ?? [];
  const chartParts =
    matches.length === 1 ? clean(matches[0].chart_parts).split("|") : [];
  // Template series ("Dividers") are layout, not data (A13).
  const allPoints = (pointsByFigure.get(key) ?? []).filter((point) =>
    chartParts.includes(point.chart_part),
  );
  assert(
    allPoints.every(
      (point) =>
        point.series_role === "data" ||
        (point.series_role === "template" && point.value === null),
    ),
    `Unknown series role or template value: ${row.figure_label}`,
  );
  const points = allPoints.filter((point) => point.series_role === "data");
  const series = Map.groupBy(points, (point) =>
    JSON.stringify([point.chart_part, point.series_index]),
  );
  item.figures.push({
    label: clean(row.figure_label),
    title: clean(row.measure_title),
    subtitle: clean(row.measure_subtitle),
    // As printed: "Figure 9.I – Performance measure: …", the unit line
    // ("(Millions)") and the notes under the chart (A5, B4).
    caption: clean(row.figure_caption),
    ...(clean(row.unit_line) ? { unit: clean(row.unit_line) } : {}),
    ...(clean(row.figure_notes) ? { notes: clean(row.figure_notes) } : {}),
    position: row.caption_position,
    series: [...series.values()].map((values) => {
      const first = values[0];
      const percentageScale = chartPercentages.get(
        JSON.stringify([first.symbol, first.chart_part, first.series_index]),
      );
      // The value axis of the series (export 3): the chart draws one scale
      // per side, never one shared scale for two units (29 figures print
      // valued series on two sides, e.g. Fig. 31.II.II: a count on the
      // left, a percentage on the right).
      assert(
        values.every(
          (point) =>
            point.series_axis === first.series_axis &&
            point.series_axis_title === first.series_axis_title &&
            point.series_chart_type === first.series_chart_type,
        ) && ["left", "right", "bottom", "top"].includes(first.series_axis),
        `Axis differs within a series or is unknown: ${row.figure_label}`,
      );
      const printed = clean(first.series_name_printed);
      const data = clean(first.series_name);
      const nameSource = first.series_name_printed_source;
      assert(
        values.every(
          (point) =>
            point.series_name_printed === first.series_name_printed &&
            point.series_name_printed_source === nameSource,
        ) && [null, "legend", "axis_title"].includes(nameSource),
        `Series name differs within a series: ${row.figure_label}`,
      );
      return {
        // The name the chart prints: its legend entry, or the axis title
        // of its value axis (R3: 3.V.III, 12.V, 31.II.II). The chart
        // data's own name stays for reading "(actual)" and "(planned)",
        // never for display.
        name: printed,
        ...(nameSource === "axis_title" ? { nameFrom: "axis title" } : {}),
        ...(data !== printed ? { dataName: data } : {}),
        ...(percentageScale ? { percent: true } : {}),
        // "left"/"bottom" is the main value axis, "right"/"top" the
        // second one.
        axis: ["right", "top"].includes(first.series_axis)
          ? "secondary"
          : "primary",
        ...(clean(first.series_axis_title)
          ? { axisTitle: clean(first.series_axis_title) }
          : {}),
        chartType: clean(first.series_chart_type),
        points: values.map((point) => {
          // Null: the budget prints no value here ("–", a placeholder or
          // no label; A4). It stays "no value", never 0.
          const missing =
            point.value === null ||
            missingChartValues.has(
              JSON.stringify([
                point.symbol,
                point.chart_part,
                point.series_index,
                point.point_index,
              ]),
            );
          const value = missing
            ? null
            : percentageScale === 100
              ? Number((point.value * 100).toPrecision(10))
              : point.value;
          // The export prints a value exactly where it has one.
          assert.equal(
            point.value_printed === null,
            point.value === null,
            `value_printed and value disagree: ${row.figure_label} ${point.category}`,
          );
          // As printed (R7): the label as typed ("2 963", "25 257a",
          // "–"), else the number the chart prints for its field code
          // (value_printed: "98.7", "$5.31", "44.5").
          const typed =
            clean(point.label_text) && !/\[[A-Z ]+\]/.test(point.label_text)
              ? printedLabel(point.label_text)
              : undefined;
          // "format_dash": the number format prints 0 as "–".
          const shown =
            typed ??
            point.value_printed ??
            (point.value_source === "format_dash" ? "–" : undefined);
          return {
            category: clean(point.category),
            value,
            ...(shown !== undefined ? { printed: shown } : {}),
            // Decimals the chart prints, when it prints the value in the
            // unit of `value` (not "44.5" for 44,532,212 under a display
            // unit of millions).
            ...(value !== null &&
            sameUnit(point.value_printed, value, point.value_decimals)
              ? { decimals: point.value_decimals }
              : {}),
          };
        }),
      };
    }),
  });
}

/** The printed number ("98.7", "23%", "1 567") is the value in the same
 * unit, rounded to the printed decimals. */
function sameUnit(printed, value, decimals) {
  if (printed === null || !Number.isInteger(decimals)) return false;
  const number = Number(printed.replace(/[\s,$%]/g, ""));
  if (!Number.isFinite(number)) return false;
  return Math.abs(number - value) <= 0.5 * 10 ** -decimals * (1 + 1e-9);
}

// Traceability (C1, C2): every printed block of a result with its page
// and its text as the Word file holds it (paragraph numbers, "(a)"
// markers, glued note letters), for the citation line and "Show
// original". Images carry no text and are left out.
const blocksByResult = Map.groupBy(
  sourceBlocks.filter((block) => block.role !== "image"),
  (block) => `${block.symbol}|${block.result_position}`,
);
const pageOf = (block) => (Number.isInteger(block?.page) ? block.page : null);
// "Show original" shows this text: a block without it stops the import
// (R10), never an empty original.
function rawText(block) {
  assert(
    typeof block.text_raw === "string" && block.text_raw.trim(),
    `Source block without raw text: ${block.symbol} ${block.position} (${block.role})`,
  );
  return block.text_raw;
}
function sourceBlock(block) {
  return {
    role: block.role,
    position: block.position,
    page: pageOf(block),
    ...(pageOf(block) === null
      ? { missReason: clean(block.page_miss_reason) || "unknown" }
      : {}),
    ...(clean(block.paragraph_number)
      ? { number: clean(block.paragraph_number) }
      : {}),
    ...(Number.isInteger(block.instrument_position)
      ? { instrument: block.instrument_position }
      : {}),
    ...(clean(block.markers) ? { markers: clean(block.markers) } : {}),
    raw: rawText(block),
    ...(clean(block.footnotes) ? { footnotes: clean(block.footnotes) } : {}),
  };
}
// Section 23 (regular programme of technical cooperation): each of its
// results says which result of the implementing office's own section it
// contributes to, in its printed heading, e.g. "… – Improved economic and
// financial governance … – (Result 3 of subprogramme 1 (A/81/6 (Sect.
// 18)))" or "… – (Programme performance in 2025 of subprogramme 3 (A/81/6
// (Sect. 21)))". One record can name up to five. `contributesTo` holds
// each printed cross-reference; the site links the result to the one it
// contributes to. These are results of their own (owner,
// 7 Dec 2026). The printed spelling varies ("Sect.9", "A/81/6 Sect.
// 19)))", "performance in 2025, …"), so the pattern is loose; every
// Section 23 record must have at least one, and every "(A/81/6 …" in its
// heading must be read (R10).
const crossReferenceStats = { records: 0, references: 0 };
// Reviewed: Section 23 response blocks printed with no title and no
// cross-reference. Their heading is the block heading itself; the result
// names no result of the office's own section (A/81/6 (Sect. 23), para.
// 23.127, ECA energy security: the text names subprogramme 3 and
// subprogramme 7, component 5, but prints no "Result N of" reference).
const untitledResponses = new Set([
  "A/81/6 (Sect. 23)|Responses provided to member States’ requests for support in 2025",
]);
const crossReferencePattern =
  /\((Result (\d+) of|Programme performance in (\d{4}),? (?:of )?)\s*subprogramme (\d+)(?:, component (\d+))? \(A\/\d+\/\d+ \(?Sect\. ?(\d+[A-Z]?)\)\)\)?/g;
function crossReferencesOf(item, blocks) {
  const heading = blocks.find((block) => block.role === "result_heading");
  const text = flat(heading ? rawText(heading) : "");
  const sectionTwentyThree = / \(Sect\. 23\)$/.test(item.symbol);
  const matches = [...text.matchAll(crossReferencePattern)];
  if (!sectionTwentyThree) {
    assert.equal(
      matches.length,
      0,
      `Cross-reference outside Section 23: ${item.symbol} ${item.title}`,
    );
    return [];
  }
  if (
    matches.length === 0 &&
    untitledResponses.has(`${item.symbol}|${clean(text)}`)
  ) {
    crossReferenceStats.records += 1;
    return [];
  }
  assert(
    matches.length > 0,
    `Section 23 result without a printed cross-reference: ${item.title}`,
  );
  assert.equal(
    matches.length,
    text.match(/\(A\/\d+\/\d+ /g)?.length,
    `Unread cross-reference in Section 23 heading: ${text}`,
  );
  crossReferenceStats.records += 1;
  crossReferenceStats.references += matches.length;
  return matches.map((match) => {
    // The printed title is the " – " part just before the cross-reference.
    const title = text.slice(0, match.index).split(" – ").at(-2)?.trim();
    assert(title, `No title before cross-reference: ${match[0]}`);
    return {
      section: match[6],
      subprogramme: Number(match[4]),
      ...(match[5] ? { component: Number(match[5]) } : {}),
      label: match[2]
        ? `Result ${match[2]}`
        : `Programme performance in ${match[3]}`,
      title,
      printed: match[0],
    };
  });
}
// Reviewed notes on printed figures whose chart and text disagree
// (results_source_notes, export 3; Figure 17.II prints 57 in the chart and
// 14 per cent in para. 17.29). Joined on (symbol, result position); every
// note must reach a result that holds its figure.
const notesByResult = Map.groupBy(
  sourceNotes.filter((note) => note.result_position !== null),
  (note) => `${note.symbol}|${note.result_position}`,
);
const usedNotes = new Set();
function notesOf(item) {
  return [...item.positions].flatMap((position) =>
    (notesByResult.get(`${item.symbol}|${position}`) ?? []).map((note) => {
      assert(
        item.figures.some(
          (figure) => figure.label === clean(note.figure_label),
        ),
        `Source note on a figure the result does not hold: ${note.symbol} ${note.figure_label}`,
      );
      for (const key of ["kind", "text"])
        assert(clean(note[key]), `Source note without ${key}: ${note.symbol}`);
      assert(
        Number.isInteger(note.paragraph_page) &&
          Number.isInteger(note.figure_page),
        `Source note without pages: ${note.symbol} ${note.figure_label}`,
      );
      // The export types the paragraph number as a number (17.29): the
      // printed one comes from the result's own blocks.
      const paragraph = blocksOf(item).find(
        (block) =>
          block.paragraph_number &&
          Number(clean(block.paragraph_number)) === note.paragraph_number,
      );
      assert(
        paragraph && pageOf(paragraph) === note.paragraph_page,
        `Source note paragraph ${note.paragraph_number} is not a block of its result on p. ${note.paragraph_page}: ${note.symbol}`,
      );
      usedNotes.add(note);
      return {
        kind: clean(note.kind),
        figure: clean(note.figure_label),
        text: clean(note.text),
        paragraph: clean(paragraph.paragraph_number),
        paragraphPage: note.paragraph_page,
        figurePage: note.figure_page,
      };
    }),
  );
}
// The last paragraph of most result narratives only points to the
// performance measure ("3.I.100 Progress towards the objective is
// presented in the performance measure below (see table 3.I.16)."). The
// measure may not stand below it on the site, so the reading text drops
// it (owner, 10 Dec 2026). The source blocks keep it: "Show original"
// stays the printed text. A pointer to another document (A/81/6 (Sect.
// 23), paras 23.93 and 23.95: "…in the proposed programme budget for 2027
// (A/81/6 (Sect. 16))") is kept: it tells where the figures are.
const objectivePointer =
  /^(?:[\dA-Z]+(?:\.[\dIVXA-Z]+)*\.?\s+)?(?:Expected )?progress towards the objective\b/i;
const pointerStats = { dropped: 0, kept: 0 };
function withoutObjectivePointer(narrative) {
  const lines = narrative.split("\n");
  const isPointer = (line) =>
    objectivePointer.test(line) && line.includes("presented in");
  // Only ever the last paragraph, never the only one.
  for (const line of lines.slice(0, -1))
    assert(!isPointer(line), `Pointer paragraph not last: ${line}`);
  if (!isPointer(lines.at(-1))) return narrative;
  assert(lines.length > 1, `Narrative is only a pointer: ${narrative}`);
  if (lines.at(-1).includes("(A/81/6")) {
    pointerStats.kept += 1;
    return narrative;
  }
  pointerStats.dropped += 1;
  return lines.slice(0, -1).join("\n");
}
const linkStats = { narrative: 0, heading: 0, instrument: 0, none: 0 };
function blocksOf(item) {
  return [...item.positions]
    .flatMap((position) => {
      const found = blocksByResult.get(`${item.symbol}|${position}`);
      assert(found?.length, `No source blocks: ${item.symbol} ${position}`);
      return found;
    })
    .toSorted((a, b) => a.position - b.position);
}
function attachSources(item) {
  const blocks = blocksOf(item);
  const narrativeBlocks = blocks.filter((block) =>
    item.narrativeLines.has(block.position),
  );
  assert.equal(
    narrativeBlocks.length,
    item.narrativeLines.size,
    `Narrative lines without a block: ${item.symbol} ${item.title}`,
  );
  // The reading text is the blocks' clean text, line by line.
  assert.equal(
    narrativeBlocks.map((block) => clean(block.text)).join("\n"),
    item.narrative,
    `Narrative differs from its blocks: ${item.symbol} ${item.title}`,
  );
  item.narrative = withoutObjectivePointer(item.narrative);
  item.blocks = blocks.map((block) => ({
    ...sourceBlock(block),
    ...(item.narrativeLines.has(block.position) ? { narrative: true } : {}),
  }));
  const references = crossReferencesOf(item, blocks);
  if (references.length) item.contributesTo = references;
  const notes = notesOf(item);
  if (notes.length) item.sourceNotes = notes;
  // The link opens the page that holds the result's own text: its first
  // narrative line, else its heading, else its first table or figure.
  const heading = blocks.find((block) => block.role === "result_heading");
  const linked =
    [
      ["narrative", narrativeBlocks.find((block) => pageOf(block) !== null)],
      ["heading", pageOf(heading) !== null ? heading : undefined],
      ["instrument", blocks.find((block) => pageOf(block) !== null)],
    ].find(([, block]) => block) ?? [];
  linkStats[linked[0] ?? "none"] += 1;
  if (linked[1]) {
    item.page = pageOf(linked[1]);
    item.source = doc(item.symbol, item.page);
  } else {
    item.pageMissReason = clean(heading?.page_miss_reason) || "no block page";
  }
  const byPosition = new Map(blocks.map((block) => [block.position, block]));
  item.tables = [...item.tableRows].map(([label, table]) => {
    const caption =
      byPosition.get(table.caption) ?? byPosition.get(table.position);
    assert(caption, `No caption block: ${item.symbol} ${label}`);
    return {
      label,
      position: caption.position,
      page: pageOf(caption),
      rows: table.rows,
      ...(table.unit ? { unit: table.unit } : {}),
      ...(table.notes ? { notes: table.notes } : {}),
    };
  });
  for (const figure of item.figures) {
    const caption = byPosition.get(figure.position);
    assert(caption, `No caption block: ${item.symbol} ${figure.label}`);
    figure.page = pageOf(caption);
    if (figure.page !== null) figure.source = doc(item.symbol, figure.page);
  }
}

// Objective and strategy paragraphs: the document outline holds each
// printed paragraph with its page (no separate raw text: the outline text
// keeps the paragraph number and list markers).
const flat = (value) => clean(value).replace(/\s+/g, " ");
const outlineText = (row) => ({
  position: row.position,
  page: pageOf(row),
  text: clean(row.text),
});
const objectiveStats = { found: 0 };
function objectiveBlocks(symbol, text) {
  const same = (outlineBySymbol.get(symbol) ?? []).filter(
    (row) => row.node_kind === "text" && flat(row.text) === flat(text),
  );
  // Some fascicles file the objective under "programme_performance".
  const objective = same.filter((row) => row.family === "objective");
  const rows = objective.length ? objective : same;
  const pages = new Set(rows.map(pageOf));
  // Fail loudly (R10): an objective without a unique printed page would
  // show a citation without a page and without a "page not located" note.
  assert(
    rows.length && pages.size === 1,
    `Objective not found once in the outline: ${symbol}: ${text.slice(0, 80)} (${rows.length} rows, pages ${[...pages].join(", ")})`,
  );
  objectiveStats.found += 1;
  return [outlineText(rows[0])];
}
// A strategy extract can skip blocks inside its span (results, tables):
// each of its lines is matched, in order, to a text row of the span.
function strategyBlocks(item) {
  const rows = (outlineBySymbol.get(item.symbol) ?? []).filter(
    (row) =>
      row.node_kind === "text" &&
      row.position >= item.position_start &&
      row.position <= item.position_end,
  );
  let at = 0;
  return clean(item.text)
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => {
      while (at < rows.length && flat(rows[at].text) !== flat(line)) at += 1;
      assert(
        at < rows.length,
        `Strategy line not in the outline: ${item.symbol} ${item.unit_path}: ${line.slice(0, 80)}`,
      );
      return outlineText(rows[at++]);
    });
}

const strategy = narratives.filter((row) => row.family === "strategy");
const strategyByPath = Map.groupBy(
  strategy,
  (row) => `${row.symbol}|${nameKey(plainHeading(leaf(row.unit_path)))}`,
);
const usedStrategy = new Set();
const defaultHosts = {
  3: "DPPA",
  5: "DPO",
  8: "OLA",
  18: "ECA",
  24: "OHCHR",
  27: "OCHA",
};
const entityLabels = new Map();
for (const item of identity.relationships) {
  if (
    ["project_responsibility", "implementing_entity"].includes(
      item.relationship,
    )
  )
    continue;
  const entity = entitiesById.get(item.entityId);
  for (const label of [
    entity.canonicalName,
    item.sourceLabel,
    ...entity.aliases,
  ]) {
    entityLabels.set(`${item.section}|${nameKey(label)}`, entity);
  }
}
function ownerOf(row) {
  if (String(row.section) === "23" && row.unit_type === "component") {
    const headings =
      headingFor.get(`${row.symbol}|${nameKey(row.unit_name)}`) ?? [];
    const parents = new Set(
      headings.flatMap((heading) =>
        clean(heading.unit_path)
          .split(" > ")
          .map(plainHeading)
          .filter((name) =>
            [
              "Sectoral advisory services",
              "Regional and subregional advisory services",
            ].includes(name),
          ),
      ),
    );
    assert.equal(parents.size, 1, `Ambiguous advisory owner: ${row.unit_name}`);
    return { canonicalName: [...parents][0] };
  }
  const named = entityLabels.get(`${row.section}|${nameKey(row.unit_name)}`);
  if (named) return named;
  const wholeSection = ownerBySection.get(row.section);
  if (wholeSection) return wholeSection;
  const host = defaultHosts[row.section];
  if (
    host &&
    ["subprogramme", "component", "section"].includes(row.unit_type)
  ) {
    return entitiesById.get(
      relationships
        .get(row.section)
        .find((item) => entitiesById.get(item.entityId)?.acronym === host)
        .entityId,
    );
  }
  const matches = financeByName.get(nameKey(row.unit_name));
  const finance = matches?.length === 1 ? matches[0] : undefined;
  return { canonicalName: clean(row.unit_name), acronym: finance?.code };
}
function componentParent(row, headings) {
  const parents = new Map();
  for (const heading of headings) {
    const parent = clean(heading.unit_path)
      .split(" > ")
      .map(subprogrammeHeading)
      .filter(Boolean)
      .at(-1);
    if (parent) parents.set(parent.number, parent);
  }
  assert(
    parents.size <= 1,
    `Ambiguous subprogramme for ${row.symbol}: ${row.unit_name}`,
  );
  return parents.values().next().value;
}

const entities = new Map();
/** The site identifier and code of an office (from its finance code). */
function entityKey(identity) {
  const finance = findFinance(identity);
  const code =
    finance?.code === "OSASG-Cyprus"
      ? "GOM-Cyprus"
      : (finance?.code ?? identity.acronym);
  return { finance, code, id: slug(code ?? identity.canonicalName) };
}
function getEntity(identity) {
  const { finance, code, id } = entityKey(identity);
  const name = identity.canonicalName;
  const existing = entities.get(id);
  if (existing) {
    assert.equal(existing.name, name, `Conflicting entity identifier: ${id}`);
    return existing;
  }
  const amounts = new Map();
  for (const cell of finance?.cells ?? []) {
    amounts.set(
      cell.priority_area,
      (amounts.get(cell.priority_area) ?? 0) + cell.amount,
    );
  }
  const fromData = priorities.filter(
    (priority) => (amounts.get(priority) ?? 0) > 0,
  );
  // A reviewed priority area for an office that the Open UN overview gives
  // none (owner decision, December 2026). Fails loudly once the data gives
  // one: then remove the entry.
  const reviewed = reviewedPriority[name];
  if (reviewed) {
    assert.deepEqual(
      fromData,
      [],
      `${name}: the data now gives ${fromData.join(", ")}; remove its reviewedPriority entry`,
    );
    assert(priorities.includes(reviewed), `${name}: unknown area ${reviewed}`);
    usedReviewedPriority.add(name);
  }
  const mappedPriorities = reviewed ? [reviewed] : fromData;
  const mainPriority =
    mappedPriorities.toSorted(
      (a, b) => (amounts.get(b) ?? 0) - (amounts.get(a) ?? 0),
    )[0] ?? null;
  const item = {
    id,
    code: code ?? null,
    name,
    kind: [
      "Sectoral advisory services",
      "Regional and subregional advisory services",
    ].includes(name)
      ? "budget-unit"
      : "entity",
    priorities: mappedPriorities,
    mainPriority,
    overview: [],
    subprogrammes: new Map(),
  };
  entities.set(id, item);
  return item;
}
function getSubprogramme(entity, row, number, name) {
  let id = `${String(row.section).toLowerCase()}-sp-${number}`;
  if (/^Component\s+\d+[.]?$/i.test(name)) {
    const descriptions = new Set(
      (outlineBySymbol.get(row.symbol) ?? [])
        .filter((heading) => heading.node_kind === "heading")
        .map((heading) => subprogrammeHeading(heading.text))
        .filter(
          (programme) =>
            programme?.number === number &&
            !/^Component\s+\d+[.]?$/i.test(programme.name),
        )
        .map((programme) => programme.name),
    );
    assert.equal(
      descriptions.size,
      1,
      `Missing or ambiguous descriptive subprogramme title: ${row.symbol}, ${number}`,
    );
    name = [...descriptions][0];
  }
  const current = entity.subprogrammes.get(id);
  // Historical performance annexes can use an earlier programme structure.
  // Equal numbers with different names must not inherit the current programme's
  // results, expenditure allocation or mandate scope.
  if (
    current &&
    nameKey(current.name) !== nameKey(name) &&
    current.name !== "Component 1" &&
    name !== "Component 1"
  ) {
    id = `${id}-${slug(name)}`;
  }
  const item = entity.subprogrammes.get(id) ?? {
    id,
    number,
    name,
    sections: [],
  };
  if (item.name === "Component 1" && name !== "Component 1") item.name = name;
  entity.subprogrammes.set(id, item);
  return item;
}
function addContent(entity, row, name, parent, content) {
  const section = {
    name,
    symbol: row.symbol,
    section: String(row.section),
    ...(name &&
    (row.unit_type === "component" || /^Component\s+\d+\b/i.test(name))
      ? { component: name }
      : {}),
    ...content,
  };
  if (parent) {
    const sub = getSubprogramme(entity, row, parent.number, parent.name);
    sub.sections.push(section);
  } else {
    entity.overview.push(section);
  }
}

for (const { row, objectives: objectiveTexts, results } of units.values()) {
  const entity = getEntity(ownerOf(row));
  const key = `${row.symbol}|${nameKey(row.unit_name)}`;
  const headings = headingFor.get(key) ?? [];
  const referenced =
    objectiveSource(outlineBySymbol.get(row.symbol) ?? [], objectiveTexts) ??
    unitHeadingSource(headings);
  const parent =
    row.unit_type === "subprogramme" && /^\d+$/.test(row.unit_no)
      ? { number: Number(row.unit_no), name: row.unit_name }
      : row.unit_type === "component"
        ? componentParent(row, headings)
        : undefined;
  const strategies = strategyByPath.get(key) ?? [];
  if (row.unit_type === "section") {
    const exact = strategy.filter((item) => item.symbol === row.symbol);
    if (exact.length === 1 && !strategies.includes(exact[0]))
      strategies.push(exact[0]);
  }
  for (const item of strategies) usedStrategy.add(item);
  const heading =
    row.unit_type === "component" || !parent || row.unit_name === "Component 1"
      ? clean(row.unit_name)
      : "";
  for (const item of results.values()) attachSources(item);
  // The extraction can emit a heading or footnote without a result body.
  const showableResults = [...results.values()].filter(
    (item) => item.narrative || item.measures.length || item.figures.length,
  );
  const objectiveList = [...new Set(objectiveTexts.filter(Boolean))];
  const strategyList = strategies.filter((item) => clean(item.text));
  addContent(entity, row, heading, parent, {
    source: doc(row.symbol, referenced?.page),
    objectives: objectiveList,
    strategy: strategyList.map((item) => clean(item.text)),
    origin: {
      objectives: objectiveList.map((text) =>
        objectiveBlocks(row.symbol, text),
      ),
      strategy: strategyList.map(strategyBlocks),
    },
    performance: showableResults.filter(
      (item) => item.context === "performance",
    ),
    planned: showableResults.filter((item) => item.context === "planned"),
  });
}

for (const item of strategy) {
  if (usedStrategy.has(item) || !clean(item.text)) continue;
  const heading = leaf(item.unit_path);
  const programme = subprogrammeHeading(heading);
  const owner = ownerOf({
    ...item,
    unit_name: plainHeading(heading),
    unit_type: programme ? "subprogramme" : "entity",
  });
  const known =
    ownerBySection.has(item.section) ||
    entityLabels.has(`${item.section}|${nameKey(plainHeading(heading))}`) ||
    (programme && defaultHosts[item.section]);
  // A fascicle-level narrative in a section shared by several entities is not
  // attributed without a printed owner.
  if (!known) continue;
  const entity = getEntity(owner);
  const source = outlineByPosition.get(`${item.symbol}|${item.position_start}`);
  addContent(entity, item, programme ? "" : plainHeading(heading), programme, {
    source: doc(item.symbol, source?.page),
    objectives: [],
    strategy: [clean(item.text)],
    origin: { objectives: [], strategy: [strategyBlocks(item)] },
    performance: [],
    planned: [],
  });
  usedStrategy.add(item);
}

// "Mandates and background", the first part of each office's "Overall
// orientation" (A/81/6 (Sect. 3), paras 3.I.1–3.I.2: "The Department of
// Political and Peacebuilding Affairs is responsible for…"). The site
// shows it on the office panel (owner, 10 Dec 2026). Each text joins its
// office, in this order:
// 1. the entity overlay: the one office whose relationship cites this
//    text as evidence (an "implementing_entity" relationship does not
//    own a text, as in ownerOf);
// 2. else the rule that places the results (ownerOf): the office that
//    its printed heading names (the special political missions of
//    Sect. 3/Add.2–4), else the one office of its section. That office
//    must be in the snapshot.
// The overview of a section with several offices (Sect. 29 "Overview",
// Sect. 35 "Overall orientation") is a text of the whole section: it goes
// to `sectionTexts`. Any other text that joins no office stops the import.
const paragraphNumberStart =
  /^(?:\d{1,3}[A-Z]?(?:\.(?:[IVXLCDM]+|\d+))*\.\d+\.?|[A-Z]\.\d+\.?|\d{1,3}\.)\s+/u;
const backgroundOwners = Map.groupBy(
  identity.relationships.filter(
    (item) =>
      item.evidence?.evidenceKind === "mandates_and_background" &&
      item.relationship !== "implementing_entity",
  ),
  (item) => `${item.evidence.symbol}|${item.evidence.positionStart}`,
);
const sectionOverviewHeadings = new Set(["Overview", "Overall orientation"]);
const unplacedBackground = [];
// Kept apart from `entities` (like `sectionTexts`): the deliverables
// mapping reads `entities` without their results, and records the sha256
// of that projection (python/14-import_secretariat_deliverables.py).
const officeBackground = {};
const sectionBackground = [];
const backgroundStats = { overlay: 0, heading: 0, noPanel: [], cut: [] };
/** The printed paragraphs of a "Mandates and background" extract: the
 * part ends at the next heading. Two extracts (A/81/6 (Sect. 24),
 * IIMP-Syria and IIMA, offices without results) run on over "Strategy
 * for 2027", "Reporting" and a table caption: they are cut there. */
function backgroundText(item, where, label) {
  const span = (outlineBySymbol.get(item.symbol) ?? []).filter(
    (row) =>
      row.position >= item.position_start && row.position <= item.position_end,
  );
  const end = span.findIndex((row) => row.node_kind !== "text");
  const rows = end < 0 ? span : span.slice(0, end);
  assert(rows.length, `No outline rows for mandates and background: ${where}`);
  const printed = rows.map((row) => flat(row.text)).join(" ");
  if (end < 0) assert.equal(printed, flat(item.text), where);
  else {
    assert(flat(item.text).startsWith(printed), where);
    backgroundStats.cut.push(label);
  }
  return {
    symbol: item.symbol,
    source: doc(item.symbol, pageOf(rows[0])),
    // The reading text without the printed paragraph numbers.
    text: rows
      .map((row) => clean(row.text).replace(paragraphNumberStart, ""))
      .join("\n"),
    blocks: rows.map(outlineText),
  };
}
for (const item of narratives.filter(
  (row) => row.family === "mandates_and_background",
)) {
  const where = `${item.symbol} ${item.unit_path}`;
  assert(clean(item.text), `Empty mandates and background: ${where}`);
  const owners = new Set(
    (backgroundOwners.get(`${item.symbol}|${item.position_start}`) ?? []).map(
      (relation) => relation.entityId,
    ),
  );
  assert(owners.size <= 1, `Two offices for mandates and background: ${where}`);
  const heading = plainHeading(leaf(item.unit_path)).replace(/^[A-Z]\.\s+/, "");
  const owner = owners.size
    ? entitiesById.get([...owners][0])
    : ownerOf({ ...item, unit_name: heading, unit_type: "entity" });
  const entity = entities.get(entityKey(owner).id);
  if (!entity) {
    // An office of the entity overlay that has no unit in the snapshot.
    if (owner.entityId) backgroundStats.noPanel.push(owner.canonicalName);
    else if (sectionOverviewHeadings.has(heading)) sectionBackground.push(item);
    else unplacedBackground.push(where);
    continue;
  }
  backgroundStats[owners.size ? "overlay" : "heading"] += 1;
  (officeBackground[entity.id] ??= []).push(
    backgroundText(item, where, entity.code ?? entity.id),
  );
}
assert.deepEqual(
  unplacedBackground,
  [],
  `Mandates and background that joins no office:\n${unplacedBackground.join("\n")}`,
);

const output = [...entities.values()]
  .map((entity) => ({
    ...entity,
    subprogrammes: [...entity.subprogrammes.values()].sort(
      (a, b) =>
        a.number - b.number ||
        a.id.localeCompare(b.id, "en", { numeric: true }),
    ),
  }))
  .sort((a, b) => (a.code ?? a.name).localeCompare(b.code ?? b.name, "en"));

assert(output.length && output.some((entity) => entity.priorities.length > 1));
const populatedSections = new Set(
  output.flatMap(({ overview, subprogrammes }) =>
    [...overview, ...subprogrammes.flatMap(({ sections }) => sections)].map(
      ({ section }) => section,
    ),
  ),
);
const outlineBySection = Map.groupBy(outline, (row) => row.section);
const budgetSections = identity.sections
  .filter(({ section }) => populatedSections.has(section))
  .map(({ section, sectionTitle }) => {
    const fascicle = outlineBySection
      .get(section)
      ?.filter(({ symbol }) => symbol === `A/81/6 (Sect. ${section})`);
    const cover = (fascicle ?? []).filter(
      ({ position }) =>
        position <
        (fascicle?.find(({ text }) => clean(text) === "Contents")?.position ??
          16),
    );
    const part = cover
      .map(({ text }) =>
        /^Part ([IVXLCDM]+)\s*[–—-]\s*(.+)$/i.exec(clean(text)),
      )
      .find(Boolean);
    assert(
      part && sectionTitle,
      `Missing budget part or title for Section ${section}`,
    );
    const programmeHeading =
      /^(?:Subprogramme \d+ of )?Programme (\d+)(?:\s*[–—-]\s*(.+))?$/i;
    const programmeIndex = cover.findIndex(({ text }) =>
      programmeHeading.test(clean(text)),
    );
    const programme = programmeHeading.exec(clean(cover[programmeIndex]?.text));
    const programmeTitle =
      programme?.[2] ??
      cover
        .slice(programmeIndex + 1)
        .find(
          ({ block_type, text }) =>
            block_type.startsWith("heading") && clean(text),
        )?.text;
    return {
      section,
      title: sectionTitle,
      part: { number: part[1], title: part[2] },
      ...(programme && {
        programme: {
          number: Number(programme[1]),
          title: clean(programmeTitle) || sectionTitle,
        },
      }),
    };
  });
assert.equal(
  budgetSections.length,
  populatedSections.size,
  "Missing section metadata",
);
// Texts of a whole budget section that no office owns (export 5): the
// strategy narrative of a section without a printed owner (A/81/6
// (Sect. 23), para. 23.13 (b)–(c); Sect. 35) and the section-only source
// notes (kind "objective_printed_elsewhere": Sect. 23 prints no objective
// of its own). Kept apart from `entities` and `budgetSections` (the
// deliverables mapping reads those). The site shows them in the panel of
// a section it opens; Sect. 35 has no results and is not opened.
const sectionTexts = {};
const sectionText = (section, symbol) =>
  (sectionTexts[section] ??= { symbol, strategy: [], notes: [] });
for (const item of strategy) {
  if (usedStrategy.has(item) || !clean(item.text)) continue;
  const outline = outlineByPosition.get(
    `${item.symbol}|${item.position_start}`,
  );
  assert(outline, `No outline row for the strategy of ${item.symbol}`);
  const entry = sectionText(String(item.section), item.symbol);
  assert.equal(
    entry.symbol,
    item.symbol,
    `Two fascicles for section ${item.section}`,
  );
  entry.strategy.push({
    heading: plainHeading(leaf(item.unit_path)),
    source: doc(item.symbol, outline.page),
    text: clean(item.text),
    blocks: strategyBlocks(item),
  });
  usedStrategy.add(item);
}
for (const item of sectionBackground) {
  const entry = sectionText(String(item.section), item.symbol);
  assert.equal(
    entry.symbol,
    item.symbol,
    `Two fascicles for section ${item.section}`,
  );
  assert(!entry.mandatesAndBackground, `Two overviews: ${item.section}`);
  entry.mandatesAndBackground = backgroundText(
    item,
    `${item.symbol} ${item.unit_path}`,
    `Section ${item.section}`,
  );
}
for (const note of sourceNotes.filter(
  (entry) => entry.result_position === null,
)) {
  for (const key of ["kind", "text"])
    assert(clean(note[key]), `Section note without ${key}: ${note.symbol}`);
  // The export types the paragraph number as a number (23.13): the printed
  // one comes from the outline of the fascicle, on the printed page.
  const printedNumber = (row) =>
    /^(\d+[A-Z]?\.\d+)\s/u.exec(clean(row.text))?.[1];
  const found = (outlineBySymbol.get(note.symbol) ?? []).filter(
    (row) =>
      row.node_kind === "text" &&
      printedNumber(row) === String(note.paragraph_number),
  );
  assert.equal(
    found.length,
    1,
    `Section note paragraph ${note.paragraph_number}: ${found.length} rows in ${note.symbol}`,
  );
  const [paragraph] = found;
  assert(
    paragraph && pageOf(paragraph) === note.paragraph_page,
    `Section note paragraph ${note.paragraph_number} not on p. ${note.paragraph_page}: ${note.symbol}`,
  );
  sectionText(String(note.section), note.symbol).notes.push({
    kind: clean(note.kind),
    text: clean(note.text),
    paragraph: printedNumber(paragraph),
    paragraphPage: note.paragraph_page,
    raw: clean(paragraph.text),
  });
  usedNotes.add(note);
}
const snapshot = {
  edition,
  priorityYear: expenses.meta.year,
  extraction: provenance.manifest,
  hashes,
  priorities,
  budgetSections,
  sectionTexts,
  mandatesAndBackground: officeBackground,
  entities: output,
};
// No private-use glyph reaches the site (R2): web fonts show it as a box.
const privateUse = JSON.stringify(snapshot).match(
  /.{0,60}[\uE000-\uF8FF].{0,20}/u,
);
assert(
  !privateUse,
  `Private-use character in the snapshot: ${privateUse?.[0]}`,
);
writeFileSync(
  new URL("../data/ppb-2027.json", import.meta.url),
  JSON.stringify(snapshot) + "\n",
);
console.log(
  `${output.length} entities, ${output.reduce((n, entity) => n + entity.subprogrammes.length, 0)} numbered subprogrammes. ${usedStrategy.size} of ${strategy.length} strategy extracts attributed.`,
);
console.log(
  `Result links: ${linkStats.narrative} to the first narrative line, ${linkStats.heading} to the heading, ${linkStats.instrument} to a table or figure, ${linkStats.none} without a page. Objective pages: ${objectiveStats.found} found. Dash labels made "–": ${[...dashStats].map(([code, count]) => `${count} ${code}`).join(", ") || "none"}.`,
);
console.log(
  `Section 23 cross-references: ${crossReferenceStats.records} results name ${crossReferenceStats.references} results of other sections they contribute to (contributesTo).`,
);
assert.equal(
  usedNotes.size,
  sourceNotes.length,
  "A source note joins no result or section",
);
console.log(`Source notes: ${usedNotes.size} joined.`);
console.log(
  `Result narratives: ${pointerStats.dropped} lose the pointer paragraph to the performance measure; ${pointerStats.kept} keep a pointer to another document.`,
);
const withBackground = output.filter((entity) => officeBackground[entity.id]);
console.log(
  `Mandates and background: ${backgroundStats.overlay + backgroundStats.heading} office texts (${backgroundStats.overlay} through the entity overlay, ${backgroundStats.heading} through their heading or section, as the results), ${sectionBackground.length} section texts (${sectionBackground.map((item) => item.section).join(", ")}). ${withBackground.length} of ${output.length} offices have one; ${backgroundStats.noPanel.length} texts belong to offices not in the snapshot: ${backgroundStats.noPanel.join("; ") || "none"}. Cut at the next heading: ${backgroundStats.cut.join(", ") || "none"}.`,
);
console.log(
  "Offices without mandates and background:",
  output
    .filter((entity) => !officeBackground[entity.id])
    .map((entity) => entity.code ?? entity.name)
    .join("; "),
);
for (const name of Object.keys(reviewedPriority))
  assert(
    usedReviewedPriority.has(name),
    `reviewedPriority: no office "${name}"`,
  );
console.log(
  "Unclassified:",
  output
    .filter((e) => !e.priorities.length)
    .map((e) => e.code ?? e.name)
    .join("; "),
);
console.log(
  "Unattributed strategy:",
  strategy
    .filter((s) => !usedStrategy.has(s))
    .map((s) => `${s.section}: ${s.unit_path}`)
    .join("; "),
);
