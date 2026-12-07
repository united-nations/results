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

/** One result from a 2025 annual report: the plain statement, small labels
 * for shared credit and for a period other than 2025, and a "p. N" link to
 * the PDF page it comes from (plain "p. N" where the report URL cannot open
 * at a page). Web reports (no PDF): a link with the web page's short title
 * that scrolls to the quote (#:~:text=). `quote`: the verbatim quote behind
 * a small disclosure (side panel). Sources overlay: the statement and labels
 * are AI-written (checked by a second reader); the citation and the quote
 * cite the PDF page and the PDF's sha256, or the web page and the text
 * fragment. */
export function ResultItem({
  result,
  quote = false,
}: {
  result: ExtractedResult;
  quote?: boolean;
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
      <p className={styles.resultMeta}>
        {credit && (
          <span
            className={styles.resultTag}
            {...srcAttrs("ai", `${at}.attribution`)}
          >
            {credit}
          </span>
        )}
        {result.periodLabel && (
          <span
            className={styles.resultTag}
            {...srcAttrs("ai", `${at}.periodLabel`)}
          >
            {result.periodLabel}
          </span>
        )}
        {citation.href === null ? (
          <span className={styles.pageNumber} {...srcAttrs("data", page)}>
            {citation.label}
          </span>
        ) : (
          <ExternalLink
            href={citation.href}
            className={styles.pageLink}
            newTabLabel={
              citation.kind === "web"
                ? "web page of the report, opens in new tab"
                : "page of the report, opens in new tab"
            }
            {...srcAttrs("data", page)}
          >
            {citation.label}
          </ExternalLink>
        )}
      </p>
      {quote && (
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
