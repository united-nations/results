import { TriangleAlert } from "lucide-react";
import type { Indicator } from "@/lib/peacekeeping";
import { printed } from "@/lib/peacekeeping";
import { cn } from "@/lib/utils";
import { PriorPlanValue, SamePlanNote } from "./PriorPlan";
import styles from "./peacekeeping.module.css";

const kindLabel = {
  actual: "Actual",
  planned: "Planning figure",
  unclear: "Unclear",
} as const;

/** The five years of an indicator as printed: actual years first, then the
 * planning figures in a lighter style. A source flag is shown beside the
 * cell it concerns, with the printed value unchanged. */
export function IndicatorSeries({
  indicator,
  showPlanned,
}: {
  indicator: Indicator;
  showPlanned: boolean;
}) {
  const entries = indicator.series.filter(
    (e) => showPlanned || e.kind !== "planned",
  );
  if (!entries.length)
    return (
      <p className={styles.noSeries}>
        The report gives no figures for this indicator.
      </p>
    );
  return (
    <>
      <dl className={styles.series}>
        {entries.map((e) => {
          const flagged = indicator.flag?.periods.includes(e.period);
          return (
            <div
              key={e.period}
              className={cn(
                styles.seriesCell,
                e.kind !== "actual" && styles.seriesPlanned,
              )}
              title={e.kind === "actual" ? undefined : kindLabel[e.kind]}
            >
              <dt>
                {e.period}
                {e.kind !== "actual" && (
                  <span className={styles.seriesKind}>{kindLabel[e.kind]}</span>
                )}
              </dt>
              <dd>
                {printed(e)}
                {flagged && (
                  <TriangleAlert
                    className={styles.flagIcon}
                    aria-label="See the note below"
                  />
                )}
                {e.period === "2024/25" && (
                  <PriorPlanValue indicator={indicator} />
                )}
                {e.planned && (
                  <span className={styles.seriesKind}>
                    planned {printed(e.planned)}
                  </span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      <SamePlanNote indicator={indicator} />
      {indicator.flag && (
        <p className={styles.flagNote}>
          <TriangleAlert aria-hidden className={styles.flagIcon} /> Check in the
          report: {indicator.flag.note}
        </p>
      )}
    </>
  );
}
