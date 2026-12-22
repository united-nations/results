// The UN documents a budget text names, as links: resolutions by number
// ("General Assembly resolution 79/1", "resolutions 1820 (2008) and 1888
// (2009)") and documents by symbol ("A/80/400", "ST/SGB/2024/3"). Pure
// functions without data imports (tests load this file).
import { budgetDocumentHref } from "./budget-citation";

/** A run of text; with `symbol` it names that document. */
export type DocumentPart = { text: string; symbol?: string };

/** A document symbol as printed: "S/2008/456", "A/AC.96/76/5",
 * "ST/SGB/2007/11/Amend.1", "A/81/6 (Sect. 3)/Add.2". A document of two
 * bodies ("A/79/878-S/2025/247") is one document: the first symbol opens
 * it. */
const documentPattern =
  /(?<![\w/.-])((?:A|E|S|ST)(?:\/[A-Z]+(?:\.\d+)?)*(?:\/\d+)+(?: \(Sect\. \w+\))?(?:\/(?:Add|Corr|Rev|Amend)\.\d+)?)(?:-\/?[ES]\/\d{4}\/\d+)?(?![\w/-])/g;

/** The number of a resolution as the budget prints it:
 * - "1888 (2009)": Security Council, number and year;
 * - "2037 (XX)", "319 A (IV)", "671 (XXV) A": number and session, before
 *   1976 (General Assembly) or 1978 (Economic and Social Council);
 * - "79/1", "72/266 B", "ES-10/17", "S-19/2", "2015/30": session (or
 *   year) and number.
 * Not inside a document symbol ("A/78/627"). */
const numberPattern =
  /(?<![\w/.-])(?:(\d{1,4}) \(((?:19|20)\d{2})\)|(\d{1,4})(?: [A-Z])? \(([IVXL]+)\)(?: [A-Z](?![\w-]))?|((?:ES-|S-)?\d{1,4})\/(\d{1,3})(?: ([A-Z])(?![\w-]))?)(?![\w/])/g;

const organPattern =
  /Economic and Social Council|Human Rights Council|Security Council|(?:UN-Habitat|Environment) Assembly|Assembly|Governing Council|UNEA|Conference|Commission\b|ECLAC|ESCAP|UNEP|Council/g;

type Organ = "assembly" | "ecosoc" | "human-rights" | "security" | "other";

function organOf(name: string): Organ {
  if (name === "Assembly") return "assembly";
  if (name === "Economic and Social Council") return "ecosoc";
  if (name === "Human Rights Council") return "human-rights";
  // Its resolutions carry their year ("1888 (2009)"), never this form.
  if (name === "Security Council") return "security";
  return "other";
}

/** The organ a resolution number belongs to: the one named directly after
 * it ("resolution 60/251 of the Assembly", "in its resolution 60/2, the
 * …"), else the last one named before it.
 * "The Council" is the last council named in full before it. null: the
 * text names none (the budget then means the Assembly). */
function organAt(text: string, start: number, end: number): Organ | null {
  const before = text.slice(0, start);
  const owner = /^ of the ((?:[A-Z][\w-]* |and )*(?:Council|Assembly))\b/.exec(
    text.slice(end),
  )?.[1];
  const after = /\b(?:its|In|By|Through) resolutions? $/.test(before)
    ? /^(?: of \d{1,2} \w+ \d{4})?, the ([^,.;]*?(?:Council|Assembly))\b/.exec(
        text.slice(end),
      )?.[1]
    : undefined;
  const names = [...before.matchAll(organPattern)].map((match) => match[0]);
  const following = owner ?? after;
  if (following) {
    const named = [...following.matchAll(organPattern)].at(-1)?.[0];
    if (named) names.push(named);
  }
  const last = names.at(-1);
  if (!last) return null;
  if (last !== "Council") return organOf(last);
  const full = names.findLast((name) => / Council$/.test(name));
  return full ? organOf(full) : "other";
}

/** Resolutions held under another symbol than their number with its
 * letter: the parts of one document (each opened and checked, on
 * mandates.un.org and documents.un.org, 22 December 2026). */
const issuedAs: Record<string, string> = {
  "A/RES/46/185C": "A/RES/46/185",
  "A/RES/66/253A": "A/RES/66/253",
  "A/RES/79/258A": "A/RES/79/258",
  "A/RES/79/258B": "A/RES/79/258",
  "A/RES/80/84A": "A/RES/80/84A-B",
};

