// Pure text helpers of the result cards and the panels: search
// highlighting, related results and the budget's own texts (objective,
// strategy) as readable blocks. No data imports here (tests load this
// file directly).
import { searchTerms } from "@/lib/search-text";
import { paragraphNumberPattern } from "@/lib/budget-text";

export type HighlightPart = { text: string; match: boolean };

const diacritic = /\p{Diacritic}/gu;

/** One character in the folded form of normalizeSearchText. */
function fold(character: string) {
  return character.normalize("NFKD").replace(diacritic, "").toLowerCase();
}

/** Splits `text` into the parts that match a word of the search `query`
 * and the parts between. Matching is the same as the search: case and
 * accents do not count ("cote" matches "Côte"), each word matches inside
 * longer words. Overlapping matches join into one part. Without a query
 * (or a match) the result is the whole text as one plain part. */
export function highlightParts(text: string, query: string): HighlightPart[] {
  const terms = searchTerms(query);
  if (!text || !terms.length) return [{ text, match: false }];
  // The folded text, and for each folded character where it starts in
  // `text` (one source character can fold to several, or to none).
  let folded = "";
  const origin: number[] = [];
  for (let index = 0; index < text.length;) {
    const character = String.fromCodePoint(text.codePointAt(index)!);
    const part = fold(character);
    for (let k = 0; k < part.length; k += 1) origin.push(index);
    folded += part;
    index += character.length;
  }
  origin.push(text.length);
  const ranges: [number, number][] = [];
  for (const term of terms) {
    for (
      let at = folded.indexOf(term);
      at >= 0;
      at = folded.indexOf(term, at + term.length)
    ) {
      let end = at + term.length;
      // A match that ends inside the folded form of one character takes
      // the whole character.
      while (end < folded.length && origin[end] === origin[end - 1]) end += 1;
      ranges.push([origin[at], origin[end]]);
    }
  }
  if (!ranges.length) return [{ text, match: false }];
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: [number, number][] = [];
  for (const [start, end] of ranges) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  const parts: HighlightPart[] = [];
  let at = 0;
  for (const [start, end] of merged) {
    if (start > at) parts.push({ text: text.slice(at, start), match: false });
    parts.push({ text: text.slice(start, end), match: true });
    at = end;
  }
  if (at < text.length) parts.push({ text: text.slice(at), match: false });
  return parts;
}

type Located = {
  id: string;
  reference: { entity: string; context: { subprogramme?: { id: string } } };
};

/** Same key as programmeUnitKey (lib/secretariat-context). */
function unitOf(result: Located) {
  return `${result.reference.entity}:${result.reference.context.subprogramme?.id ?? "entity"}`;
}

/** The other results of the same subprogramme (or of the same office, for
 * offices without subprogrammes), in the order of `pool`, without the
 * result itself and without repeats. */
export function relatedResults<T extends Located>(
  result: Located,
  pool: readonly T[],
): T[] {
  const unit = unitOf(result);
  const seen = new Set([result.id]);
  return pool.filter((other) => {
    if (seen.has(other.id) || unitOf(other) !== unit) return false;
    seen.add(other.id);
    return true;
  });
}

/** A paragraph of a budget text. `number`: its paragraph number in the
 * document ("9.22"; null for a line without a number); the panels do not
 * show it. */
export type SourceParagraph = {
  kind: "paragraph";
  number: string | null;
  text: string;
};
/** A list item with its marker as in the document ("(a)", "(ii)").
 * `tail`: the words after an inline list of the item that start a new
 * sentence ("…; and (iii) z. Then …" → "Then …"). */
export type SourceItem = {
  marker: string;
  text: string;
  children: SourceItem[];
  tail: string | null;
};
export type SourceList = { kind: "list"; items: SourceItem[] };
export type SourceBlock = SourceParagraph | SourceList;

const paragraphNumber = new RegExp(
  String.raw`^(${paragraphNumberPattern})\s+`,
  "u",
);
const lineMarker = /^\(([a-z]|[ivxlcdm]{2,})\)\s+/i;

const romanDigits: [number, string][] = [
  [10, "x"],
  [9, "ix"],
  [5, "v"],
  [4, "iv"],
  [1, "i"],
];

/** Lower-case roman numeral of 1 to 39 ("iv"). */
export function romanNumeral(value: number) {
  let rest = value;
  let text = "";
  for (const [size, digits] of romanDigits)
    while (rest >= size) {
      text += digits;
      rest -= size;
    }
  return text;
}

/** The marker after `count` items of a list: "b" after one lettered item,
 * "iii" after two roman items. */
