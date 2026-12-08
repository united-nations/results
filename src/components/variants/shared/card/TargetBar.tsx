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

/** The accessible name of a verdict: the label and the printed figures
 * with their year; nothing derived from the pair. */
export function targetBarText(progress: TargetProgress) {
  return [
    `${progress.label} (the budget's verdict)`,
    progress.planned && `planned for ${progress.year}: ${progress.planned}`,
    progress.actual && `actual ${progress.year}: ${progress.actual}`,
  ]
    .filter(Boolean)
    .join("; ");
}

/** The target bar (r10; guards in src/lib/target-progress.ts): the
 * verdict line, then one bar from zero: the fill is the 2025 actual, the
 * tick the 2025 planned target (exceeded: the fill passes the tick; not
 * met: it stops before it). Percentages draw on 0–100. No ratio or gap is
 * printed or read out (D4). `labelled` (panel): one image with the label
 * and both values in its name; on a card (a button) the visible text
 * describes it. Without a bar: the verdict line only. */
export function TargetBar({
  progress,
  labelled = false,
  valueShown = false,
  shownYear,
  className,
}: {
  progress: TargetProgress;
  labelled?: boolean;
  valueShown?: boolean;
  shownYear?: number;
  className?: string;
}) {
  const { bar } = progress;
  if (!bar)
    return (
      <VerdictLine
        progress={progress}
        valueShown={valueShown}
        shownYear={shownYear}
        className={className}
      />
    );
  const max =
    bar.percent && bar.actual <= 100 && bar.plan <= 100
      ? 100
      : Math.max(bar.actual, bar.plan) * 1.05 || 1;
  const fill = (bar.actual / max) * 100;
  const tick = (bar.plan / max) * 100;
  return (
    <span
      className={cn(styles.targetBar, className)}
      data-verdict={progress.verdict}
      {...(labelled
        ? { role: "img", "aria-label": targetBarText(progress) }
        : {})}
    >
      <VerdictLine
        progress={progress}
        valueShown={valueShown}
        shownYear={shownYear}
      />
      <span aria-hidden className={styles.barTrack}>
        <span className={styles.barFill} style={{ width: `${fill}%` }} />
        <span className={styles.barTick} style={{ left: `${tick}%` }} />
      </span>
    </span>
  );
}
