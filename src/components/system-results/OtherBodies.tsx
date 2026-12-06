"use client";

import { ChevronDown } from "lucide-react";
import { highlightLabel, type OtherBody } from "@/lib/system-results";
import orgs from "../system-orgs/orgs.module.css";
import { HighlightText } from "./HighlightText";
import { ReportLink } from "./ReportLink";
import styles from "./system-results.module.css";

/** Bodies without an organization card, in a disclosure (closed at
 * first): one row each with its annual report. Rows that name no document
 * are left out and counted. One column on phones (no sideways scroll). */
export function OtherBodies({
  bodies,
  listed,
  withoutReport,
  onOpen,
}: {
  /** Listed bodies that match the search and the Show filter. */
  bodies: OtherBody[];
  /** All listed bodies (they name a document). */
  listed: number;
  /** Bodies left out because they name no document. */
  withoutReport: number;
  onOpen: (code: string) => void;
}) {
  return (
    <details className={styles.others}>
      <summary className={styles.othersSummary}>
        <span>
          Other UN bodies{" "}
          <span className="font-normal text-muted-foreground">
            ·{" "}
            {bodies.length === listed
              ? listed
              : `${bodies.length} of ${listed}`}
          </span>
        </span>
        <ChevronDown aria-hidden className={orgs.aboutChevron} />
      </summary>
      <p className={styles.othersIntro}>
        Departments, offices, commissions, missions and other bodies of the UN
        System Chart without an organization card here. Many report through a
        report of the Secretary-General or of their governing body; the list
        names that document. {withoutReport} more bodies have no report and are
        not listed.
      </p>
      {bodies.length ? (
        <ul className={styles.otherList}>
          {bodies.map((body) => (
            <li key={body.report.acronym} className={styles.otherRow}>
              <div className="min-w-0">
                <span className={styles.otherName}>{body.report.acronym}</span>
                {body.report.name !== body.report.acronym && (
                  <span className={styles.otherFull}>{body.report.name}</span>
                )}
                {body.shownUnder && (
                  <button
                    type="button"
                    className={styles.otherLink}
                    onClick={() => onOpen(body.shownUnder as string)}
                    aria-haspopup="dialog"
                  >
                    2024 highlights under{" "}
                    {body.shownUnder === "Peacekeeping Operations"
                      ? "Peacekeeping"
                      : body.shownUnder}
                  </button>
                )}
              </div>
              <div className="min-w-0">
                <ReportLink report={body.report} plain />
                {body.highlights2024.map((record) => (
                  <div key={record.id} className={styles.otherQuote}>
                    <span className={styles.blockLabel}>{highlightLabel}</span>
                    <p>
                      <HighlightText record={record} />
                    </p>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.othersIntro}>No other body matches.</p>
      )}
    </details>
  );
}
