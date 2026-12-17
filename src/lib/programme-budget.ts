import snapshot from "../../data/ppb-2027.json";
import nilReadings from "../../data/figure-nil-readings.json";
import type { ResultCardMetadata } from "./result-card-metadata";

/** The printed part of the budget a result stands in (PPB extractor
 * `ppb_part_kind`). The status rule (resultAchievement, D1) reads it for
 * "Programme performance in 2025", and the cards say what a 2025 value of
 * a "Proposed programme plan for 2027" result is. */
export type BudgetPartKind =
  | "performance_and_target"
  | "performance"
  | "proposed_plan"
  | "planned_results"
  | "response_provided"
  | "response_expected"
  | "other";

/** One printed block of a result (results_source_blocks): its page in the
 * fascicle and its text as the Word file holds it. */
export type BudgetSourceBlock = {
  role:
    | "result_heading"
    | "part_heading"
    | "paragraph"
    | "subheading"
    | "table_caption"
    | "table"
    | "measure_heading"
    | "figure_caption"
    | "unit_line"
    | "note";
  /** Block position in the fascicle (document order). */
  position: number;
  /** PDF page; null when the extractor could not place it (missReason). */
  page: number | null;
  missReason?: string;
  /** Printed paragraph number, e.g. "30.49". */
  number?: string;
  /** For a block of a table or figure: the position of its first block. */
  instrument?: number;
  /** Note letters printed on the block, e.g. "a" or "a,b". */
  markers?: string;
  /** The text as printed: paragraph number, tab, "(a)" markers, glued
   * note letters; table cells joined by " | ", rows by line breaks. */
  raw: string;
  /** The Word footnotes of the block, "id: text", joined by " | ". */
  footnotes?: string;
  /** A line of the result narrative (the reading text). */
  narrative?: true;
};

/** A paragraph of an objective or strategy text, from the document
 * outline: its position, page and printed text (with its number). */
export type BudgetOutlineBlock = {
  position: number;
  page: number | null;
  text: string;
};

export type BudgetFigurePoint = {
  category: string;
  /** Null: the budget prints no value ("–", a placeholder, no label). */
  value: number | null;
  /** The value as the chart prints it: the typed label ("2 963", "–"),
   * else the number its field code prints ("98.7", "$5.31"). */
  printed?: string;
  /** Decimals printed, when `printed` gives the value in its own unit
   * (not for "44.5" of 44,532,212 under a display unit of millions). */
  decimals?: number;
  /** The budget prints a dash and its text says the value is zero
   * (reviewed, data/figure-nil-readings.json): `value` is 0, `printed`
   * stays the dash. */
  nil?: true;
};

/** One printed cross-reference of a Section 23 result: the result of the
 * implementing office's own section that it contributes to, e.g.
 * "(Result 3 of subprogramme 1 (A/81/6 (Sect. 18)))". */
export type ResultContribution = {
  /** The budget section that prints the result, e.g. "18". */
  section: string;
  subprogramme: number;
  component?: number;
  /** "Result 3", or "Programme performance in 2025". */
  label: string;
  /** The result title as Section 23 prints it. */
  title: string;
  /** The cross-reference as printed. */
  printed: string;
};

/** A reviewed note on a printed figure whose chart and text disagree
 * (results_source_notes; Figure 17.II). Both stay as printed. */
export type BudgetSourceNote = {
  kind: string;
  /** "Figure 17.II". */
  figure: string;
  text: string;
  /** The printed paragraph that gives the other value, e.g. "17.29". */
  paragraph: string;
  paragraphPage: number;
  figurePage: number;
};

