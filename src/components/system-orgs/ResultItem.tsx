import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { attributionLabels, type ExtractedResult } from "@/lib/system-results";
import styles from "./orgs.module.css";

/** One result from a 2025 annual report: the plain statement, small labels
 * for shared credit and for a period other than 2025, and a "p. N" link to
 * the PDF page it comes from (plain "p. N" where the report URL cannot open
 * at a page). `quote`: the verbatim quote behind a small
 * disclosure (side panel). */
export function ResultItem({
  result,
  quote = false,
}: {
  result: ExtractedResult;
  quote?: boolean;
}) {
  const credit = attributionLabels[result.attribution];
  return (
    <>
      <p className={styles.resultStatement}>{result.statement}</p>
      <p className={styles.resultMeta}>
        {credit && <span className={styles.resultTag}>{credit}</span>}
        {result.periodLabel && (
          <span className={styles.resultTag}>{result.periodLabel}</span>
        )}
        {result.pageLink === false ? (
          <span className={styles.pageNumber}>p. {result.page}</span>
        ) : (
          <ExternalLink
            href={`${result.reportUrl}#page=${result.page}`}
            className={styles.pageLink}
            newTabLabel="page of the report, opens in new tab"
          >
            p. {result.page}
          </ExternalLink>
        )}
      </p>
      {quote && (
        <details className={styles.resultQuote}>
          <summary>Quote</summary>
          <blockquote>“{result.quote}”</blockquote>
        </details>
      )}
    </>
  );
}
