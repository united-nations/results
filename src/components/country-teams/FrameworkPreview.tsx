"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { stripLevel } from "./data";
import {
  chartColumns,
  chartLayout,
  countPhrase,
  type PreviewOutcome,
  type PreviewPriority,
  type PreviewShape,
} from "./preview";
import styles from "./country-teams.module.css";

/* "The plan in short": a preview of a plan's results framework (strategic
 * priorities → outcomes → number of outputs) as a chart, names in boxes.
 * No money, no zoom, nothing to click: the plan itself is on UN INFO.
 * (The owner chose this chart over the "strip" version, 8 Dec 2026.)
 * `compact`: the same chart in a small size (text 12–13 px, less padding)
 * for the country side panel (owner, 10 Dec 2026). */

/** The width of an element, measured before paint. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

/** Codes are visual only (hidden from screen readers, which read the
 * names); a list without any code has no code column. */
const hasCodes = (priority: PreviewPriority) =>
  priority.outcomes.some((outcome) => outcome.code !== null);

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** Drop an aside between dashes ("– particularly all women and girls –"):
 * plans repeat it in every outcome (as on the Full detail cards). */
const shortName = (name: string) =>
  stripLevel(name).replace(/\s[–—]\s[^–—]+?\s[–—]\s/, " ");

/** One square per output, a count, or "No outputs" (hidden from screen
 * readers: the outcome item says the count in words). */
function Outputs({
  outcome,
  counts,
  short,
}: {
  outcome: PreviewOutcome;
  counts: boolean;
  short?: boolean;
}) {
  if (outcome.outputs === 0)
    return (
      <span aria-hidden="true" className="text-xs text-muted-foreground">
        No outputs
      </span>
    );
  if (counts)
    return (
      <span
        aria-hidden="true"
        className="text-sm font-semibold text-[var(--data-navy)] tabular-nums"
      >
        {short ? outcome.outputs : plural(outcome.outputs, "output", "outputs")}
      </span>
    );
  return (
    <span aria-hidden="true" className="flex flex-wrap gap-[3px]">
      {Array.from({ length: outcome.outputs }, (_, index) => (
        <span
          key={index}
          className="size-2 rounded-[2px] bg-[var(--data-navy-45)]"
        />
      ))}
    </span>
  );
}

