import { normalizeSearchText } from "@/lib/search-text";

/** Marks the search terms in a text, ignoring case and diacritics. */
export function Highlight({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return text;
  // Map each character of the normalized text back to the original.
  let normalized = "";
  const origin: number[] = [];
  for (let index = 0; index < text.length; index++) {
    const part = normalizeSearchText(text[index]);
    normalized += part;
    for (let step = 0; step < part.length; step++) origin.push(index);
  }
  const marked = new Array<boolean>(text.length).fill(false);
  for (const term of terms) {
    let from = normalized.indexOf(term);
    while (from !== -1) {
      for (let index = from; index < from + term.length; index++)
        marked[origin[index]] = true;
      from = normalized.indexOf(term, from + term.length);
    }
  }
  if (!marked.includes(true)) return text;
  const pieces: { text: string; mark: boolean }[] = [];
  for (let index = 0; index < text.length; index++) {
    const last = pieces.at(-1);
    if (last && last.mark === marked[index]) last.text += text[index];
    else pieces.push({ text: text[index], mark: marked[index] });
  }
  return pieces.map((piece, index) =>
    piece.mark ? (
      <mark
        key={index}
        className="rounded-sm bg-un-blue/10 font-medium text-inherit"
      >
        {piece.text}
      </mark>
    ) : (
      piece.text
    ),
  );
}
