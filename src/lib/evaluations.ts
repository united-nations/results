// The "Evaluation activities" of the programme budget (A/81/6): the
// evaluations completed in 2025, what the office changed in response, and
// the evaluations planned for 2027, per office or, where the budget prints
// them for a whole fascicle, per document.
//
// Source: data/evaluations-2027.json, copied byte for byte by
// scripts/import-ppb-2027.mjs (--evaluations, sha256 pinned there) from the
// extractor of programme-budget-data (pipeline/extract/evaluations.py).
// Server only. Nothing here is reworded: each item is the printed text
// (without its paragraph number), with its citation and the paragraph as
// printed ("Show original").
import data from "../../data/evaluations-2027.json";
import type { BudgetCitation, OriginalBlock } from "./budget-citation";
import { budgetEntities } from "./programme-budget";

type RawParagraph = {
  position: number;
  text_raw: string;
  text: string;
  page: number | null;
  page_miss_reason: string | null;
  paragraph_number: string | null;
  label?: string | null;
  /** List items; sub-items ("(i)") of a list item may have none. */
  items?: RawParagraph[];
  kind?: string;
};
type RawItem = {
  form: "sentence" | "list_item" | "inline_item";
  title: string | null;
  text: string;
  evaluators: { kind: string; printed: string; from: string }[];
  source: {
    position: number;
    paragraph_number: string | null;
    label: string | null;
    page: number | null;
  };
  sub_items?: RawItem[];
};
type RawText = {
  kind?: string;
  paragraph_number: string | null;
  position: number;
  page: number | null;
  text: string;
};
type RawBlock = {
  id: string;
  symbol: string;
  section: string;
  scope: "entity" | "document" | "subprogramme";
  entity_group: string | null;
  entity: string | null;
  heading: { page: number | null; text_raw: string };
  paragraphs: RawParagraph[];
  completed: RawItem[];
  responses: RawText[];
  planned: RawItem[];
  statements: RawText[];
};

/** One evaluation as the budget lists it ("(a) OIOS thematic evaluation:
 * …") or the sentence that names it, kept whole. */
export type EvaluationItem = {
  text: string;
  /** The evaluator in the printed words (none when the budget names none). */
  evaluators: string[];
  citation: BudgetCitation;
  original: OriginalBlock[];
  /** Printed sub-items ("(i) …"). */
  items: EvaluationItem[];
};

/** A whole printed paragraph (a response, or another statement). */
export type EvaluationText = {
  text: string;
  citation: BudgetCitation;
  original: OriginalBlock[];
};

export type EvaluationBlock = {
  id: string;
  symbol: string;
  /** The office heading the budget prints over the block ("Office of
   * Legal Affairs"), without its numbering; null for a whole fascicle. */
  printedOffice: string | null;
  completed: EvaluationItem[];
  changed: EvaluationText[];
  planned: EvaluationItem[];
  /** Other printed sentences: none planned, not completed, under way, or
   * general text of the block. */
  other: EvaluationText[];
};

export type EvaluationsFile = {
  /** Block ids per office: blocks about this office alone. */
  offices: Record<string, string[]>;
  /** Block ids per office: blocks printed for a whole fascicle that this
   * office shares with others (e.g. A/81/6 (Sect. 24)). */
  shared: Record<string, string[]>;
  /** Block ids per budget section number: the fascicle blocks that are
   * not about one office. */
  sections: Record<string, string[]>;
  blocks: Record<string, EvaluationBlock>;
};

/** The printed numbering before an office heading ("IV.\t", "1.\t"): the
 * tab is the Word layout, kept in "Show original" only. */
export function withoutHeadingNumber(text: string) {
  return text.replace(/^(?:[IVXLC]+|\d+)\.\s+/u, "");
}

