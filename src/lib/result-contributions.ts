// Section 23 (regular programme of technical cooperation): each of its 30
// results says which result of its implementing office's own section it
// contributes to ("(Result 3 of subprogramme 1 (A/81/6 (Sect. 18)))";
// importer `crossReferencesOf`, data `contributesTo`). This module finds
// that result on the site, so a card can name it and the panel can link
// to it. Server only (reads the index of all results).
import { formatBudgetHeading } from "./budget-text";
import { indexedBudgetResults } from "./budget-result-index";
import type { ResultContribution } from "./programme-budget";

/** A printed cross-reference with the site result it names. */
export type ResolvedContribution = ResultContribution & {
  /** The site id of the result it names (?result=<id>). */
  id: string;
  /** That result's title as the site shows it. */
  resultTitle: string;
};

/** Section 23 prints the heading "Energy compacts: a milestone on the road
 * to energy integration in Central America" over the Costa Rica text of
 * Sect. 21, subprogramme 3 (A/81/6 (Sect. 23), p. 54); its cross-reference
 * names the one 2025 performance result of that subprogramme, whose own
 * title differs. Reviewed against the PDF: this title is not matched. */
const printedTitleDiffers = new Set([
  "Energy compacts: a milestone on the road to energy integration in Central America",
]);

const key = (text: string) =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const entries = [...indexedBudgetResults.values()].flat();

/** The site result a cross-reference names: same section, subprogramme
 * and label ("Result 3"; "Programme performance in 2025" is the
 * subprogramme's performance result) and the same title. Throws unless
 * exactly one result fits (R10: a link must not point elsewhere). */
export function resolveContribution(
  reference: ResultContribution,
): ResolvedContribution {
  const candidates = entries.filter(
    (entry) =>
      entry.location.section === reference.section &&
      entry.reference.context.subprogramme?.number === reference.subprogramme &&
      (reference.label.startsWith("Result ")
        ? entry.result.label === reference.label
        : entry.kind === "performance"),
  );
  const found = printedTitleDiffers.has(reference.title)
    ? candidates
    : candidates.filter(
        (entry) => key(entry.result.title) === key(reference.title),
      );
  if (found.length !== 1)
    throw new Error(
      `${found.length} results for the cross-reference ${reference.printed} "${reference.title}"`,
    );
  return {
    ...reference,
    id: found[0].reference.id,
    resultTitle: formatBudgetHeading(found[0].reference.title),
  };
}