export type BudgetResult = {
  cardMetadata?: ResultCardMetadata;
  label: string;
  title: string;
  /** The fascicle, e.g. "A/81/6 (Sect. 30)". */
  symbol: string;
  narrative: string;
  performanceYear?: number;
  part?: {
    kind: BudgetPartKind;
    heading: string;
    container?: string;
    annex?: string;
  };
  /** Section 23 only: the results of the implementing office's own
   * section that this result contributes to, read from its printed
   * heading (importer `crossReferencesOf`). */
  contributesTo?: ResultContribution[];
  /** The office that does the work, as the budget prints it: Section 23
   * (from the caption of the component's deliverables table) and annexes
   * that are an office's own unit. */
  implementingEntity?: { name: string; source: string };
  sourceNotes?: BudgetSourceNote[];
  /** The page that holds the result's first narrative line, and its
   * link; absent only with `pageMissReason`. */
  page?: number;
  source?: string;
  pageMissReason?: string;
  blocks: BudgetSourceBlock[];
  measures: {
    label: string;
    /** "Table 17.4". */
    table: string;
    /** Data row of a table with more than one row (1-based). */
    row?: number;
    year: number;
    type: string;
    value: string;
  }[];
  tables: {
    label: string;
    /** Position of the caption block ("Table 17.4"). */
    position: number;
    page: number | null;
    rows: number;
    unit?: string;
    notes?: string;
  }[];
  figures: {
    label: string;
    title: string;
    subtitle: string;
    /** As printed: "Figure 9.I – Performance measure: …". */
    caption: string;
    /** The printed unit line, e.g. "(Millions)". */
    unit?: string;
    notes?: string;
    /** Position of the caption block. */
    position: number;
    page: number | null;
    source?: string;
    series: {
      /** The printed name: the legend entry or the axis title of the
       * series' value axis; empty when the chart prints none. */
      name: string;
      /** "axis title" when the name is the axis title (R3). */
      nameFrom?: "axis title";
      /** The chart data's own series name, when the legend does not print
       * it: only for reading "(actual)"/"(planned)", never shown. */
      dataName?: string;
      percent?: boolean;
      /** The value axis the series is drawn on: "primary" (left or
       * bottom) or "secondary" (right or top). A chart with series on
       * both draws one scale per side. */
      axis: "primary" | "secondary";
      /** The printed title of that axis, when the chart prints one. */
      axisTitle?: string;
      /** "bar", "line", "area" or "scatter". */
      chartType: string;
      points: BudgetFigurePoint[];
    }[];
  }[];
};

export type BudgetContent = {
  name: string;
  symbol: string;
  section: string;
  component?: string;
  source: string;
  objectives: string[];
  strategy: string[];
  /** The printed paragraphs of each objective and strategy text (same
   * order as `objectives` and `strategy`). */
  origin: {
    objectives: BudgetOutlineBlock[][];
    strategy: BudgetOutlineBlock[][];
  };
  performance: BudgetResult[];
  planned: BudgetResult[];
};

export type BudgetSubprogramme = {
  id: string;
  number: number;
  name: string;
  sections: BudgetContent[];
};

export type BudgetResultContext = {
  entity: { id: string; name: string; code: string | null };
  subprogramme?: { id: string; number: number; name: string };
};

/** "Mandates and background" of an office (the first part of its
 * "Overall orientation", e.g. A/81/6 (Sect. 3), paras 3.I.1–3.I.2), as
 * printed: `text` without the paragraph numbers, one line per printed
 * paragraph; `blocks` the printed paragraphs (for the citation). */
export type BudgetBackground = {
  symbol: string;
  source: string;
  text: string;
  blocks: BudgetOutlineBlock[];
};

export type BudgetEntity = {
  id: string;
  code: string | null;
  name: string;
  kind: string;
  priorities: string[];
  mainPriority: string | null;
  /** Absent when the budget prints none for the office (r11 import). */
  mandatesAndBackground?: BudgetBackground[];
  overview: BudgetContent[];
  subprogrammes: BudgetSubprogramme[];
};

