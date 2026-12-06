import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { srcAttrs } from "@/lib/sources/attrs";
import type { Aggregate } from "@/lib/sources/parts";
import {
  attributionLabels,
  resultPageFrom,
  type ExtractedResult,
} from "@/lib/system-results";
import styles from "./orgs.module.css";

const FILE = "data/system-results-2025.json";

/** One result from a 2025 annual report: the plain statement, small labels
 * for shared credit and for a period other than 2025, and a "p. N" link to
 * the PDF page it comes from (plain "p. N" where the report URL cannot open
 * at a page). `quote`: the verbatim quote behind a small
 * disclosure (side panel). Sources overlay: the statement and labels are
 * AI-written (checked by a second reader); the page citation and the quote
 * cite the PDF page and the PDF's sha256. */
export function ResultItem({
  result,
  quote = false,
}: {
  result: ExtractedResult;
  quote?: boolean;
}) {
  const credit = attributionLabels[result.attribution];
  const at = `${FILE} → results["${result.id}"]`;
  const page = resultPageFrom(result);
  return (
    <>
      <p
        className={styles.resultStatement}
        {...srcAttrs(
          "ai",
          `${at}.statement`,
          `Written from the quote on PDF p. ${result.page}; checked by a second reader.`,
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
        {result.pageLink === false ? (
          <span className={styles.pageNumber} {...srcAttrs("data", page)}>
            p. {result.page}
          </span>
        ) : (
          <ExternalLink
            href={`${result.reportUrl}#page=${result.page}`}
            className={styles.pageLink}
            newTabLabel="page of the report, opens in new tab"
            {...srcAttrs("data", page)}
          >
            p. {result.page}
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
 * page and the PDF's sha256. Derived (no independent count is stated). */
export function resultsCount(
  code: string,
  results: readonly ExtractedResult[],
  label: string,
): Aggregate {
  return {
    label: `${label}, ${code}`,
    total: results.length,
    unit: "count",
    parts: results.map((result) => ({
      label: result.id,
      value: 1,
      from: resultPageFrom(result),
      url: `${result.reportUrl}#page=${result.page}`,
    })),
  };
}
