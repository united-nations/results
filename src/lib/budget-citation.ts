// Citations of PPB text blocks (C1, C2): where a block stands in the
// budget document (symbol, paragraph numbers or table/figure number,
// pages) and its text as printed, for "Show original". Pure functions
// without data imports (tests load this file directly).
import { paragraphNumberPattern } from "./budget-text";
import type {
  BudgetOutlineBlock,
  BudgetResult,
  BudgetSourceBlock,
} from "./programme-budget";

/** The symbol of the proposed programme budget of an edition: it is
 * issued at the General Assembly session before the budget year ("A/81/6"
 * for 2027: the 81st session opens in 2026). */
export function budgetDocumentSymbol(edition: number) {
  return `A/${edition - 1946}/6`;
}

/** The budget document, opened at a page when one is given. */
export function budgetDocumentHref(symbol: string, page?: number | null) {
  return `https://documents.un.org/api/symbol/access?s=${encodeURIComponent(symbol)}&l=en&t=pdf${Number.isInteger(page) ? `#page=${page}` : ""}`;
}

/** A block of printed text, verbatim: `raw` with paragraph number, tab,
 * "(a)" markers and note letters; `footnotes` as "id: text" | … */
export type OriginalBlock = {
  role: string;
  raw: string;
  footnotes?: string;
};

/** Where a block of the budget stands: the document symbol, a locator
 * ("paras 30.49–30.50", "Table 9.2", "Figure 9.I") and the pages, each a
 * link. `missReason`: why the extractor could not place a block on a page
 * (then the citation names no page for it). */
export type BudgetCitation = {
  symbol: string;
  locator: string | null;
  pages: number[];
  missReason?: string;
};

/** "para. 1.124" or "paras 1.124–1.127" (first and last printed number). */
export function paragraphLocator(numbers: readonly string[]) {
  const shown = numbers.filter(Boolean);
  if (!shown.length) return null;
  const first = shown[0];
  const last = shown.at(-1)!;
  return first === last ? `para. ${first}` : `paras ${first}–${last}`;
}

/** The pages in order, each once. */
function pagesOf(blocks: readonly { page: number | null }[]) {
  return [
    ...new Set(
      blocks
        .map((block) => block.page)
        .filter((page): page is number => Number.isInteger(page)),
    ),
  ].sort((a, b) => a - b);
}

/** "p. 15" or "pp. 15–16" (first and last page). */
export function pageText(pages: readonly number[]) {
  if (!pages.length) return null;
  return pages.length === 1
    ? `p. ${pages[0]}`
    : `pp. ${pages[0]}–${pages.at(-1)}`;
}

/** The citation as one line of plain words:
 * "A/81/6 (Sect. 30), paras 30.49–30.50, p. 15". */
export function citationText(citation: BudgetCitation) {
  return [citation.symbol, citation.locator, pageText(citation.pages)]
    .filter(Boolean)
    .join(", ");
}

function missReason(blocks: readonly { page: number | null }[]) {
  const missing = blocks.find((block) => block.page === null) as
    BudgetSourceBlock | undefined;
  return missing ? (missing.missReason ?? "not found") : undefined;
}

function original(blocks: readonly BudgetSourceBlock[]): OriginalBlock[] {
  return blocks.map((block) => ({
    role: block.role,
    raw: block.raw,
    ...(block.footnotes ? { footnotes: block.footnotes } : {}),
  }));
}

/** The narrative of a result: its lines (paragraphs and the "Lessons
 * learned" heading), cited by paragraph numbers and pages. The original
 * starts with the printed result heading. */
export function narrativeSource(result: BudgetResult) {
  const lines = result.blocks.filter((block) => block.narrative);
  const heading = result.blocks.filter(
    (block) => block.role === "result_heading",
  );
  const reason = missReason(lines);
  const citation: BudgetCitation = {
    symbol: result.symbol,
    locator: paragraphLocator(lines.map((block) => block.number ?? "")),
    pages: pagesOf(lines),
    ...(reason ? { missReason: reason } : {}),
  };
  return { citation, original: original([...heading, ...lines]) };
}