function ChartLook({
  shape,
  label,
  width,
  compact,
}: {
  shape: PreviewShape;
  label: string;
  width: number;
  compact: boolean;
}) {
  const layout = chartLayout(shape, width, compact);
  const counts = layout.outputs === "counts";

  if (layout.mode === "stacked")
    return (
      <ol aria-label={label} className={compact ? "space-y-2" : "space-y-3"}>
        {shape.priorities.map((priority) => (
          <li
            key={priority.id}
            className={cn(
              "rounded-b-[var(--radius-card)] border-t-[3px] border-[var(--data-navy)] bg-white shadow-[var(--shadow-card)]",
              compact ? "p-3" : "p-4",
            )}
          >
            <p className="flex items-baseline gap-3">
              {priority.code && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "leading-none font-light break-all text-[var(--data-navy)] tabular-nums",
                    compact ? "text-lg" : "text-xl",
                  )}
                >
                  {priority.code}
                </span>
              )}
              <span
                className={cn(
                  "leading-snug font-semibold",
                  compact ? "text-[length:var(--panel-micro)]" : "text-sm",
                )}
              >
                {stripLevel(priority.name)}
              </span>
            </p>
            {priority.outcomes.length === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">No outcomes</p>
            ) : (
              <ol
                className={cn(
                  "divide-y divide-[var(--panel-rule)] border-t border-[var(--panel-rule)]",
                  compact ? "mt-2" : "mt-3",
                )}
              >
                {priority.outcomes.map((outcome) => (
                  <li
                    key={outcome.id}
                    className={cn(
                      "grid items-start gap-x-2",
                      compact ? "py-1.5" : "py-2",
                      hasCodes(priority)
                        ? "grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,4.5rem)]"
                        : "grid-cols-[minmax(0,1fr)_minmax(0,4.5rem)]",
                    )}
                  >
                    {hasCodes(priority) && (
                      <span
                        aria-hidden="true"
                        className="min-w-0 text-xs font-semibold break-words text-[var(--data-navy)] tabular-nums"
                      >
                        {outcome.code}
                      </span>
                    )}
                    <span className={cn(styles.clamp2, "text-xs leading-snug")}>
                      {shortName(outcome.name)}
                    </span>
                    <span className="flex justify-end pt-0.5">
                      <Outputs outcome={outcome} counts={counts} />
                    </span>
                    <span className="sr-only">
                      , {plural(outcome.outputs, "output", "outputs")}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </li>
        ))}
      </ol>
    );

  const dense = layout.mode === "dense";
  const columns = shape.priorities.reduce(
    (sum, priority) => sum + chartColumns(priority),
    0,
  );
  return (
    <div
      className={styles.fwChart}
      style={{
        gridTemplateColumns: `${layout.labels ? "7.5rem " : ""}repeat(${columns}, minmax(0, 1fr))`,
        rowGap: compact ? "0.5rem" : undefined,
      }}
    >
      {layout.labels &&
        ["Strategic priorities", "Outcomes", "Outputs"].map((name, row) => (
          <div
            key={name}
            aria-hidden="true"
            className="pt-3 text-xs font-semibold text-muted-foreground"
            style={{ gridColumn: 1, gridRow: row + 1 }}
          >
            {name}
          </div>
        ))}
      <ol
        aria-label={label}
        className={styles.fwList}
        style={{ gridColumn: layout.labels ? "2 / -1" : "1 / -1" }}
      >
        {shape.priorities.map((priority) => (
          <li
            key={priority.id}
            className={styles.fwPriority}
            style={{ gridColumn: `span ${chartColumns(priority)}` }}
          >
            <div className={styles.fwPriorityHead}>
              <p
                className={cn(
                  "flex-1 rounded-b-[var(--radius-card)] border-t-[3px] border-[var(--data-navy)] bg-white shadow-[var(--shadow-card)]",
                  compact ? "p-2.5" : "p-4",
                )}
              >
                {priority.code && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "block leading-none font-light break-all text-[var(--data-navy)] tabular-nums",
                      compact ? "mb-1.5 text-lg" : "mb-2 text-2xl",
                    )}
                  >
                    {priority.code}
                  </span>
                )}
                <span
                  className={cn(
                    dense ? styles.clamp4 : styles.clamp3,
                    "leading-snug font-semibold",
                    compact ? "text-[length:var(--panel-micro)]" : "text-sm",
                    !dense && !compact && "sm:text-base",
                  )}
                >
                  {stripLevel(priority.name)}
                </span>
              </p>
              {/* The bracket: these outcomes belong to this priority. */}
              <span
                aria-hidden="true"
                className={cn(
                  "block h-1.5 border-x-2 border-b-2 border-[var(--data-navy-25)]",
                  compact ? "mx-2 mt-1.5" : "mx-3 mt-2",
                )}
              />
            </div>
            <ol className={styles.fwOutcomes}>
              {priority.outcomes.length === 0 && (
                <li className={styles.fwOutcome}>
                  <span
                    className={cn(
                      "rounded-[var(--radius-tile)] border border-dashed border-[var(--panel-rule)] text-xs text-muted-foreground",
                      compact ? "p-2" : "p-3",
                    )}
                  >
                    No outcomes
                  </span>
                </li>
              )}
              {priority.outcomes.map((outcome) => {
                const name = shortName(outcome.name);
                return (
                  <li key={outcome.id} className={styles.fwOutcome}>
                    <span
                      className={cn(
                        "min-w-0 rounded-[var(--radius-tile)] border border-[var(--panel-rule)] bg-white/70",
                        compact ? "p-2" : "p-3",
                      )}
                      title={dense ? name : undefined}
                    >
                      {outcome.code && (
                        <span
                          aria-hidden="true"
                          className="block text-xs font-semibold break-words text-[var(--data-navy)] tabular-nums"
                        >
                          {outcome.code}
                        </span>
                      )}
                      <span
                        className={
                          dense
                            ? "sr-only"
                            : cn(
                                styles.clamp3,
                                "mt-1 text-xs leading-snug text-foreground/85",
                              )
                        }
                      >
                        {dense && " "}
                        {name}
                      </span>
                    </span>
                    <span className="px-1">
                      <Outputs
                        outcome={outcome}
                        counts={counts}
                        short={dense && layout.labels}
                      />
                      <span className="sr-only">
                        , {plural(outcome.outputs, "output", "outputs")}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The graphic for one plan. `name` names the plan for screen readers
 * ("Kenya 2022–2027"). `compact`: the small chart of the side panel. */
export function FrameworkPreview({
  shape,
  name,
  compact = false,
}: {
  shape: PreviewShape;
  name: string;
  compact?: boolean;
}) {
  const { ref, width } = useWidth();
  const label = `Results framework of the ${name} plan: ${countPhrase(shape, ", ")}`;
  return (
    <div ref={ref} className={compact ? undefined : "mt-6"}>
      {width !== undefined && (
        <ChartLook
          shape={shape}
          label={label}
          width={width}
          compact={compact}
        />
      )}
    </div>
  );
}
