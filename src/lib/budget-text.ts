type ListItem = { text: string; children: string[] };

export type BudgetTextBlock =
  | { kind: "paragraph" | "heading"; text: string }
  | { kind: "list"; items: ListItem[] };

export function formatBudgetHeading(heading: string) {
  return heading.replace(
    /^([\s\p{Ps}\p{Pi}"']*)(\p{Ll})([\p{L}\p{M}\p{Pd}'’]*)/u,
    (word, opening: string, first: string, rest: string) =>
      // Preserve stylized names such as e-deleGATE when they start a heading.
      /[\p{Lu}\p{Lt}]/u.test(rest)
        ? word
        : `${opening}${first.toUpperCase()}${rest}`,
  );
}

/** A printed paragraph number, in every form of A/81/6: "9.22",
 * "29B.12", "5.III.12", "31.II.2", the annex form "A.4" (Sect. 4 and 15,
 * N1) and plain "136." (Sect. 3/Add.2–4). One pattern for the reading
 * text, the objective and strategy texts and the citations. */
export const paragraphNumberPattern = String.raw`\d{1,3}[A-Z]?(?:\.(?:[IVXLCDM]+|\d+))*\.\d+\.?|[A-Z]\.\d+\.?|\d{1,3}\.`;
const paragraphNumber = new RegExp(
  String.raw`^(?:${paragraphNumberPattern})\s+(?=[\p{Lu}“‘"'(])`,
  "u",
);
/** The roman numeral after `index` items: nextRoman[4] is "v". */
const nextRoman = [
  "i",
  "ii",
  "iii",
  "iv",
  "v",
  "vi",
  "vii",
  "viii",
  "ix",
  "x",
  "xi",
  "xii",
  "xiii",
  "xiv",
  "xv",
  "xvi",
  "xvii",
  "xviii",
  "xix",
  "xx",
];
const listMarker = /^\(([a-z]|[ivxlcdm]{2,})\)\s+/i;
const inlineAlpha = /(:\s+)\(a\)\s+.+;\s*\(b\)\s+/i;
const inlineRoman = /(:\s+)\(i\)\s+.+;\s*\(ii\)\s+/i;

function splitSourceLine(raw: string): string[] {
  const line = raw.trim().replace(paragraphNumber, "");
  if (inlineAlpha.test(line)) {
    return line
      .split(/(?<=:)\s+(?=\(a\)\s)|(?<=;)\s*(?=\([b-z]\)\s)/i)
      .flatMap(splitRomanList);
  }
  return splitRomanList(line);
}

function splitRomanList(line: string) {
  if (!inlineRoman.test(line)) return [line];
  return line.split(/(?<=:)\s+(?=\(i\)\s)|(?<=;)\s*(?=\([ivxlcdm]{2,}\)\s)/i);
}

export function formatBudgetText(
  paragraphs: readonly string[],
): BudgetTextBlock[] {
  const blocks: BudgetTextBlock[] = [];
  for (const paragraph of paragraphs) {
    let current: ListItem[] = [];
    let lastLetter = "";
    const flush = () => {
      if (current.length) blocks.push({ kind: "list", items: current });
      current = [];
      lastLetter = "";
    };

    for (const line of paragraph.split(/\r?\n/).flatMap(splitSourceLine)) {
      const marker = listMarker.exec(line);
      if (!marker) {
        flush();
        if (line) {
          const kind = /^lessons learned(?: and planned changes?)?$/i.test(line)
            ? "heading"
            : "paragraph";
          blocks.push({ kind, text: line });
        }
        continue;
      }

      const letter = marker[1].toLowerCase();
      const text = line.slice(marker[0].length);
      const item = current.at(-1);
      // Lower-roman bullets follow a lettered item ending in a colon.
      // A standalone '(i)' following '(h)' is the ninth lettered bullet.
      // In an open roman list, a single '(v)' or '(x)' is roman when it is
      // the next numeral ('(x)' after '(ix)') and not the next letter.
      const nested =
        item &&
        (item.children.length > 0
          ? /^[ivxlcdm]{2,}$/.test(letter) ||
            (letter === nextRoman[item.children.length] &&
              letter.charCodeAt(0) !== lastLetter.charCodeAt(0) + 1)
          : letter === "i" && lastLetter !== "h" && item.text.endsWith(":"));
      if (nested) {
        item.children.push(text);
      } else {
        current.push({ text, children: [] });
        lastLetter = letter;
      }
    }
    flush();
  }
  return blocks;
}