export const budgetEdition = snapshot.edition;
/** Section 23 (regular programme of technical cooperation) prints its
 * results under two budget units ("Sectoral advisory services", "Regional
 * and subregional advisory services"), one component per implementing
 * office. Owner decision (December 2026): they are results of their
 * implementing office (`implementingEntity`, export 3) like any other. So
 * each Section 23 component, with its results and with its objectives and
 * strategy, moves to the overview of that office: the office then has an
 * office-level programme unit "A/81/6 (Sect. 23)". The budget placement
 * stays printed on each result (symbol, section 23, component). The money
 * follows the same rule: scripts/prepare-secretariat-budget.mjs binds each
 * component's 2025 row to its office as `<office>|section:23`. The budget
 * units keep no results.
 *
 * The objective and strategy of Section 23 are not exported yet; when
 * Programme Budget Data exports them on these components, they move with
 * the component and show in the office's panel ("About <office>"). */
function withTechnicalCooperation(entities: BudgetEntity[]): BudgetEntity[] {
  const byName = new Map(entities.map((entity) => [entity.name, entity]));
  const moved = new Map<string, BudgetContent[]>();
  const units = new Set<string>();
  for (const entity of entities)
    for (const content of entity.overview) {
      if (content.section !== "23") continue;
      if (entity.kind !== "budget-unit" || entity.subprogrammes.length)
        throw new Error(`Section 23 content under ${entity.id}`);
      const results = [...content.performance, ...content.planned];
      const names = new Set(
        results.map((result) => {
          if (!result.implementingEntity)
            throw new Error(
              `Section 23 result without office: ${result.title}`,
            );
          return result.implementingEntity.name;
        }),
      );
      if (names.size !== 1)
        throw new Error(
          `Section 23 component ${content.component ?? content.name}: ${names.size} implementing offices`,
        );
      const [name] = names;
      const office = byName.get(name);
      if (!office || office.kind === "budget-unit")
        throw new Error(`Section 23: no office "${name}"`);
      if (
        office.overview.some(
          (own) => own.performance.length + own.planned.length > 0,
        )
      )
        throw new Error(
          `Section 23: ${office.id} has office-level results of its own; review the unit before moving`,
        );
      moved.set(office.id, [...(moved.get(office.id) ?? []), content]);
      units.add(entity.id);
    }
  if (units.size !== 2 || [...moved.values()].flat().length !== 11)
    throw new Error(
      `Section 23: expected 11 components of 2 budget units, got ${[...moved.values()].flat().length} of ${units.size}`,
    );
  return entities.map((entity) =>
    units.has(entity.id)
      ? {
          ...entity,
          overview: entity.overview.filter((c) => c.section !== "23"),
        }
      : moved.has(entity.id)
        ? {
            ...entity,
            overview: [...entity.overview, ...moved.get(entity.id)!],
          }
        : entity,
  );
}

/** "Mandates and background" by office id: kept apart from `entities` in
 * the snapshot (the deliverables mapping hashes `entities`), joined here. */
const officeBackground = snapshot.mandatesAndBackground as Record<
  string,
  BudgetBackground[]
>;

const sameCategory = (a: string, b: string) =>
  a.replace(/\s+/g, " ").trim() === b.replace(/\s+/g, " ").trim();

/** Reviewed dashes that mean zero (data/figure-nil-readings.json): the
 * import keeps a printed "–" as no value, which is right unless the
 * result's own text says the value is zero (Figure 26.VII: "zero …
 * outbreaks, which met the planned target"). Each listed point must be a
 * printed dash without a value, and the quote must be in the narrative. */