/** Resolutions without a page in the UN Mandate Registry (checked 22
 * December 2026): they open on documents.un.org. */
const notInRegistry = new Set([
  "A/RES/75/253C",
  "S/RES/2292(2016)",
  "S/RES/2325(2016)",
  "S/RES/2510(2020)",
  "S/RES/2572(2021)",
  "S/RES/2617(2021)",
  "S/RES/2622(2022)",
  "S/RES/2679(2023)",
]);

/** Symbols without a document of their own on documents.un.org (checked 22
 * December 2026): the programme budget as a whole, issued by section, and
 * one report. They stay plain text. */
const notOnline = new Set(["A/81/6", "E/ECA/COE/44/23"]);

function symbolOf(
  match: RegExpMatchArray,
  organ: Organ | null,
): string | undefined {
  const [, council, year, old, roman, session, number, letter = ""] = match;
  if (council) return `S/RES/${council}(${year})`;
  if (roman) {
    // The parts A, B, C of one old resolution are one document.
    if (organ === "ecosoc") return `E/RES/${old}(${roman})`;
    return organ === "assembly" || organ === null
      ? `A/RES/${old}(${roman})`
      : undefined;
  }
  // Only the Economic and Social Council numbers by year; a session number
  // ("72/279") is then the Assembly's, also after the name of that Council.
  if (/^(?:19|20)\d{2}$/.test(session)) return `E/RES/${session}/${number}`;
  if (organ === "human-rights") return `A/HRC/RES/${session}/${number}`;
  if (organ === "other") return undefined;
  return `A/RES/${session}/${number}${letter}`;
}

/** The resolution numbers and the document symbols in `text`, in order. */
function mentions(text: string) {
  const found = [...text.matchAll(documentPattern)].map((match) => ({
    start: match.index,
    end: match.index + match[0].length,
    symbol: match[1],
  }));
  for (const match of text.matchAll(numberPattern)) {
    const start = match.index;
    const end = start + match[0].length;
    // "resolutions and decisions, including 61/261": resolutions.
    const noun = [
      ...text
        .slice(0, start)
        .matchAll(/\b(?:resolutions? and(?:\/or)? )?(?:resolution|decision)/gi),
    ].at(-1);
    if (!noun || !/^resolution/i.test(noun[0])) continue;
    // The word must stand in the same sentence, and "the biennium 2024/25"
    // or "paragraph 5 (2010)" is not a resolution.
    const between = text.slice(noun.index, start);
    if (/[.!?]\s+\p{Lu}/u.test(between)) continue;
    if (
      /\b(?:biennium|period|years?|seasons?|paragraphs?|para\.) $/.test(between)
    )
      continue;
    const cited = symbolOf(match, organAt(text, start, end));
    if (!cited) continue;
    found.push({ start, end, symbol: issuedAs[cited] ?? cited });
  }
  return found
    .filter(({ symbol }) => !notOnline.has(symbol))
    .sort((a, b) => a.start - b.start);
}

/** `text` cut into runs, each named document with its symbol. The runs
 * join to `text` again. A number stays plain text when the text
 * calls it a decision, or when its organ has no resolutions here (a
 * regional commission, a governing council): no link rather than a wrong
 * one. */
export function documentParts(text: string): DocumentPart[] {
  const parts: DocumentPart[] = [];
  let at = 0;
  for (const { start, end, symbol } of mentions(text)) {
    if (start > at) parts.push({ text: text.slice(at, start) });
    parts.push({ text: text.slice(start, end), symbol });
    at = end;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts;
}

/** Where a named document opens (owner, 22 Dec 2026). A resolution: the
 * UN Mandate Registry, with the resolution in its side panel over the
 * list `registry` (the mandates of the entity or subprogramme the text is
 * about; `#mandate=` is the registry's own "Copy link to this sidebar").
 * Every other document, and a resolution the registry does not hold: the
 * English PDF on documents.un.org. */
export function documentLink(symbol: string, registry: string) {
  return /^(?:A|E|S|A\/HRC)\/RES\//.test(symbol) && !notInRegistry.has(symbol)
    ? {
        href: `${registry}#mandate=${encodeURIComponent(symbol)}`,
        site: "UN Mandate Registry",
      }
    : { href: budgetDocumentHref(symbol), site: "documents.un.org" };
}