const nameKey = (text: string) =>
  withoutHeadingNumber(text)
    .normalize("NFKD")
    .replace(/[’‘]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Printed office headings whose site office has another name. Reviewed
 * against A/81/6 (Sect. 3)/Add.2, p. 11: the good offices mission in
 * Cyprus is the budget line of the Special Adviser on Cyprus. */
const printedNames: Record<string, string> = {
  "mission of the secretary-general's good offices in cyprus": "gom-cyprus",
};

/** Fascicles the site has no office for: Section 35 (Development Account)
 * prints evaluation text for the whole Account, which has no results and
 * no office on this site. Its blocks are not shown (reported to the
 * owner). Any other block without an office stops the build. */
const withoutOffice = new Set(["35"]);

const symbolsOf = new Map(
  budgetEntities.map((entity) => [
    entity.id,
    new Set(
      [
        ...entity.overview,
        ...entity.subprogrammes.flatMap((programme) => programme.sections),
      ].map((unit) => unit.symbol),
    ),
  ]),
);
const officesOfSymbol = (symbol: string) =>
  budgetEntities.filter((entity) => symbolsOf.get(entity.id)!.has(symbol));
const officesOfSection = (section: string) =>
  budgetEntities.filter((entity) =>
    [
      ...entity.overview,
      ...entity.subprogrammes.flatMap((programme) => programme.sections),
    ].some((unit) => unit.section === section),
  );

function evaluatorWords(item: RawItem) {
  const printed = [...new Set(item.evaluators.map((entry) => entry.printed))];
  // "Internal and/or external evaluations" holds "external evaluations".
  return printed.filter(
    (words) =>
      !printed.some((other) => other !== words && other.includes(words)),
  );
}

function blockFor(raw: RawBlock): EvaluationBlock {
  // Every printed paragraph and list item by position, with the printed
  // lines above it (the lead paragraph of a list item).
  const lines = new Map<
    number,
    { paragraph: RawParagraph; above: RawParagraph[] }
  >();
  const walk = (paragraph: RawParagraph, above: RawParagraph[]) => {
    lines.set(paragraph.position, { paragraph, above });
    for (const item of paragraph.items ?? []) walk(item, [...above, paragraph]);
  };
  for (const paragraph of raw.paragraphs) walk(paragraph, []);
  const at = (position: number) => {
    const found = lines.get(position);
    if (!found)
      throw new Error(
        `${raw.id}: no printed paragraph at position ${position}`,
      );
    return found;
  };
  const original = (position: number): OriginalBlock[] => {
    const { paragraph, above } = at(position);
    return [...above, paragraph].map((line) => ({
      role: "paragraph",
      raw: line.text_raw,
    }));
  };
  const citation = (
    position: number,
    page: number | null,
    label?: string | null,
  ): BudgetCitation => {
    const { paragraph, above } = at(position);
    const number = paragraph.paragraph_number ?? above[0]?.paragraph_number;
    if (!number)
      throw new Error(`${raw.id}: no paragraph number at ${position}`);
    if (page === null && !paragraph.page_miss_reason)
      throw new Error(`${raw.id}: no page at ${position}`);
    return {
      symbol: raw.symbol,
      locator: `para. ${number}${label ? ` ${label}` : ""}`,
      pages: page === null ? [] : [page],
      ...(page === null ? { missReason: paragraph.page_miss_reason! } : {}),
    };
  };
  const item = (entry: RawItem): EvaluationItem => ({
    // A list item reads as its title (the printed words without the
    // closing ";" or "."); a sentence stays whole (it says what the
    // evaluation changed too).
    text: entry.form === "sentence" ? entry.text : (entry.title ?? entry.text),
    evaluators: evaluatorWords(entry),
    citation: citation(
      entry.source.position,
      entry.source.page,
      entry.source.label,
    ),
    original: original(entry.source.position),
    items: (entry.sub_items ?? []).map(item),
  });
  const text = (entry: RawText): EvaluationText => ({
    text: entry.text,
    citation: citation(entry.position, entry.page),
    original: original(entry.position),
  });
  const office = raw.entity ?? raw.entity_group;
  return {
    id: raw.id,
    symbol: raw.symbol,
    printedOffice:
      raw.scope === "entity" && office ? withoutHeadingNumber(office) : null,
    completed: raw.completed.map(item),
    changed: raw.responses.map(text),
    planned: raw.planned.map(item),
    other: raw.statements.map(text),
  };
}

function build(): EvaluationsFile & { skipped: string[] } {
  const file: EvaluationsFile & { skipped: string[] } = {
    offices: {},
    shared: {},
    sections: {},
    blocks: {},
    skipped: [],
  };
  const add = (record: Record<string, string[]>, key: string, id: string) =>
    (record[key] ??= []).push(id);
  const byName = new Map(
    budgetEntities.map((entity) => [nameKey(entity.name), entity]),
  );
  for (const raw of (data as { blocks: RawBlock[] }).blocks) {
    if (withoutOffice.has(raw.section)) {
      if (officesOfSection(raw.section).length)
        throw new Error(
          `Section ${raw.section} now has offices: show ${raw.id}`,
        );
      file.skipped.push(raw.id);
      continue;
    }
    const block = blockFor(raw);
    file.blocks[raw.id] = block;
    const offices = officesOfSymbol(raw.symbol);
    if (raw.scope === "entity") {
      const printed = raw.entity ?? raw.entity_group;
      if (!printed)
        throw new Error(`${raw.id}: office block without an office`);
      const key = nameKey(printed);
      const entity = printedNames[key]
        ? budgetEntities.find((entry) => entry.id === printedNames[key])
        : byName.get(key);
      if (!entity || !offices.includes(entity))
        throw new Error(
          `${raw.id}: no site office "${printed}" in ${raw.symbol}`,
        );
      add(file.offices, entity.id, raw.id);
    } else if (offices.length === 1) {
      // A fascicle of one office (also Sect. 13, printed per subprogramme
      // of ITC, the only office of the fascicle).
      add(file.offices, offices[0].id, raw.id);
    } else if (raw.scope === "document") {
      // A whole fascicle of several offices (or of none on this site, as
      // A/81/6 (Sect. 3)/Add.1): the section, and each office shares it.
      if (!officesOfSection(raw.section).length)
        throw new Error(`${raw.id}: section ${raw.section} has no office`);
      add(file.sections, raw.section, raw.id);
      for (const office of offices) add(file.shared, office.id, raw.id);
    } else
      throw new Error(
        `${raw.id}: ${raw.scope} block of ${offices.length} offices`,
      );
  }
  return file;
}

const built = build();

/** The evaluation blocks of the site, by office and by section. */
export const evaluations: EvaluationsFile = {
  offices: built.offices,
  shared: built.shared,
  sections: built.sections,
  blocks: built.blocks,
};

/** Ids of the blocks not shown (Section 35): for tests and the report. */
export const skippedEvaluations: readonly string[] = built.skipped;
