import { ArrowUp, Check, CheckCheck, Minus } from "lucide-react";
import type { TargetProgress, TargetVerdictKind } from "@/lib/target-progress";
import { cn } from "@/lib/utils";
import styles from "./card.module.css";

/** The mark of a verdict: the icon carries the meaning, not the colour
 * (check = met, arrow up = exceeded, dash = did not meet). For a
 * lower-is-better measure "exceeded" gets a double check: no arrow up
 * next to a value that went down (V8 C3). */
function VerdictMark({
  verdict,
  lowerIsBetter,
}: {
  verdict: TargetVerdictKind;
  lowerIsBetter?: boolean;
}) {
  const Icon =
    verdict === "met"
      ? Check
      : verdict === "exceeded"
        ? lowerIsBetter
          ? CheckCheck
          : ArrowUp
        : Minus;
  return (
    <span aria-hidden className={styles.verdictMark} data-verdict={verdict}>
      <Icon />
    </span>
  );
}

/** The printed figures of a verdict as plain labelled values: "Planned
 * 90% · Actual 91%". `valueShown`: the big number above already names the
 * actual, so it is not printed twice (V1 #8). `shownYear`: the year of the
 * big number or statement above; when it is not the verdict's year, the
 * plan names its year ("Planned for 2025"; V8 S4). */
function VerdictFigures({
  progress,
  valueShown,
  shownYear,
}: {
  progress: TargetProgress;
  valueShown: boolean;
  shownYear?: number;
}) {
  const actual = valueShown ? undefined : progress.actual;
  if (!progress.planned && !actual) return null;
  return (
    <span className={styles.verdictFigures}>
      {progress.planned && (
        <span>
          {shownYear !== undefined && shownYear !== progress.year
            ? `Planned for ${progress.year}:`
            : "Planned"}{" "}
          <strong>{progress.planned}</strong>
        </span>
      )}
      {actual && (
        <span>
          Actual <strong>{actual}</strong>
        </span>
      )}
    </span>
  );
}

/** The budget's own verdict on the planned target (D4) as structured
 * text: the mark, a short label ("Target exceeded") and the figures the
 * budget prints ("Planned 90% · Actual 91%"); the label alone where no
 * figure can be read safely (src/lib/target-progress.ts). No quote. */
export function VerdictLine({
  progress,
  valueShown = false,
  shownYear,
  className,
}: {
  progress: TargetProgress;
  valueShown?: boolean;
  shownYear?: number;
  className?: string;
}) {
  return (
    <span className={cn(styles.verdictLine, className)}>
      <VerdictMark
        verdict={progress.verdict}
        lowerIsBetter={progress.lowerIsBetter}
      />
      <span className={styles.verdictText}>
        <span className={styles.verdictLabel}>
          <span className="sr-only">The budget reports: </span>
          {progress.label}
        </span>
        <VerdictFigures
          progress={progress}
          valueShown={valueShown}
          shownYear={shownYear}
        />
      </span>
    </span>
  );
}
