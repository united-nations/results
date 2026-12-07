// Matches a printed budget row label (Open UN node label) to a subprogramme
// name of the programme budget data. Used by prepare-secretariat-budget.mjs
// and its test.

export const normalizeLabel = (value) =>
  String(value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** The printed row label without the words that the budget adds around a
 * subprogramme name: "Subprogramme 1. " before it (A/81/6 (Sect. 29A),
 * (Sect. 29B)), "(formerly Information and outreach)" or "(to be
 * discontinued in 2027)" after it (A/81/6 (Sect. 4), p. 35). */
export function rowName(label) {
  return String(label ?? "")
    .replace(/^\s*Subprogramme\s+\d+\.\s*/i, "")
    .replace(/\s*\((?:formerly [^)]*|to be discontinued in \d{4})\)\s*$/i, "");
}

/** True when the row label names the subprogramme. Besides the exact name
 * (after rowName), two printed forms (A14):
 * - a footnote letter glued to the last word, "Coordination of humanitarian
 *   action and emergency responsea" (A/81/6 (Sect. 27), p. 28): the label
 *   is the name plus one letter;
 * - a shorter name in another table, "Technology, innovation, connectivity
 *   and infrastructure" (XB table, A/81/6 (Sect. 18), p. 82) for "…
 *   infrastructure development" (RB table, p. 81): the name starts with
 *   the whole label, which has at least three words.
 * Callers also compare the subprogramme number. */
export function sameProgrammeRow(label, name) {
  const row = normalizeLabel(rowName(label));
  const programme = normalizeLabel(name);
  if (!row || !programme) return false;
  if (row === programme) return true;
  if (/^[a-z]$/.test(row.slice(programme.length)) && row.startsWith(programme))
    return true;
  return row.split(" ").length >= 3 && programme.startsWith(`${row} `);
}
