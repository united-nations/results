"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { stripLevel } from "./data";
import {
  outputsMode,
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
 * (The owner chose this chart over the "strip" version, 8 Dec 2026.) */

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
}: {
  shape: PreviewShape;
  label: string;
  width: number;
}) {
  const layout = chartLayout(shape, width);
  const counts = layout.outputs === "counts";

  if (layout.mode === "stacked")
    return (
      <ol aria-label={label} className="space-y-3">
        {shape.priorities.map((priority) => (
          <li
            key={priority.id}
            className="rounded-b-[var(--radius-card)] border-t-[3px] border-[var(--data-navy)] bg-white p-4 shadow-[var(--shadow-card)]"
          >
            <p className="flex items-baseline gap-3">
              {priority.code && (
                <span
                  aria-hidden="true"
                  className="text-xl leading-none font-light break-all text-[var(--data-navy)] tabular-nums"
                >
                  {priority.code}
                </span>
              )}
              <span className="text-sm leading-snug font-semibold">
                {stripLevel(priority.name)}
              </span>
            </p>
            {priority.outcomes.length === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">No outcomes</p>
            ) : (
              <ol className="mt-3 divide-y divide-[var(--panel-rule)] border-t border-[var(--panel-rule)]">
                {priority.outcomes.map((outcome) => (
                  <li
                    key={outcome.id}
                    className={cn(
                      "grid items-start gap-x-2 py-2",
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
              <p className="flex-1 rounded-b-[var(--radius-card)] border-t-[3px] border-[var(--data-navy)] bg-white p-4 shadow-[var(--shadow-card)]">
                {priority.code && (
                  <span
                    aria-hidden="true"
                    className="mb-2 block text-2xl leading-none font-light break-all text-[var(--data-navy)] tabular-nums"
                  >
                    {priority.code}
                  </span>
                )}
                <span
                  className={cn(
                    dense ? styles.clamp4 : styles.clamp3,
                    "text-sm leading-snug font-semibold",
                    !dense && "sm:text-base",
                  )}
                >
                  {stripLevel(priority.name)}
                </span>
              </p>
              {/* The bracket: these outcomes belong to this priority. */}
              <span
                aria-hidden="true"
                className="mx-3 mt-2 block h-1.5 border-x-2 border-b-2 border-[var(--data-navy-25)]"
              />
            </div>
            <ol className={styles.fwOutcomes}>
              {priority.outcomes.length === 0 && (
                <li className={styles.fwOutcome}>
                  <span className="rounded-[var(--radius-tile)] border border-dashed border-[var(--panel-rule)] p-3 text-xs text-muted-foreground">
                    No outcomes
                  </span>
                </li>
              )}
              {priority.outcomes.map((outcome) => {
                const name = shortName(outcome.name);
                return (
                  <li key={outcome.id} className={styles.fwOutcome}>
                    <span
                      className="min-w-0 rounded-[var(--radius-tile)] border border-[var(--panel-rule)] bg-white/70 p-3"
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

/** The plan for a narrow column (the country side panel): one row per
 * priority, its outcomes listed under it, each with its outputs (squares
 * or a count). Panel type scale: priority 16/600, outcomes 14. */
export function FrameworkOutline({
  shape,
  name,
}: {
  shape: PreviewShape;
  /** Names the plan for screen readers ("Kenya 2022–2027"). */
  name: string;
}) {
  const counts = outputsMode(shape) === "counts";
  return (
    <ol
      aria-label={`Results framework of the ${name} plan: ${countPhrase(shape, ", ")}`}
      className="space-y-6"
    >
      {shape.priorities.map((priority) => (
        <li key={priority.id}>
          <p className="flex items-baseline gap-3 text-[length:var(--panel-sub)] leading-[var(--panel-sub-leading)] font-semibold">
            {priority.code && (
              <span
                aria-hidden="true"
                className="shrink-0 font-light break-all text-[var(--data-navy)] tabular-nums"
              >
                {priority.code}
              </span>
            )}
            <span>{stripLevel(priority.name)}</span>
          </p>
          {priority.outcomes.length === 0 ? (
            <p className="mt-2 text-[length:var(--panel-meta)] text-muted-foreground">
              No outcomes
            </p>
          ) : (
            <ol className="mt-2 divide-y divide-[var(--panel-rule)] border-y border-[var(--panel-rule)]">
              {priority.outcomes.map((outcome) => (
                <li
                  key={outcome.id}
                  className={cn(
                    "grid items-start gap-x-3 py-2.5 text-[length:var(--panel-meta)] leading-[var(--panel-meta-leading)]",
                    hasCodes(priority)
                      ? "grid-cols-[3rem_minmax(0,1fr)_minmax(0,5.5rem)]"
                      : "grid-cols-[minmax(0,1fr)_minmax(0,5.5rem)]",
                  )}
                >
                  {hasCodes(priority) && (
                    <span
                      aria-hidden="true"
                      className="min-w-0 font-semibold break-words text-[var(--data-navy)] tabular-nums"
                    >
                      {outcome.code}
                    </span>
                  )}
                  <span className={cn(styles.clamp3, "text-foreground/85")}>
                    {shortName(outcome.name)}
                  </span>
                  <span className="flex justify-end pt-1">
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
}

/** The graphic for one plan. `name` names the plan for screen readers
 * ("Kenya 2022–2027"). */
export function FrameworkPreview({
  shape,
  name,
}: {
  shape: PreviewShape;
  name: string;
}) {
  const { ref, width } = useWidth();
  const label = `Results framework of the ${name} plan: ${countPhrase(shape, ", ")}`;
  return (
    <div ref={ref} className="mt-6">
      {width !== undefined && (
        <ChartLook shape={shape} label={label} width={width} />
      )}
    </div>
  );
}
