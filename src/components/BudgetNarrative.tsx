import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@un-eosg/ui/components/data-table";
import { typography } from "@un-eosg/ui/typography";
import type { ReactNode } from "react";
import { BudgetTimeChart } from "@/components/BudgetTimeChart";
import { measureTimeSeries } from "@/lib/budget-time-series";
import { formatBudgetHeading, formatBudgetText } from "@/lib/budget-text";
import type { BudgetResult } from "@/lib/programme-budget";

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

/** Statements of one measure, year by year. Dots in the area ink
 * (`--area-ink`, neutral data ink outside an area), not UN blue: UN blue
 * is only for links (C2). Filled = actual, hollow = planned. */
function QualitativeTimeline({
  measures,
  headingLevel,
}: {
  measures: Measure[];
  headingLevel: 3 | 4 | 5;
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
    <ol className="max-w-[72ch]">
      {[...stages.values()].map((stage) => (
        <li
          key={`${stage.year}-${stage.type}`}
          className="relative ps-7 pb-5 before:absolute before:start-[5px] before:top-2 before:-bottom-2 before:w-px before:bg-border last:pb-0 last:before:hidden"
        >
          <span
            aria-hidden="true"
            className={`absolute start-0 top-1.5 z-10 size-3 rounded-full border-2 border-[var(--area-ink,var(--data-ink))] ${stage.type === "actual" ? "bg-[var(--area-ink,var(--data-ink))]" : "bg-background"}`}
          />
          <p className="mb-1 text-[length:var(--panel-body)] font-medium tabular-nums">
            {stage.year}
            <span className="ms-2 text-[length:var(--panel-meta)] font-normal text-muted-foreground">
              {stage.type === "actual" ? "Actual" : "Planned"}
            </span>
          </p>
          <BudgetProse
            paragraphs={stage.values.map((value) =>
              isMissing(value) ? "No value reported." : value,
            )}
            headingLevel={Math.min(headingLevel + 1, 5) as 4 | 5}
          />
        </li>
      ))}
    </ol>
  );
}

/** The measures of one table row (or of a one-row table) as a chart, a
 * table of numbers or a timeline of statements. */
function MeasureRow({
  entries,
  heading,
  headingLevel,
}: {
  entries: Measure[];
  heading: string;
  headingLevel: 3 | 4 | 5;
}) {
  const ordered = entries.toSorted(
    (a, b) => a.year - b.year || a.type.localeCompare(b.type),
  );
  const chart = measureTimeSeries(entries);
  const numeric = entries.every(
    ({ value }) => isNumeric(value) || isMissing(value),
  );
  return chart ? (
    <BudgetTimeChart label={heading || "Performance over time"} {...chart} />
  ) : numeric ? (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Year</TableHead>
          <TableHead>Status</TableHead>
          <TableHead numeric>Value</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ordered.map(({ year, type, value }, index) => (
          <TableRow key={index}>
            <TableCell>{year}</TableCell>
            <TableCell>{type === "actual" ? "Actual" : "Planned"}</TableCell>
            <TableCell numeric>{value}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ) : (
    <QualitativeTimeline measures={ordered} headingLevel={headingLevel} />
  );
}

/** The measure tables of a result. A table with several data rows shows
 * each row on its own ("Row 1 of 2"), so two cells of one year are never
 * merged or lost (B3). `source(table)`: the citation of a printed table
 * ("Table 17.4"), shown under it. `headingLevel`: of the measure
 * headings (4 inside a side-panel section). */
export function BudgetMeasures({
  measures,
  source,
  headingLevel = 3,
}: {
  measures: Measure[];
  source?: (table: string) => ReactNode;
  headingLevel?: 3 | 4;
}) {
  const Heading = `h${headingLevel}` as const;
  const groups = new Map<string, Measure[]>();
  for (const measure of measures) {
    const group = groups.get(measure.label) ?? [];
    group.push(measure);
    groups.set(measure.label, group);
  }

  return (
    <div className="space-y-5">
      {[...groups].map(([label, entries]) => {
        const heading = formatBudgetHeading(label);
        const rows = [...Map.groupBy(entries, (entry) => entry.row ?? 0)];
        const tables = [...new Set(entries.map((entry) => entry.table))];
        return (
          <section key={label} className="space-y-3 border-t pt-4">
            {label && (groups.size > 1 || !/^Table\s/i.test(label)) && (
              <Heading
                className={
                  headingLevel === 4
                    ? "text-[length:var(--panel-sub)] leading-[1.4] font-semibold"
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
                    headingLevel={headingLevel}
                  />
                </div>
              ))
            ) : (
              <MeasureRow
                entries={entries}
                heading={heading}
                headingLevel={headingLevel}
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
