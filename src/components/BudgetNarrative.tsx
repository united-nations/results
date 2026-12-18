import { typography } from "@un-eosg/ui/typography";
import type { ReactNode } from "react";
import { BudgetTimeChart } from "@/components/BudgetTimeChart";
import { PanelReadMore } from "@/components/look/PanelKit";
import { measureTimeSeries } from "@/lib/budget-time-series";
import { formatBudgetHeading, formatBudgetText } from "@/lib/budget-text";
import type { BudgetResult } from "@/lib/programme-budget";
import { cn } from "@/lib/utils";

export function BudgetProse({
  paragraphs,
  headingLevel = 3,
  compact = false,
}: {
  paragraphs: string[];
  headingLevel?: 3 | 4 | 5;
  compact?: boolean;
}) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      className={`${compact ? typography.body : typography.prose} max-w-[72ch] space-y-4`}
    >
      {formatBudgetText(paragraphs).map((block, index) => {
        if (block.kind === "heading") {
          return (
            <Heading key={index} className={typography.subTitle}>
              {formatBudgetHeading(block.text)}
            </Heading>
          );
        }
        if (block.kind === "list") {
          return (
            <ul
              key={index}
              className="list-disc space-y-2 ps-5 marker:text-un-blue-text"
            >
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>
                  {item.text}
                  {item.children.length > 0 && (
                    <ul className="mt-2 list-[circle] space-y-2 ps-5">
                      {item.children.map((child, childIndex) => (
                        <li key={childIndex}>{child}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          );
        }
        return <p key={index}>{block.text}</p>;
      })}
    </div>
  );
}

type Measure = BudgetResult["measures"][number];

const isMissing = (value: string) => /^[–—-]$/.test(value);
const isNumeric = (value: string) =>
  /^[+-]?(?:\d+|\d{1,3}(?:[,\s]\d{3})+)(?:\.\d+)?\s*%?$/.test(value);

/** The values of one measure, year by year (r11): a list of year rows
 * in the panel rhythm, for statements and for numbers that are not
 * charted. Left the year (16/600) with "Actual" / "Planned" under it;
 * right the value or statement (16/1.5), numbers right-aligned. A
 * hairline between rows; no dots, no vertical line. The row of
 * `highlightYear` (2025, the latest reported year), when it is an
 * actual, is marked by weight, a dot and the area ink (`--area-ink`,
 * neutral data ink outside an area), and says "(latest reported year)"
 * to screen readers; the other rows are in 80% ink. A table for screen
 * readers (row header: year and status), styled as rows. A statement
 * over 400 characters uses the panel "Read more". */
function YearList({
  measures,
  label,
  numeric,
  highlightYear,
}: {
  measures: Measure[];
  label: string;
  numeric: boolean;
  highlightYear?: number;
}) {
  const stages = new Map<
    string,
    { year: number; type: string; values: string[] }
  >();
  for (const measure of measures) {
    const id = `${measure.year}-${measure.type}`;
    const stage = stages.get(id) ?? {
      year: measure.year,
      type: measure.type,
      values: [],
    };
    if (!stage.values.includes(measure.value)) stage.values.push(measure.value);
    stages.set(id, stage);
  }
  return (
    <table
      data-actual-only={measures.every((m) => m.type === "actual") || undefined}
      className="w-full max-w-[62ch] border-collapse text-[length:var(--panel-body)] leading-[var(--panel-body-leading)]"
    >
      <caption className="sr-only">{label}</caption>
      <thead className="sr-only">
        <tr>
          <th scope="col">Year</th>
          <th scope="col">{numeric ? "Value" : "Statement"}</th>
        </tr>
      </thead>
      <tbody>
        {[...stages.values()].map((stage) => {
          const latest =
            stage.year === highlightYear && stage.type === "actual";
          const values = stage.values.map((value) =>
            isMissing(value) ? "No value reported." : value,
          );
          const length = values.join(" ").length;
          return (
            <tr
              key={`${stage.year}-${stage.type}`}
              data-latest={latest || undefined}
              className={cn(
                "border-t border-border first:border-t-0",
                !latest &&
                  "text-[color-mix(in_oklab,var(--foreground)_80%,transparent)]",
              )}
            >
              <th
                scope="row"
                className="w-[4.5rem] py-3 pe-4 text-start align-top font-normal"
              >
                <span
                  className={cn(
                    "flex items-center gap-1.5 font-semibold tabular-nums",
                    latest
                      ? "text-[var(--area-ink,var(--data-ink))]"
                      : "text-foreground",
                  )}
                >
                  {latest && (
                    <span
                      aria-hidden
                      className="size-2 flex-none rounded-full bg-[var(--area,var(--data-ink))]"
                    />
                  )}
                  {stage.year}
                </span>
                <span
                  className={cn(
                    "block text-[length:var(--panel-meta)] leading-[var(--panel-meta-leading)]",
                    latest
                      ? "text-[var(--area-ink,var(--data-ink))]"
                      : "text-muted-foreground",
                  )}
                >
                  {stage.type === "actual" ? "Actual" : "Planned"}
                </span>
                {latest && (
                  <span className="sr-only">(latest reported year)</span>
                )}
              </th>
              <td
                className={cn(
                  "py-3 align-top",
                  numeric && "text-end tabular-nums",
                  latest && "text-foreground",
                )}
              >
                {numeric ? (
                  values.join("; ")
                ) : (
                  <PanelReadMore length={length}>
                    {values.map((value, index) => (
                      <p key={index} className={index ? "mt-2" : undefined}>
                        {value}
                      </p>
                    ))}
                  </PanelReadMore>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** The measures of one table row (or of a one-row table) as a chart, or
 * as a list of year rows (numbers or statements). `highlightYear`: the
 * latest reported year (2025), marked in the chart and the rows. */
function MeasureRow({
  entries,
  heading,
  highlightYear,
}: {
  entries: Measure[];
  heading: string;
  highlightYear?: number;
}) {
  const ordered = entries.toSorted(
    (a, b) => a.year - b.year || a.type.localeCompare(b.type),
  );
  const chart = measureTimeSeries(entries);
  const numeric = entries.every(
    ({ value }) => isNumeric(value) || isMissing(value),
  );
  return chart ? (
    <BudgetTimeChart
      label={heading || "Performance over time"}
      {...chart}
      highlightYear={highlightYear}
    />
  ) : (
    <YearList
      measures={ordered}
      label={heading || "Performance measure"}
      numeric={numeric}
      highlightYear={highlightYear}
    />
  );
}

/** The measure tables of a result. A table with several data rows shows
 * each row on its own ("Row 1 of 2"), so two cells of one year are never
 * merged or lost (B3). `source(table)`: the citation of a printed table
 * ("Table 17.4"), shown under it. `headingLevel`: of the measure
 * headings (4 inside a side-panel section, where a heading is a caption
 * at body size 16/500, not a second heading size). */
export function BudgetMeasures({
  measures,
  source,
  headingLevel = 3,
  highlightYear,
}: {
  measures: Measure[];
  source?: (table: string) => ReactNode;
  headingLevel?: 3 | 4;
  highlightYear?: number;
}) {
  const Heading = `h${headingLevel}` as const;
  const groups = new Map<string, Measure[]>();
  for (const measure of measures) {
    const group = groups.get(measure.label) ?? [];
    group.push(measure);
    groups.set(measure.label, group);
  }

  return (
    <div className={headingLevel === 4 ? "space-y-6" : "space-y-5"}>
      {[...groups].map(([label, entries]) => {
        const heading = formatBudgetHeading(label);
        const rows = [...Map.groupBy(entries, (entry) => entry.row ?? 0)];
        const tables = [...new Set(entries.map((entry) => entry.table))];
        return (
          <section
            key={label}
            className={
              headingLevel === 4 ? "space-y-3" : "space-y-3 border-t pt-4"
            }
          >
            {label && (groups.size > 1 || !/^Table\s/i.test(label)) && (
              <Heading
                className={
                  headingLevel === 4
                    ? "text-[length:var(--panel-body)] leading-[var(--panel-body-leading)] font-medium text-foreground"
                    : typography.subTitle
                }
              >
                {heading}
              </Heading>
            )}
            {rows.length > 1 ? (
              rows.map(([row, cells]) => (
                <div key={row} className="space-y-2">
                  <p className={`${typography.caption} font-medium`}>
                    Row {row} of {rows.length}
                  </p>
                  <MeasureRow
                    entries={cells}
                    heading={`${heading}, row ${row}`}
                    highlightYear={highlightYear}
                  />
                </div>
              ))
            ) : (
              <MeasureRow
                entries={entries}
                heading={heading}
                highlightYear={highlightYear}
              />
            )}
            {source &&
              tables.map((table) => <div key={table}>{source(table)}</div>)}
          </section>
        );
      })}
    </div>
  );
}
