import { figureDisplayRows } from "@/lib/budget-time-series";
import type { BudgetResult } from "@/lib/programme-budget";
import styles from "./card.module.css";

type Figure = BudgetResult["figures"][number];
type Measure = BudgetResult["measures"][number];

const number = new Intl.NumberFormat("en", { maximumSignificantDigits: 21 });
const missing = /^[\s–—-]*$/;

/** The values of a printed figure that the panel cannot draw as charts
 * (categories that are not years, a unit line of unclear axis; see
 * figureSeriesHighlights): every printed point as a row, in the plain
 * table style of the result panel. A point without a value shows what
 * the budget prints ("–"). The series column shows only for a figure
 * with several named series. */
export function FigureTable({
  figure,
  reportedThrough,
  label,
}: {
  figure: Figure;
  reportedThrough: number;
  label: string;
}) {
  const rows = figureDisplayRows(figure, reportedThrough);
  const named = new Set(rows.map((row) => row.series)).size > 1;
  return (
    <table className={styles.seriesTable}>
      <caption className="sr-only">{label}</caption>
      <thead>
        <tr>
          {named && <th scope="col">Series</th>}
          <th scope="col">Category</th>
          <th scope="col" data-numeric>
            Value
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            {named && <td>{row.series || "No name in the budget"}</td>}
            <th scope="row">
              {row.category.replace(/\s+/g, " ").trim() || "No category"}
            </th>
            <td data-numeric>
              {row.value === null ? (
                <span title="No value in the budget">{row.printed ?? "–"}</span>
              ) : (
                <>
                  {number.format(row.value)}
                  {row.percent ? "%" : ""}
                </>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function typeLabel(cell: Measure) {
  if (cell.type === "actual") return "Actual";
  if (cell.type === "planned") return "Planned";
  throw new Error(`${cell.table}: a ${cell.year} cell of type ${cell.type}`);
}

/** The cells of a printed measures table ("Table 17.4") that the key
 * statement above does not show, year by year: the year with "Actual" or
 * "Planned", then the value or statement as printed (a dash: "No value
 * reported."). A table with several data rows gets one table per row
 * ("Row 1 of 2"), so two cells of one year are never merged (B3). The
 * row of `highlightYear` (2025), when an actual, is marked. */
export function MeasureTable({
  measures,
  label,
  highlightYear,
}: {
  measures: readonly Measure[];
  label: string;
  highlightYear: number;
}) {
  const rows = [...Map.groupBy(measures, (measure) => measure.row ?? 0)];
  const total = new Set(measures.map((measure) => measure.row ?? 0)).size;
  return (
    <>
      {rows.map(([row, cells]) => {
        const name = total > 1 ? `Row ${row} of ${total}` : null;
        return (
          <div key={row} className={styles.seriesTableGroup}>
            {name && <p className={styles.seriesName}>{name}</p>}
            <table className={styles.seriesTable} data-years>
              <caption className="sr-only">
                {name ? `${label}, ${name.toLowerCase()}` : label}
              </caption>
              <thead className="sr-only">
                <tr>
                  <th scope="col">Year</th>
                  <th scope="col">Value</th>
                </tr>
              </thead>
              <tbody>
                {cells
                  .toSorted(
                    (a, b) => a.year - b.year || a.type.localeCompare(b.type),
                  )
                  .map((cell, index) => (
                    <tr
                      key={index}
                      data-latest={
                        (cell.year === highlightYear &&
                          cell.type === "actual") ||
                        undefined
                      }
                    >
                      <th scope="row">
                        <span>{cell.year}</span>
                        <span className={styles.seriesType}>
                          {typeLabel(cell)}
                        </span>
                      </th>
                      <td>
                        {missing.test(cell.value)
                          ? "No value reported."
                          : cell.value
                              .split("\n")
                              .map((line, at) => <p key={at}>{line}</p>)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </>
  );
}
