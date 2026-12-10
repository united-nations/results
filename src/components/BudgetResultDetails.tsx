import { typography } from "@un-eosg/ui/typography";
import { BudgetMeasures, BudgetProse } from "@/components/BudgetNarrative";
import { BudgetFigureTable } from "@/components/BudgetFigureTable";
import { BudgetTimeChart } from "@/components/BudgetTimeChart";
import { SourceCitation } from "@/components/variants/shared/card/SourceCitation";
import { instrumentSource, printedNumberText } from "@/lib/budget-citation";
import { formatBudgetHeading } from "@/lib/budget-text";
import { figureTimeSeries, twoAxes } from "@/lib/budget-time-series";
import type { BudgetResult } from "@/lib/programme-budget";

type Figure = BudgetResult["figures"][number];

/** The values of a figure as the budget prints them (R7): only labels
 * that the chart holds as printed text ("2 963", "–"). A label that is a
 * field of the chart prints a value the chart computes; the export does
 * not give that text, so such points are left out, never filled with the
 * chart data (12.867728 is not what the page prints). */
export function PrintedValues({ figure }: { figure: Figure }) {
  const rows = figure.series.flatMap((entry, index) =>
    entry.points.flatMap((point, at) =>
      point.printed === undefined
        ? []
        : [{ key: `${index}-${at}`, entry, point, printed: point.printed }],
    ),
  );
  if (!rows.length) return null;
  return (
    <table
      className="mt-1 text-xs tabular-nums"
      aria-label={`${figure.label}: values as printed`}
    >
      <caption className="text-start font-semibold">Values as printed</caption>
      <tbody>
        {rows.map(({ key, entry, point, printed }) => (
          <tr key={key}>
            <th scope="row" className="pe-3 text-start font-normal">
              {[entry.name, point.category.replace(/\s+/g, " ").trim()]
                .filter(Boolean)
                .join(" · ")}
            </th>
            <td className="pe-3">{printedNumberText(printed)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A figure's caption as printed ("Figure 9.I – Performance measure: …")
 * with its unit line ("(Millions)"). */
function figureCaption(figure: Figure) {
  // Some captions already hold their unit line ("… – (Hectares)", Fig.
  // 14.VII): not twice.
  if (figure.unit && figure.caption.includes(figure.unit))
    return figure.caption;
  return [figure.caption, figure.unit].filter(Boolean).join(" ");
}

/** The measures and figures of a result. `citations`: each table and
 * figure carries its printed caption, a citation with its page ("A/81/6
 * (Sect. 15), Figure 15.IV, p. 15") and "Show original" (the printed
 * caption, heading, unit line, notes and, for a figure, the values as
 * printed); the printed notes show under the figure. `skipFigures`,
 * `skipTables`: labels of figures and tables shown elsewhere (the result
 * panel's key figure or statement). `panel` (inside a side-panel
 * section, r10 kit): h4 captions at body size 16/500 (r11: no second
 * heading size), and each citation is the `i` mark beside the caption or
 * table name ("Source of Table 9.4"), not a lone icon under it. Charts
 * and year rows mark `edition - 2` (2025), the latest reported year. */
export function BudgetResultDetails({
  result,
  edition,
  citations = false,
  skipFigures,
  skipTables,
  panel = false,
}: {
  result: BudgetResult;
  edition: number;
  citations?: boolean;
  skipFigures?: ReadonlySet<string>;
  skipTables?: ReadonlySet<string>;
  panel?: boolean;
}) {
  const tables = new Map(result.tables.map((table) => [table.label, table]));
  const Heading = panel ? "h4" : "h3";
  const measures = skipTables
    ? result.measures.filter((measure) => !skipTables.has(measure.table))
    : result.measures;
  const notesClass = panel
    ? "space-y-1 text-[length:var(--panel-meta)] leading-[var(--panel-meta-leading)] text-muted-foreground"
    : `${typography.caption} space-y-1`;
  return (
    <>
      {result.narrative && <BudgetProse paragraphs={[result.narrative]} />}
      {measures.length > 0 && (
        <BudgetMeasures
          measures={measures}
          headingLevel={panel ? 4 : 3}
          highlightYear={edition - 2}
          source={
            citations
              ? (label) => {
                  const table = tables.get(label);
                  if (!table)
                    throw new Error(
                      `No table ${label} in ${result.symbol}: ${result.title}`,
                    );
                  return (
                    <div className="space-y-2">
                      {table.notes && (
                        <div className={notesClass}>
                          {table.notes.split(" | ").map((note) => (
                            <p key={note}>{note}</p>
                          ))}
                        </div>
                      )}
                      {panel ? (
                        <p className="flex flex-wrap items-center gap-x-1.5 text-[length:var(--panel-meta)] text-muted-foreground">
                          {label}
                          <SourceCitation
                            {...instrumentSource(result, table)}
                            variant="mark"
                            label={`Source of ${label}`}
                          />
                        </p>
                      ) : (
                        <SourceCitation {...instrumentSource(result, table)} />
                      )}
                    </div>
                  );
                }
              : undefined
          }
        />
      )}
      {result.figures.map((figure, figureIndex) => {
        if (skipFigures?.has(figure.label)) return null;
        const series = figureTimeSeries(figure, edition - 2);
        // A figure with two printed value axes is one chart with one scale
        // per side; on one axis, percentages and counts get a chart each
        // (never one shared scale for two units).
        const byUnit =
          series && twoAxes(series)
            ? new Map([[false, series]])
            : Map.groupBy(series ?? [], (item) => !!item.percent);
        // A subtitle the title already says ("… (cumulative)" ·
        // "cumulative") is not repeated.
        const subtitle =
          figure.subtitle &&
          !figure.title
            .toLowerCase()
            .includes(figure.subtitle.trim().toLowerCase())
            ? figure.subtitle
            : "";
        const title = formatBudgetHeading(
          [figure.title, subtitle].filter(Boolean).join(" · "),
        );
        return (
          <section
            key={figureIndex}
            className={panel ? "space-y-3" : "space-y-2 border-t pt-4"}
          >
            {panel ? (
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <Heading className="text-[length:var(--panel-body)] leading-[var(--panel-body-leading)] font-medium text-foreground">
                  {figureCaption(figure)}
                </Heading>
                <SourceCitation
                  {...instrumentSource(result, figure)}
                  extra={<PrintedValues figure={figure} />}
                  variant="mark"
                  label={`Source of ${figure.label}`}
                />
              </div>
            ) : (
              <Heading className={typography.subTitle}>
                {citations
                  ? figureCaption(figure)
                  : title || "Performance measure"}
              </Heading>
            )}
            {series ? (
              [...byUnit].map(([percent, items]) => (
                <BudgetTimeChart
                  key={String(percent)}
                  label={title || "Performance over time"}
                  series={items}
                  percent={percent}
                  highlightYear={edition - 2}
                />
              ))
            ) : (
              <BudgetFigureTable
                figure={figure}
                reportedThrough={edition - 2}
                label={title || "Performance measure"}
              />
            )}
            {citations && figure.notes && (
              <div className={notesClass}>
                {figure.notes.split(" | ").map((note) => (
                  <p key={note}>{note}</p>
                ))}
              </div>
            )}
            {citations && !panel && (
              <SourceCitation
                {...instrumentSource(result, figure)}
                extra={<PrintedValues figure={figure} />}
              />
            )}
          </section>
        );
      })}
    </>
  );
}
