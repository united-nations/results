import snapshot from "../../data/ppb-2027.json";
import type { ResultCardMetadata } from "./result-card-metadata";

/** The printed part of the budget a result stands in (PPB extractor
 * `ppb_part_kind`). Recorded only: the site's status rule ("New for
 * 2027") does not read it yet (owner decision D1). */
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

export type BudgetEntity = {
  id: string;
  code: string | null;
  name: string;
  kind: string;
  priorities: string[];
  mainPriority: string | null;
  overview: BudgetContent[];
  subprogrammes: BudgetSubprogramme[];
};

export const budgetEdition = snapshot.edition;
export const budgetEntities = snapshot.entities as BudgetEntity[];
export const budgetSections = snapshot.budgetSections;

const entitiesById = new Map(
  budgetEntities.map((entity) => [entity.id, entity]),
);

export function findBudgetEntity(id: string) {
  return entitiesById.get(id);
}
