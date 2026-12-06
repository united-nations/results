import { ArrowUpRight } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { cn } from "@/lib/utils";
import { describeReport, type AnnualReport } from "@/lib/system-results";
import styles from "./system-results.module.css";

/** The annual report of a body: heading, the document (linked only when its
 * URL was verified), period, kind of document and a plain note when there
 * is no report for 2025. `plain`: without the rule above (panel, table). */
export function ReportLink({
  report,
  plain = false,
  heading = true,
  className,
}: {
  report: AnnualReport;
  plain?: boolean;
  heading?: boolean;
  className?: string;
}) {
  const view = describeReport(report);
  return (
    <div className={cn(styles.report, plain && styles.reportPlain, className)}>
      {heading && <span className={styles.reportHeading}>{view.heading}</span>}
      {view.document &&
        (view.document.url ? (
          <ExternalLink href={view.document.url} className={styles.reportTitle}>
            {view.document.title}
            <ArrowUpRight aria-hidden />
          </ExternalLink>
        ) : (
          <span className={styles.reportTitle}>{view.document.title}</span>
        ))}
      {view.document && view.document.details.length > 0 && (
        <span className={styles.reportDetails}>
          {view.document.details.join(" · ")}
        </span>
      )}
      {view.note && <span className={styles.reportNote}>{view.note}</span>}
    </div>
  );
}
