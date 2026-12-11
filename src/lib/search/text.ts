/**
 * Search in the programme texts of the budget (objectives, strategies,
 * mandates and background): the record format of
 * /data/search-texts.json and a pure substring matcher that returns one
 * snippet per text. Loaded only when a query reaches SUBSTRING_MIN
 * characters (the file is large).
 */
import { fold, SCORE, SUBSTRING_MIN, type IndexTarget } from "./index";

export interface TextRecord {
  id: string;
  /** The programme, office or section the text belongs to. */
  label: string;
  /** "DPPA · Subprogramme 2 · Section 3". */
  context: string;
  target: IndexTarget;
  /** [heading, text]: "Strategy", "Objective", "Mandates and background".
   * Text with single spaces (the builder collapses white space). */
  parts: [heading: string, text: string][];
}

export interface TextIndex {
  records: TextRecord[];
}

/** Score of the text group (below every name match): a phrase hit, or all
 * words somewhere in one text. */
export const TEXT_SCORE = {
  phrase: SCORE.substring - 1,
  words: SCORE.substring - 2,
} as const;

/** Characters of context on each side of the match. */
export const SNIPPET_SIDE = 80;

/**
 * The text folded as `fold` does (lower case, no diacritics, apostrophes
 * dropped, other punctuation as one space), with a space before and
 * after, and for each folded character its index in the text. So
 * "women’s rights" and "Secretary-General" match the queries "women's
 * rights" and "secretary general", and a match maps back to the text.
 */
export function foldIndexed(text: string): { folded: string; at: Int32Array } {
  const out: string[] = [" "];
  const at: number[] = [0];
  let space = true;
  for (let index = 0; index < text.length;) {
    const code = text.codePointAt(index)!;
    const size = code > 0xffff ? 2 : 1;
    const char = text.slice(index, index + size);
    let base: string;
    if (code < 128)
      base =
        (code >= 48 && code <= 57) || (code >= 97 && code <= 122)
          ? char
          : code >= 65 && code <= 90
            ? char.toLowerCase()
            : code === 39 || code === 96
              ? ""
              : " ";
    else if (char === "’") base = "";
    else {
      base = char
        .normalize("NFD")
        .replace(/\p{M}+/gu, "")
        .toLowerCase();
      if (base && !/^[\p{L}\p{N}]+$/u.test(base)) base = " ";
    }
    if (base === " ") {
      if (!space) {
        out.push(" ");
        at.push(index);
        space = true;
      }
    } else
      for (const letter of base) {
        out.push(letter);
        at.push(index);
        space = false;
      }
    index += size;
  }
  if (!space) {
    out.push(" ");
    at.push(text.length);
  }
  return { folded: out.join(""), at: Int32Array.from(at) };
}

export interface PreparedText {
  record: TextRecord;
  folded: { folded: string; at: Int32Array }[];
}

export function prepareTexts(records: readonly TextRecord[]): PreparedText[] {
  return records.map((record) => ({
    record,
    folded: record.parts.map(([, text]) => foldIndexed(text)),
  }));
}

export interface TextHit {
  record: TextRecord;
  heading: string;
  /** The snippet: text before the match, the match, text after. */
  before: string;
  match: string;
  after: string;
  phrase: boolean;
}

/** The snippet around [start, end) of `text`, cut at word boundaries. */
export function snippet(text: string, start: number, end: number) {
  let from = Math.max(0, start - SNIPPET_SIDE);
  let to = Math.min(text.length, end + SNIPPET_SIDE);
  if (from > 0) {
    const space = text.indexOf(" ", from);
    from = space >= 0 && space < start ? space + 1 : from;
  }
  if (to < text.length) {
    const space = text.lastIndexOf(" ", to);
    to = space > end ? space : to;
  }
  return {
    before: `${from > 0 ? "…" : ""}${text.slice(from, start)}`,
    match: text.slice(start, end),
    after: `${text.slice(end, to)}${to < text.length ? "…" : ""}`,
  };
}

/** A token that must be a whole word: a number ("5" is not "50"), or a
 * word shorter than SUBSTRING_MIN. Other tokens start a word. */
const wholeWord = (token: string) =>
  /^\d+$/.test(token) || token.length < SUBSTRING_MIN;

/** The first place in `folded` where `query` starts a word (and, when it
 * ends in a digit, ends one), or -1. */
function wordMatch(folded: string, query: string) {
  const exact = /\d$/.test(query) || wholeWord(query);
  for (
    let at = folded.indexOf(` ${query}`);
    at >= 0;
    at = folded.indexOf(` ${query}`, at + 1)
  )
    if (!exact || folded[at + 1 + query.length] === " ") return at + 1;
  return -1;
}

/**
 * Texts that hold the query: as one phrase (first), else every word of it.
 * Matches start at a word; numbers and short words match whole words only.
 * One hit per record (its first matching part); the snippet marks the
 * match up to the end of its last word. Empty below SUBSTRING_MIN
 * characters. Within phrase and word hits, the file order stays.
 */
export function searchTexts(
  prepared: readonly PreparedText[],
  rawQuery: string,
): TextHit[] {
  const query = fold(rawQuery);
  if (query.length < SUBSTRING_MIN) return [];
  const tokens = query.split(" ");
  const longest = tokens.reduce((a, b) => (b.length > a.length ? b : a));
  const hitAt = (
    record: TextRecord,
    index: number,
    part: { folded: string; at: Int32Array },
    start: number,
    length: number,
    phrase: boolean,
  ): TextHit => {
    const end = part.folded.indexOf(" ", start + length);
    return {
      record,
      heading: record.parts[index][0],
      ...snippet(record.parts[index][1], part.at[start], part.at[end]),
      phrase,
    };
  };
  const phraseHits: TextHit[] = [];
  const wordHits: TextHit[] = [];
  for (const { record, folded } of prepared) {
    let found: TextHit | null = null;
    for (let index = 0; index < folded.length && !found; index += 1) {
      const start = wordMatch(folded[index].folded, query);
      if (start >= 0)
        found = hitAt(record, index, folded[index], start, query.length, true);
    }
    if (found) {
      phraseHits.push(found);
      continue;
    }
    if (tokens.length > 1)
      for (let index = 0; index < folded.length && !found; index += 1) {
        const part = folded[index];
        if (!tokens.every((token) => wordMatch(part.folded, token) >= 0))
          continue;
        const start = wordMatch(part.folded, longest);
        found = hitAt(record, index, part, start, longest.length, false);
      }
    if (found) wordHits.push(found);
  }
  return [...phraseHits, ...wordHits];
}
