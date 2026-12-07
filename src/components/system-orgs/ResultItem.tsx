"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { srcAttrs } from "@/lib/sources/attrs";
import type { Aggregate } from "@/lib/sources/parts";
import {
  attributionLabels,
  cardResults,
  resultCitation,
  type Attribution,
  type ExtractedResult,
} from "@/lib/system-results";
import styles from "./orgs.module.css";

const FILE = "data/system-results-2025.json";

/** What the shared-credit labels mean (shown only in the details). */
export const creditNotes: Record<Attribution, string | null> = {
  direct: null,
  supported:
    "The organization achieved this together with governments or other organizations.",
  joint:
    "The organization achieved this together with governments or other organizations.",
  collective:
    "The figure is for a whole group (for example all partners of a programme). The report does not give the organization’s own share.",
};

/** What a period label means (shown only in the details). A result has a
 * period label only when its figure is not for the calendar year 2025. */
export const periodNote = "The figure is not for the calendar year 2025 alone.";
export const cumulativeNote =
  "The figure is a total over more than one year, not 2025 alone.";
const vagueLabels = new Set(["Several years", "Not only 2025"]);

/** The details of a period label, from the result's own data: a total over
 * years (a cumulative figure) or not, and the period as the report gives
 * it (metrics[].period, "not stated" left out). */
export function periodText(result: ExtractedResult) {
  const metrics = result.metrics as { period?: string; cumulative?: boolean }[];
  const cumulative =
    result.flags.includes("cumulative_multi_year") ||
    metrics.some((metric) => metric.cumulative === true);
  const periods = [
    ...new Set(
      metrics
        .map((metric) => metric.period?.trim() ?? "")
        .filter((period) => period && !/^not stated$/i.test(period)),
    ),
  ];
  return [
    cumulative ? cumulativeNote : periodNote,
    periods.length
      ? `The report gives the period as: ${periods.join("; ")}.`
      : result.periodLabel && vagueLabels.has(result.periodLabel)
        ? "The report does not state the exact period."
        : null,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Longest statement a card shows when it can choose (about four lines on
 * the narrowest card), so that a card never cuts a sentence. */
export const cardStatementMax = 140;

/** The result a card shows: the best result (cardResults order) whose
 * statement is short enough for the card, else the best one. */
export function cardResult(results: readonly ExtractedResult[]) {
  const ordered = cardResults(results, results.length);
  return (
    ordered.find((result) => result.statement.length <= cardStatementMax) ??
    ordered[0] ??
    null
  );
}

/** One result from a 2025 annual report.
 *
 * Card (`card`): only the plain statement.
 *
 * Side panel: the statement and one "Details" button (aria-expanded). The
 * details hold what the default view leaves out: the period when it is
 * not 2025 and the shared credit, each with what it means; the verbatim
 * quote; and a link that opens the report at the page of the
 * result (web reports: the web page, scrolled to the quote by
 * #:~:text=; the page number is only read to screen readers).
 *
 * Sources overlay: the statement and labels are AI-written (checked by a
 * second reader); the link and the quote cite the PDF page and the PDF's
 * sha256, or the web page and the text fragment. */
export function ResultItem({
  result,
  card = false,
}: {
  result: ExtractedResult;
  card?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const at = `${FILE} → results["${result.id}"]`;
  const citation = resultCitation(result);
  const statement = (
    <p
      id={`${id}-statement`}
      className={styles.resultStatement}
      {...srcAttrs(
        "ai",
        `${at}.statement`,
        `Written from the quote on ${citation.kind === "web" ? `web page “${citation.label}”` : `PDF ${citation.label}`}; checked by a second reader.`,
      )}
    >
      {result.statement}
    </p>
  );
  if (card) return statement;

  const credit = attributionLabels[result.attribution];
  const creditNote = creditNotes[result.attribution];
  const partners =
    credit && result.partners?.length ? result.partners.join(", ") : null;
  const page = citation.from;
  return (
    <div>
      <div className={styles.resultLine}>
        {statement}
        <button
          type="button"
          className={styles.detailsToggle}
          aria-expanded={open}
          aria-controls={`${id}-details`}
          aria-describedby={`${id}-statement`}
          onClick={() => setOpen(!open)}
        >
          Details
          <ChevronDown aria-hidden />
        </button>
      </div>
      <div id={`${id}-details`} className={styles.resultDetails} hidden={!open}>
        {(result.periodLabel || credit) && (
          <dl className={styles.resultFacts}>
            {result.periodLabel && (
              <div>
                <dt>Period</dt>
                <dd>
                  <span {...srcAttrs("ai", `${at}.periodLabel`)}>
                    {result.periodLabel}
                  </span>
                  . {periodText(result)}
                </dd>
              </div>
            )}
            {credit && creditNote && (
              <div>
                <dt {...srcAttrs("ai", `${at}.attribution`)}>{credit}</dt>
                <dd>
                  {creditNote}
                  {partners && (
                    <>
                      {" "}
                      Named partners:{" "}
                      <span {...srcAttrs("ai", `${at}.partners`)}>
                        {partners}
                      </span>
                      .
                    </>
                  )}
                </dd>
              </div>
            )}
          </dl>
        )}
        <blockquote {...srcAttrs("quote", page, `${at}.quote`)}>
          “{result.quote}”
        </blockquote>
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
          {citation.kind === "web"
            ? "Open the web page"
            : citation.href
              ? "Open the report at this page"
              : "Open the report"}
        </ExternalLink>
      </div>
    </div>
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
