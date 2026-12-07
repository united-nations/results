import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { srcAttrs } from "@/lib/sources/attrs";
import type { Aggregate } from "@/lib/sources/parts";
import {
  attributionLabels,
  resultCitation,
  type ExtractedResult,
} from "@/lib/system-results";
import styles from "./orgs.module.css";

const FILE = "data/system-results-2025.json";

/** One result from a 2025 annual report: the plain statement and a small
 * label for shared credit. On a preview card (`card`) nothing more: no
 * citation, page or period. In the side panel also the period when it is
 * not 2025, a "Read more" link that opens the report at the page the
 * result comes from (web reports: the web page, scrolled to the quote by
 * #:~:text=; the page number is not shown, only read to screen readers),
 * and the verbatim quote behind a small disclosure. Sources overlay: the
 * statement and labels are AI-written (checked by a second reader); the
 * link and the quote cite the PDF page and the PDF's sha256, or the web
 * page and the text fragment. */
export function ResultItem({
  result,
  card = false,
}: {
  result: ExtractedResult;
  card?: boolean;
}) {
  const credit = attributionLabels[result.attribution];
  const at = `${FILE} → results["${result.id}"]`;
  const citation = resultCitation(result);
  const page = citation.from;
  return (
    <>
      <p
        className={styles.resultStatement}
        {...srcAttrs(
          "ai",
          `${at}.statement`,
          `Written from the quote on ${citation.kind === "web" ? `web page “${citation.label}”` : `PDF ${citation.label}`}; checked by a second reader.`,
        )}
      >
        {result.statement}
      </p>
      {(credit || !card) && (
        <p className={styles.resultMeta}>
          {credit && (
            <span
              className={styles.resultTag}
              {...srcAttrs("ai", `${at}.attribution`)}
            >
              {credit}
            </span>
          )}
          {!card && result.periodLabel && (
            <span
              className={styles.resultTag}
              {...srcAttrs("ai", `${at}.periodLabel`)}
            >
              {result.periodLabel}
            </span>
          )}
          {!card && (
            <ExternalLink
              // Where the report cannot open at a page: the report itself.
              href={citation.href ?? result.reportUrl}
              className={styles.pageLink}
              newTabLabel={
                citation.kind === "web"
                  ? `web page “${citation.label}”, opens in new tab`
                  : citation.href
                    ? `report, ${citation.label.replace("p.", "page")}, opens in new tab`
                    : `report; the result is on ${citation.label.replace("p.", "page")}; opens in new tab`
              }
              {...srcAttrs("data", page)}
            >
              Read more
            </ExternalLink>
          )}
        </p>
      )}
      {!card && (
        <details className={styles.resultQuote}>
          <summary>Quote</summary>
          <blockquote {...srcAttrs("quote", page, `${at}.quote`)}>
            “{result.quote}”
          </blockquote>
        </details>
      )}
    </>
  );
}

/** Parts of a count of 2025 results: one per result, each citing its PDF
 * page and the PDF's sha256, or its web page and text fragment. Derived (no
 * independent count is stated). */
export function resultsCount(
  code: string,
  results: readonly ExtractedResult[],
  label: string,
): Aggregate {
  return {
    label: `${label}, ${code}`,
    total: results.length,
    unit: "count",
    parts: results.map((result) => {
      const citation = resultCitation(result);
      return {
        label: result.id,
        value: 1,
        from: citation.from,
        url: citation.href ?? result.reportUrl,
      };
    }),
  };
}
