/* The text of a 2025 result on the Organizations page (card and panel)
 * and which result a card shows. */
import { srcAttrs } from "@/lib/sources/attrs";
import {
  cardResults,
  resultCitation,
  type ExtractedResult,
} from "@/lib/system-results";

const FILE = "data/system-results-2025.json";

/** Longest text a card shows when it can choose (about four lines on
 * the narrowest card), so that a card never cuts a sentence. */
export const cardStatementMax = 140;

/** The text the page shows for a result (owner, 8 Dec 2026: "go with
 * short texts"): the short headline (the statement with words removed),
 * else the full statement. */
export const resultText = (result: ExtractedResult) =>
  result.headline ?? result.statement;

/** The results of a card, best first (cardResults order); with a Goal
 * chosen, the results tagged with that Goal first. */
export function orderedForCard(
  results: readonly ExtractedResult[],
  goal: number | null = null,
) {
  const ordered = cardResults(results, results.length);
  if (goal === null) return ordered;
  return [
    ...ordered.filter((result) => result.sdgs.includes(goal)),
    ...ordered.filter((result) => !result.sdgs.includes(goal)),
  ];
}

/** The result a card shows: the best result (orderedForCard) whose text is
 * short enough for the card, else the best one. With a Goal chosen, a
 * result tagged with that Goal comes first when there is one. */
export function cardResult(
  results: readonly ExtractedResult[],
  goal: number | null = null,
) {
  const ordered = orderedForCard(results, goal);
  const pool =
    goal === null
      ? ordered
      : ordered.filter((result) => result.sdgs.includes(goal));
  const short = (list: ExtractedResult[]) =>
    list.find((result) => resultText(result).length <= cardStatementMax);
  return short(pool) ?? pool[0] ?? short(ordered) ?? ordered[0] ?? null;
}

/** The verification of the statements, in plain words: the source files
 * name an AI model as the verifier (extraction.verifier). */
export const statementCheck =
  "checked against the report text in a second AI pass, not by a person";

/** Sources overlay of a result's text: the headline (the statement with
 * words removed; the overlay shows the full statement) or the statement. */
export function resultTextAttrs(result: ExtractedResult) {
  const at = `${FILE} → results["${result.id}"]`;
  const citation = resultCitation(result);
  const where =
    citation.kind === "web"
      ? `web page “${citation.label}”`
      : `PDF ${citation.label}`;
  return result.headline
    ? srcAttrs(
        "ai",
        `${at}.headline`,
        `Headline: the statement with words removed; a script checks that only these words went and the numbers are unchanged; not yet read by a person. Statement: “${result.statement}” Written by an AI model from the quote on ${where}; ${statementCheck}.`,
      )
    : srcAttrs(
        "ai",
        `${at}.statement`,
        `Written by an AI model from the quote on ${where}; ${statementCheck}.`,
      );
}