const instrumentParts = new Set([
  "measure_heading",
  "table",
  "unit_line",
  "note",
]);

/** The printed blocks of a table or figure: its caption block ("Table
 * 9.2", "Figure 9.I") and what follows it (measure heading, table, unit
 * line, notes). Throws when the caption block is missing: a citation must
 * not silently point elsewhere. */
export function instrumentBlocks(result: BudgetResult, position: number) {
  const start = result.blocks.findIndex((block) => block.position === position);
  if (start < 0)
    throw new Error(
      `No caption block at ${position} in ${result.symbol}: ${result.title}`,
    );
  const blocks = [result.blocks[start]];
  for (const block of result.blocks.slice(start + 1)) {
    if (!instrumentParts.has(block.role)) break;
    blocks.push(block);
  }
  return blocks;
}

/** A table or figure of a result: "A/81/6 (Sect. 9), Table 9.2, p. 18"
 * and its printed blocks. */
export function instrumentSource(
  result: BudgetResult,
  instrument: { label: string; position: number },
) {
  const blocks = instrumentBlocks(result, instrument.position);
  const caption = blocks.slice(0, 1);
  const reason = missReason(caption);
  const citation: BudgetCitation = {
    symbol: result.symbol,
    locator: instrument.label,
    pages: pagesOf(caption),
    ...(reason ? { missReason: reason } : {}),
  };
  return { citation, original: original(blocks) };
}

/** Paragraph number at the start of an outline text ("9.22 …", "A.4 …",
 * "136. …"; N2), without its final full stop. */
const leadingNumber = new RegExp(
  String.raw`^(${paragraphNumberPattern})\s`,
  "u",
);
const numberOf = (text: string) =>
  leadingNumber.exec(text)?.[1].replace(/\.$/, "") ?? "";

/** An objective or strategy text from the document outline: cited by its
 * paragraph numbers and pages; the original is the outline text (number
 * and list markers as printed; the outline has no separate raw text). */
export function outlineSource(
  symbol: string,
  blocks: readonly BudgetOutlineBlock[],
) {
  const reason = blocks.some((block) => block.page === null)
    ? "not found"
    : undefined;
  const citation: BudgetCitation = {
    symbol,
    locator: paragraphLocator(blocks.map((block) => numberOf(block.text))),
    pages: pagesOf(blocks),
    ...(reason ? { missReason: reason } : {}),
  };
  return {
    citation,
    original: blocks.map((block) => ({ role: "paragraph", raw: block.text })),
    // Not the text as printed (R9): the export gives the outline text of
    // the Word file, with white space and hyphens made plain and without
    // note marks. The Word files and PDFs are the same versions (Word
    // "modified" equals the PDF creation time, Sect. 3/Add.1–4).
    originalFrom: `Text from the Word version of ${symbol}: white space and hyphens made plain, note marks left out.`,
  };
}

/** The words of an original view, block by block, as shown. */
export function originalText(blocks: readonly OriginalBlock[]) {
  return blocks.map((block) => block.raw);
}

/** A chart value as the page prints it, with its digit groups (N4). The
 * budget groups every number of four or more digits with a space ("2 963",
 * "38 000", "1 013 393"; checked on the PDF pages for all 319 such values
 * of export 2). Export 2 gives field-code values without the groups
 * ("38000"); typed labels and, from export 3, field-code values come
 * grouped. Both forms give the same text; the group space does not break. */
export function printedNumberText(printed: string) {
  const plain = /^(\$?)(\d{4,})(\.\d+)?(%?)$/.exec(printed);
  if (plain) {
    const [, dollar, whole, decimals = "", percent] = plain;
    return `${dollar}${whole.replace(/\B(?=(\d{3})+$)/g, "\u00a0")}${decimals}${percent}`;
  }
  return printed.replace(/(?<=\d)[ \u202f](?=\d{3}(?!\d))/g, "\u00a0");
}