function nextMarker(roman: boolean, count: number) {
  return roman ? romanNumeral(count + 1) : String.fromCharCode(97 + count);
}

/** Where a new sentence starts after the end of a list item ("… z. Then"),
 * or -1. */
function sentenceBreak(text: string) {
  const found = /(?<=[\p{Ll}\d)]{2}[.!?])\s+(?=[\p{Lu}“"])/u.exec(text);
  return found ? found.index : -1;
}

/** An inline list in one line of the source: "… by: (i) x; (ii) y; and
 * (iii) z;" or "… will: (a) x; (b) y". Only the markers in sequence
 * split the list ("(b)" after "(a)", "(iii)" after "(ii)"), so a "(v)" in
 * a nested roman list does not start a lettered item. Words after the last
 * item that start a new sentence are the `tail`. The text is only split at
 * white space; every word stays. Null without such a list (at least two
 * items). */
function inlineList(text: string) {
  const start = text.match(/:\s+(?=\((a|i)\)\s)/);
  if (!start || start.index === undefined) return null;
  const roman = start[1] === "i";
  const lead = text.slice(0, start.index + 1);
  const rest = text.slice(start.index + start[0].length);
  // Split before a marker after ";" or "; and" / "; or", when it is the
  // next marker of the list.
  const cuts: [number, number][] = [];
  const boundary = /(;(?:\s+(?:and|or))?)(\s+)(?=\(([a-z]+)\)\s)/gi;
  for (const found of rest.matchAll(boundary)) {
    if (found[3].toLowerCase() !== nextMarker(roman, cuts.length + 1)) continue;
    const at = found.index + found[1].length;
    cuts.push([at, at + found[2].length]);
  }
  if (!cuts.length) return null;
  const parts = cuts.map(([end], index) =>
    rest.slice(index ? cuts[index - 1][1] : 0, end),
  );
  let last = rest.slice(cuts.at(-1)![1]);
  let tail: string | null = null;
  const brk = sentenceBreak(last);
  if (brk >= 0) {
    tail = last.slice(brk).trim();
    last = last.slice(0, brk);
  }
  parts.push(last);
  return {
    lead,
    items: parts.map((part) => {
      const marker = part.match(/^\(([a-z]+)\)\s+/i)!;
      return sourceItem(marker[0].trim(), part.slice(marker[0].length));
    }),
    tail,
  };
}

function sourceItem(marker: string, text: string): SourceItem {
  const inline = inlineList(text);
  return inline
    ? { marker, text: inline.lead, children: inline.items, tail: inline.tail }
    : { marker, text, children: [], tail: null };
}

/** The paragraphs of a budget text (objectives or strategy) as blocks, for
 * display. No word is left out, shortened or reworded: the paragraph number
 * ("9.22") goes into `number` (not shown), each list item keeps its marker
 * ("(a)", "(i)"), and lists that run inside one line ("… by: (i) …;
 * (ii) …") become nested lists split only at the spaces before their
 * markers. sourceBlocksText joins the blocks back to the source text
 * without the paragraph numbers. */
export function sourceBlocks(paragraphs: readonly string[]): SourceBlock[] {
  const blocks: SourceBlock[] = [];
  let list: SourceItem[] | null = null;
  let lastLetter = "";
  const flush = () => {
    if (list?.length) blocks.push({ kind: "list", items: list });
    list = null;
    lastLetter = "";
  };
  for (const paragraph of paragraphs)
    for (const raw of paragraph.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      const marker = lineMarker.exec(line);
      if (marker) {
        const letter = marker[1].toLowerCase();
        const item = sourceItem(marker[0].trim(), line.slice(marker[0].length));
        const parent: SourceItem | undefined = list?.at(-1);
        // Roman or letter by context: an open roman list under the last
        // lettered item takes its next numeral ("(x)" after "(ix)") and
        // any longer numeral (a single "(v)" or "(x)" that is also the
        // next letter stays a letter); a new one starts with "(i)" under an item
        // that ends in ":", except after "(h)" (then "(i)" is a letter).
        const nested =
          parent &&
          (parent.children.length > 0
            ? /^[ivxlcdm]{2,}$/.test(letter) ||
              (letter === nextMarker(true, parent.children.length) &&
                letter.charCodeAt(0) !== lastLetter.charCodeAt(0) + 1)
            : letter === "i" &&
              lastLetter !== "h" &&
              parent.text.endsWith(":"));
        if (nested) parent.children.push(item);
        else {
          (list ??= []).push(item);
          lastLetter = letter;
        }
        continue;
      }
      flush();
      const number = paragraphNumber.exec(line);
      const text = number ? line.slice(number[0].length) : line;
      const inline = inlineList(text);
      blocks.push({
        kind: "paragraph",
        number: number ? number[1] : null,
        text: inline ? inline.lead : text,
      });
      if (inline) {
        blocks.push({ kind: "list", items: inline.items });
        if (inline.tail)
          blocks.push({ kind: "paragraph", number: null, text: inline.tail });
      }
    }
  flush();
  return blocks;
}

function itemText(item: SourceItem): string {
  return [
    item.marker,
    item.text,
    ...item.children.map(itemText),
    item.tail ?? "",
  ].join(" ");
}

/** The words of blocks in reading order as shown, list markers included
 * and paragraph numbers left out: equal to the source text without its
 * paragraph numbers, up to white space. */
export function sourceBlocksText(blocks: readonly SourceBlock[]) {
  return blocks
    .map((block) =>
      block.kind === "list" ? block.items.map(itemText).join(" ") : block.text,
    )
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/** A printed paragraph of an objective or strategy text (the document
 * outline): position, page and text with its number. */
export type SourceOrigin = {
  position: number;
  page: number | null;
  text: string;
};

/** The part of the budget document a text comes from. `origin`: the
 * printed paragraphs of each objective and strategy text, in the same
 * order. */
type SourceContent = {
  name: string;
  symbol: string;
  component?: string;
  source: string;
  objectives: string[];
  strategy: string[];
  origin: { objectives: SourceOrigin[][]; strategy: SourceOrigin[][] };
};

/** One run of budget text with its place in the document. `title` names
 * the component when a programme has more than one. `origin`: its
 * printed paragraphs (page, number, text), for the citation line and
 * "Show original". */
export type SourceGroup = {
  title: string | null;
  paragraphs: string[];
  source: string;
  symbol: string;
  origin: SourceOrigin[];
};

/** The fixed opening of an objective in the budget: "The objective, to
 * which this subprogramme contributes, is to …" and its variants ("to
 * which this mission contributes", "to which component 2 of the
 * subprogramme contributes", "of this mission", "The overarching
 * objective", no comma, no clause), after an optional paragraph number. */
const objectiveOpening = new RegExp(
  String.raw`^(\s*(?:${paragraphNumberPattern})?\s*)The (?:overarching )?objective(?:,? to which [^,.;]+? contributes,| of (?:this|the) [\p{L} ]+?)? is to (?=\S)`,
  "u",
);

/** An objective paragraph without its fixed opening (objectiveOpening):
 * "9.87 The objective, to which this subprogramme contributes, is to
 * advance …" → "9.87 To advance …". Only the opening words go; the
 * paragraph number and all other words stay as they are. A paragraph
 * without that opening comes back unchanged. */
export function withoutObjectiveOpening(paragraph: string) {
  return paragraph.replace(
    objectiveOpening,
    (_, number: string) => `${number}To `,
  );
}

/** The objectives or the strategy of a programme unit as in the budget,
 * one group per part of the document (a subprogramme can have several
 * components), in document order; a paragraph that repeats in a later
 * part shows once. Objectives lose their fixed opening
 * (withoutObjectiveOpening). Empty when the budget has no such text. */
export function sourceGroups(
  contents: readonly SourceContent[],
  key: "objectives" | "strategy",
): SourceGroup[] {
  const seen = new Set<string>();
  const groups = contents.flatMap((content) => {
    const kept = content[key].flatMap((paragraph, index) => {
      if (!paragraph.trim() || seen.has(paragraph)) return [];
      seen.add(paragraph);
      const origin = content.origin[key][index];
      if (!origin)
        throw new Error(
          `No printed origin for ${key} ${index} of ${content.symbol} ${content.name}`,
        );
      return [{ paragraph, origin }];
    });
    const paragraphs = kept.map((item) => item.paragraph);
    return paragraphs.length
      ? [
          {
            title: content.component ?? null,
            paragraphs:
              key === "objectives"
                ? paragraphs.map(withoutObjectiveOpening)
                : paragraphs,
            source: content.source,
            symbol: content.symbol,
            origin: kept.flatMap((item) => item.origin),
          },
        ]
      : [];
  });
  const titled = groups.filter((group) => group.title).length > 1;
  return groups.map((group) => (titled ? group : { ...group, title: null }));
}

/** "Page 14" for a budget document link that opens at a page. */
export function sourcePage(href: string) {
  const page = href.match(/#page=(\d+)/)?.[1];
  return page ? Number(page) : null;
}