function withNilReadings(entities: BudgetEntity[]): BudgetEntity[] {
  const pending = new Set(nilReadings.readings);
  const read = (result: BudgetResult): BudgetResult => {
    const readings = nilReadings.readings.filter(
      (reading) =>
        reading.symbol === result.symbol &&
        result.figures.some((figure) => figure.label === reading.figure),
    );
    if (!readings.length) return result;
    for (const reading of readings) {
      if (!result.narrative.includes(reading.quote))
        throw new Error(
          `${reading.figure}: the quote of para. ${reading.paragraph} is not in the narrative`,
        );
      pending.delete(reading);
    }
    return {
      ...result,
      figures: result.figures.map((figure) => {
        const reading = readings.find((r) => r.figure === figure.label);
        if (!reading) return figure;
        const left = new Set(
          reading.points.flatMap((entry) =>
            entry.categories.map((category) => `${entry.series}|${category}`),
          ),
        );
        const series = figure.series.map((item) => {
          const entry = reading.points.find(
            (p) => p.series === (item.name || item.dataName),
          );
          if (!entry) return item;
          return {
            ...item,
            points: item.points.map((point) => {
              const category = entry.categories.find((c) =>
                sameCategory(c, point.category),
              );
              if (category === undefined) return point;
              if (point.value !== null || !/^[–—-]$/.test(point.printed ?? ""))
                throw new Error(
                  `${figure.label} ${entry.series} ${category}: not a printed dash without a value`,
                );
              left.delete(`${entry.series}|${category}`);
              return { ...point, value: 0, nil: true as const };
            }),
          };
        });
        if (left.size)
          throw new Error(
            `${figure.label}: no such points ${[...left].join(", ")}`,
          );
        return { ...figure, series };
      }),
    };
  };
  const content = (item: BudgetContent): BudgetContent => ({
    ...item,
    performance: item.performance.map(read),
    planned: item.planned.map(read),
  });
  const out = entities.map((entity) => ({
    ...entity,
    overview: entity.overview.map(content),
    subprogrammes: entity.subprogrammes.map((sub) => ({
      ...sub,
      sections: sub.sections.map(content),
    })),
  }));
  if (pending.size)
    throw new Error(
      `Nil readings without a result: ${[...pending].map((r) => r.figure).join(", ")}`,
    );
  return out;
}

export const budgetEntities = withTechnicalCooperation(
  withNilReadings(snapshot.entities as BudgetEntity[]),
).map((entity) =>
  officeBackground[entity.id]
    ? { ...entity, mandatesAndBackground: officeBackground[entity.id] }
    : entity,
);
for (const id of Object.keys(officeBackground))
  if (!budgetEntities.some((entity) => entity.id === id))
    throw new Error(`Mandates and background for an unknown office: ${id}`);
export const budgetSections = snapshot.budgetSections;

/** Texts of a whole budget section that no office owns (export 5): the
 * section's strategy (A/81/6 (Sect. 23), para. 23.13) and section-only
 * source notes (Sect. 23: "objective_printed_elsewhere"). */
export type BudgetSectionText = {
  symbol: string;
  /** The overview of a section with several offices (Sect. 29, 35). */
  mandatesAndBackground?: BudgetBackground;
  strategy: {
    heading: string;
    source: string;
    text: string;
    blocks: BudgetOutlineBlock[];
  }[];
  notes: {
    kind: string;
    text: string;
    paragraph: string;
    paragraphPage: number;
    raw: string;
  }[];
};
export const budgetSectionTexts = snapshot.sectionTexts as Record<
  string,
  BudgetSectionText
>;

/** The priority area of an office's results. Every office with results
 * has one; an office without one stops the build (no result without an
 * area, so no "Other work" chapter). Offices without results (e.g. IIMA,
 * the Section 23 budget units) stand in no chapter. */
export function entityArea(entity: BudgetEntity): string {
  if (entity.mainPriority) return entity.mainPriority;
  const results = [
    ...entity.overview,
    ...entity.subprogrammes.flatMap((programme) => programme.sections),
  ].some((unit) => unit.performance.length + unit.planned.length > 0);
  if (!results) return "Other";
  throw new Error(`Office ${entity.id} (${entity.name}) has no priority area`);
}

const entitiesById = new Map(
  budgetEntities.map((entity) => [entity.id, entity]),
);

export function findBudgetEntity(id: string) {
  return entitiesById.get(id);
}
