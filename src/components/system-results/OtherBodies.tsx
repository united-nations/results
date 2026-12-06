"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@un-eosg/ui/components/data-table";
import { SectionTitle } from "@/components/look";
import { statusLabels, type OtherBody } from "@/lib/system-results";
import { HighlightText } from "./HighlightText";
import { ReportLink } from "./ReportLink";
import styles from "./system-results.module.css";

/** Bodies without an organization card: one table row each, with the
 * annual report and, for Secretariat departments, a link to the card that
 * shows their highlights. */
export function OtherBodies({
  bodies,
  total,
  onOpen,
}: {
  bodies: OtherBody[];
  total: number;
  onOpen: (code: string) => void;
}) {
  return (
    <section aria-labelledby="other-bodies" className={styles.others}>
      <SectionTitle
        as="h2"
        id="other-bodies"
        light={` · ${bodies.length === total ? total : `${bodies.length} of ${total}`}`}
      >
        Other UN bodies
      </SectionTitle>
      <p className={styles.othersIntro}>
        Departments, offices, commissions, missions and other bodies of the UN
        System Chart without an organization card here, with their annual
        report. Many report through a report of the Secretary-General or of
        their governing body; the table names that document.
      </p>
      {bodies.length ? (
        <Table className={styles.othersTable}>
          <TableHeader>
            <TableRow>
              <TableHead>Body</TableHead>
              <TableHead>Report</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bodies.map((body) => (
              <TableRow key={body.report.acronym}>
                <TableCell>
                  <span className={styles.otherName}>
                    {body.report.acronym}
                  </span>
                  {body.report.name !== body.report.acronym && (
                    <span className={styles.otherFull}>{body.report.name}</span>
                  )}
                  {body.highlights2024.map((record) => (
                    <p key={record.id} className={styles.otherQuote}>
                      <HighlightText record={record} />{" "}
                      <span className="text-muted-foreground">(2024)</span>
                    </p>
                  ))}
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
                </TableCell>
                <TableCell>
                  <ReportLink report={body.report} plain heading={false} />
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {statusLabels[body.report.status]}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className={styles.othersIntro}>No other body matches.</p>
      )}
    </section>
  );
}
