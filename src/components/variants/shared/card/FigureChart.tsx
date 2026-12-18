"use client";

import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  figureDisplayNumber,
  figureValueText,
  shownValue,
  targetBelowValue,
  type HighlightPoint,
  type ResultHighlight,
} from "@/lib/result-highlight";
import { BigNumber } from "@/components/look/primitives";
import { Highlight } from "./Highlight";
import styles from "./card.module.css";

type Figure = Extract<ResultHighlight, { kind: "figure" }>;

/** How a figure is drawn:
 * - "progress": an actual value and a higher target → the chart of actual
 *   and planned values (panel; card version "chart"). The site sets no
 *   value against the 2027 target and prints no ratio (D4). The budget's
 *   own verdict on the 2025 target is a line of words (VerdictLine in
 *   TargetBar.tsx), no bar;
 * - "neutral": an actual value and a target at or below it (lower may be
 *   better, or the basis changed) → both values in words, no graphic;
 * - "trend": two or more actual values that really change → line;
 * - "value": a single value, flat values, or targets only → words only. */
export type FigureMode = "progress" | "neutral" | "trend" | "value";

function isFlat(values: number[]) {
  const max = Math.max(...values.map(Math.abs));
  return max === 0 || (Math.max(...values) - Math.min(...values)) / max < 0.05;
}

/** True when the actual and planned values differ enough to draw a line. */
export function figureHasShape(figure: Figure) {
  return !isFlat([...figure.actual, ...figure.planned].map((p) => p.value));
}

export function figureMode(figure: Figure): FigureMode {
  const latest = figure.actual.at(-1);
  const { target } = figure;
  if (latest && target)
    return !figure.lowerIsBetter &&
      shownValue(figure, target) > shownValue(figure, latest)
      ? "progress"
      : "neutral";
  if (
    figure.actual.length >= 2 &&
    !isFlat(figure.actual.map((point) => point.value))
  )
    return "trend";
  return "value";
}

/** One line of plain words that carries the numbers, year first (D3):
 * "2025: 54 · target 2027: 60", "2023: 128 → 2025: 98",
 * "Target 2027: 60". Lower-is-better targets say "or fewer"/"or lower".
 * A target below the 2025 value where higher is better (F3): the card
 * (default) shows only "2025: 1,438"; `detail` (panel) shows both and a
 * note that states only the numbers (A10: the site cannot know whether
 * the budget explains the change). */
export function FigureCaption({
  figure,
  detail = false,
}: {
  figure: Figure;
  detail?: boolean;
}) {
  const { actual, planned, target, percent } = figure;
  const latest = actual.at(-1);
  const first = actual[0];
  const shown = [latest, target, first, ...planned].filter(
    (point): point is HighlightPoint => !!point,
  );
  const compact = shown.some((point) => Math.abs(point.value) >= 1_000_000);
  const text = (point: HighlightPoint) =>
    figureValueText(figure, point.value, compact);
  const orLess = figure.lowerIsBetter
    ? percent
      ? " or lower"
      : " or fewer"
    : "";
  if (latest && target && targetBelowValue(figure)) {
    if (!detail)
      return (
        <span className={styles.caption}>
          <span>
            {latest.period}: <strong>{text(latest)}</strong>
          </span>
        </span>
      );
    return (
      <span className={styles.caption}>
        <span>
          {latest.period}: <strong>{text(latest)}</strong> · target{" "}
          {target.period}: <strong>{text(target)}</strong>
        </span>
        <span className={styles.captionNote}>
          The {target.period} target is lower than the {latest.period} value.
        </span>
      </span>
    );
  }
  if (latest && target)
    // No site-made ratio to the target (D4): the 2027 target is not the
    // target of the 2025 value. The budget's own verdict shows with the
    // card (ExplorerResult `progress`, src/lib/target-progress.ts).
    return (
      <span className={styles.caption}>
        <span>
          {latest.period}: <strong>{text(latest)}</strong> · target{" "}
          {target.period}: <strong>{text(target)}</strong>
          {orLess}
        </span>
      </span>
    );
  if (latest)
    return (
      <span className={styles.caption}>
        <span>
          {first !== latest && (
            <>
              {first.period}: {text(first)} →{" "}
            </>
          )}
          {latest.period}: <strong>{text(latest)}</strong>
        </span>
      </span>
    );
  return (
    <span className={styles.caption}>
      <span>
        {planned.length > 1 && (
          <>
            Planned {planned[0].period}: {text(planned[0])} ·{" "}
          </>
        )}
        {target && (
          <>
            {planned.length > 1 ? "target" : "Target"} {target.period}:{" "}
            <strong>{text(target)}</strong>
            {orLess}
          </>
        )}
      </span>
    </span>
  );
}

/** Small line chart of a result figure: actual values as a filled line,
 * planned values as hollow dots, the final target as a larger ring. The x
 * axis spans only the years with data; the y axis starts at zero so heights
 * compare honestly. Set `planned` to false to draw actual values only.
 *
 * The axis labels name year and value at the first and the last point
 * (flush with the text edges of the card) and at the report year when it
 * falls between. The plot is cut into one column per year: the pointer
 * anywhere in a column shows a tooltip in the chart with the values of
 * that year, a guide line and a larger dot (no list of values under the
 * chart). The tooltip stays inside the plot (aligned to its start or end
 * near the edges, and as wide as the plot at most, wrapping between
 * values). With `interactive` (panel) the chart is one keyboard stop (role
 * "img"; its accessible name lists every value, for screen readers; a
 * description names the arrow keys): on focus the tooltip shows the
 * latest value, and Left/Right, Home/End move it from year to year. A tap
 * (touch has no hover) shows the year tapped; a tap elsewhere hides it.
 * Without `interactive` the chart is
 * hidden from assistive technology; `figureChartText` gives the same
 * words for an sr-only text.
 *
 * `valuesAbove` (panel, design review 17 Dec 2026): a lower plot; the
 * value of each labelled year sits above its dot, the axis under the plot
 * names the years only.
 *
 * `domain`: the top of the value scale when several charts share one
 * scale (the series of one printed figure in the result panel); the
 * chart's own highest value when that is higher. */
export function FigureChart({
  figure,
  edition,
  size = "md",
  planned: showPlanned = true,
  interactive = false,
  valuesAbove = false,
  domain,
}: {
  figure: Figure;
  edition: number;
  size?: "md" | "lg";
  planned?: boolean;
  interactive?: boolean;
  valuesAbove?: boolean;
  domain?: number;
}) {
  // The year column the keyboard or a tap points at (null: none).
  const [active, setActive] = useState<number | null>(null);
  const hintId = useId();
  const root = useRef<HTMLSpanElement>(null);
  // A tap or click outside the chart hides its tooltip (a touch screen
  // does not always move focus away).
  useEffect(() => {
    if (active === null) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setActive(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [active]);
  const { actual } = figure;
  const planned = showPlanned ? figure.planned : [];
  const labels = chartLabels(figure, edition, showPlanned);
  if (!labels) return null;
  const { start, end } = labels;
  const all = [...actual, ...planned];
  const max = Math.max(...all.map((point) => point.value), domain ?? 0, 0) || 1;
  // Dots stay inside the plot; the end labels sit flush with its edges.
  const x = (year: number) => 2 + ((year - start) / (end - start)) * 96;
  const y = (value: number) => 92 - (value / max) * 80;
  const line = actual.map((point) => `${x(point.year)},${y(point.value)}`);
  const points = chartPoints(figure, showPlanned);
  const text = points.map((point) => point.text).join("; ");
  const columns = chartColumns(points, x);
  const latestColumn = Math.max(
    columns.findIndex((column) => column.points.some((point) => point.latest)),
    0,
  );
  const onKeyDown = (event: KeyboardEvent) => {
    const last = columns.length - 1;
    const from = active ?? latestColumn;
    const next =
      event.key === "ArrowLeft"
        ? Math.max(from - 1, 0)
        : event.key === "ArrowRight"
          ? Math.min(from + 1, last)
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    setActive(next);
  };
  return (
    <span
      ref={root}
      className={styles.chart}
      data-size={size}
      data-interactive={interactive || undefined}
      data-values={valuesAbove ? "above" : undefined}
      {...(interactive
        ? {
            role: "img",
            tabIndex: 0,
            "aria-label": `Chart: ${text}`,
            "aria-describedby": hintId,
            // A tap sets the column first; keyboard focus starts at the
            // latest value.
            onFocus: () => setActive((value) => value ?? latestColumn),
            onBlur: () => setActive(null),
            onKeyDown,
          }
        : { "aria-hidden": true })}
    >
      <span className={styles.plot}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className={styles.plotSvg}
          aria-hidden
        >
          <line x1="0" x2="100" y1="92" y2="92" className={styles.baseline} />
          {planned.length > 1 && (
            <polyline
              points={planned
                .map((point) => `${x(point.year)},${y(point.value)}`)
                .join(" ")}
              className={styles.plannedLine}
            />
          )}
          {actual.length > 1 && (
            <>
              <polygon
                points={`${x(actual[0].year)},92 ${line.join(" ")} ${x(actual.at(-1)!.year)},92`}
                className={styles.actualArea}
              />
              <polyline points={line.join(" ")} className={styles.actualLine} />
            </>
          )}
        </svg>
        {valuesAbove &&
          labels.items.map((label, index) => {
            const point =
              actual.find((entry) => entry.year === label.year) ??
              planned.find((entry) => entry.year === label.year);
            if (!label.value || !point) return null;
            return (
              <span
                key={label.year}
                aria-hidden
                className={styles.valueLabel}
                data-edge={
                  index === 0
                    ? "start"
                    : index === labels.items.length - 1
                      ? "end"
                      : undefined
                }
                data-latest={label.latest || undefined}
                data-planned={label.planned || undefined}
                style={{
                  top: `${y(point.value)}%`,
                  ...(index === labels.items.length - 1
                    ? { right: `${100 - x(label.year)}%` }
                    : { left: `${x(label.year)}%` }),
                }}
              >
                {label.value}
              </span>
            );
          })}
        {columns.map((column, index) => {
          // Positions inside the column, in % of its width.
          const at = ((column.x - column.left) / column.width) * 100;
          const top = Math.min(...column.points.map((point) => y(point.value)));
          // The tooltip, in % of the plot: flush with the plot's start or
          // end near the edges, else centred on the year and no wider
          // than twice the distance to the nearer edge.
          const align =
            column.x < 33 ? "start" : column.x > 67 ? "end" : undefined;
          const tipStyle =
            align === "start"
              ? { left: 0, top: `${top}%` }
              : align === "end"
                ? { right: 0, top: `${top}%` }
                : {
                    left: `${column.x}%`,
                    top: `${top}%`,
                    maxWidth: `${2 * Math.min(column.x, 100 - column.x)}%`,
                  };
          return (
            <Fragment key={column.year}>
              <span
                className={styles.column}
                data-active={index === active || undefined}
                style={{ left: `${column.left}%`, width: `${column.width}%` }}
                onPointerDown={interactive ? () => setActive(index) : undefined}
              >
                <span className={styles.guide} style={{ left: `${at}%` }} />
                {column.points.map((point) => (
                  <span
                    key={point.key}
                    className={styles.point}
                    style={{ left: `${at}%`, top: `${y(point.value)}%` }}
                  >
                    <span
                      className={
                        point.kind === "actual"
                          ? styles.actualDot
                          : styles.plannedDot
                      }
                      data-latest={point.latest || undefined}
                      data-target={point.kind === "target" || undefined}
                    />
                  </span>
                ))}
              </span>
              {/* After its column: the column's hover and active state
                  show it (CSS). */}
              <span
                className={styles.pointTip}
                data-align={align}
                style={tipStyle}
              >
                {column.points.map((point) => point.text).join(" · ")}
              </span>
            </Fragment>
          );
        })}
      </span>
      <span className={styles.ticks} aria-hidden>
        {labels.items.map((label, index) => (
          <span
            key={label.year}
            className={styles.tick}
            data-edge={
              index === 0
                ? "start"
                : index === labels.items.length - 1
                  ? "end"
                  : undefined
            }
            style={
              index > 0 && index < labels.items.length - 1
                ? { left: `${x(label.year)}%` }
                : undefined
            }
          >
            <span className={styles.tickYear}>
              {label.planned ? `Target ${label.period}` : label.period}
            </span>
            {label.value && !valuesAbove && (
              <span
                className={styles.tickValue}
                data-latest={label.latest || undefined}
                data-planned={label.planned || undefined}
              >
                {label.value}
              </span>
            )}
          </span>
        ))}
      </span>
      {interactive && (
        <span id={hintId} className="sr-only">
          Use the arrow keys to move between years.
        </span>
      )}
    </span>
  );
}

/** The hover columns of FigureChart: one per year (the actual and the
 * planned value of one year share it), from half way to the year before
 * to half way to the year after, so the whole plot answers the pointer.
 * `left`, `width` and `x` in % of the plot. */
function chartColumns(points: ChartPoint[], x: (year: number) => number) {
  const years = [...new Set(points.map((point) => point.year))];
  const centres = years.map(x);
  return years.map((year, index) => {
    const left = index === 0 ? 0 : (centres[index - 1] + centres[index]) / 2;
    const right =
      index === years.length - 1
        ? 100
        : (centres[index] + centres[index + 1]) / 2;
    return {
      year,
      x: centres[index],
      left,
      width: right - left,
      points: points.filter((point) => point.year === year),
    };
  });
}

type ChartPoint = {
  key: string;
  year: number;
  value: number;
  kind: "actual" | "planned" | "target";
  latest: boolean;
  /** "2024: 120", "Planned 2026: 140", "Target 2027: 150 or fewer". */
  text: string;
};

/** Every point FigureChart draws, in year order (actual before planned in
 * one year), each with its words. */
function chartPoints(figure: Figure, showPlanned: boolean): ChartPoint[] {
  const planned = showPlanned ? figure.planned : [];
  const all = [...figure.actual, ...planned];
  const compact = all.some((point) => Math.abs(point.value) >= 1_000_000);
  const orLess = figure.lowerIsBetter
    ? figure.percent
      ? " or lower"
      : " or fewer"
    : "";
  const latest = figure.actual.at(-1);
  const lastPlanned = planned.at(-1);
  const value = (point: HighlightPoint) =>
    figureValueText(figure, point.value, compact);
  return [
    ...figure.actual.map((point) => ({
      key: `a${point.year}`,
      year: point.year,
      value: point.value,
      kind: "actual" as const,
      latest: point === latest,
      text: `${point.period}: ${value(point)}`,
    })),
    ...planned.map((point) => {
      const target = point === lastPlanned;
      return {
        key: `p${point.year}`,
        year: point.year,
        value: point.value,
        kind: target ? ("target" as const) : ("planned" as const),
        latest: false,
        text: `${target ? "Target" : "Planned"} ${point.period}: ${value(point)}${orLess}`,
      };
    }),
  ].sort((a, b) => a.year - b.year || (a.kind === "actual" ? -1 : 1));
}

type ChartLabel = {
  year: number;
  period: string;
  value: string | null;
  latest: boolean;
  planned: boolean;
};

/** The axis labels of FigureChart (null when no chart is drawn): the first
 * and last year, and the report year when it falls between, each with the
 * value of that year (the actual value; else the planned one). */
function chartLabels(figure: Figure, edition: number, showPlanned: boolean) {
  const planned = showPlanned ? figure.planned : [];
  const all = [...figure.actual, ...planned];
  if (all.length < 2) return null;
  const years = all.map((point) => point.year);
  const start = Math.min(...years);
  const end = Math.max(...years);
  if (end === start) return null;
  const now = edition - 2;
  const shownYears = [
    ...new Set([start, ...(now > start && now < end ? [now] : []), end]),
  ];
  const latest = figure.actual.at(-1);
  const points = shownYears.map((year) => {
    const actual = figure.actual.find((point) => point.year === year);
    const plan = planned.find((point) => point.year === year);
    return { year, point: actual ?? plan, planned: !actual && !!plan };
  });
  const compact = points.some(
    ({ point }) => point && Math.abs(point.value) >= 1_000_000,
  );
  const orLess = figure.lowerIsBetter
    ? figure.percent
      ? " or lower"
      : " or fewer"
    : "";
  const items: ChartLabel[] = points.map(({ year, point, planned }) => ({
    year,
    period: point?.period ?? String(year),
    value: point
      ? // Short axis labels: the number without the measure word.
        `${figureValueText(figure, point.value, compact, false)}${planned ? orLess : ""}`
      : null,
    latest: !!point && point === latest,
    planned,
  }));
  return { start, end, items };
}

/** The words of FigureChart for a screen-reader text: every point, year
 * first: "2023: 128; 2024: 110; 2025: 98; Target 2027: 90". Null when no
 * chart is drawn. */
export function figureChartText(
  figure: Figure,
  edition: number,
  showPlanned = true,
) {
  return chartLabels(figure, edition, showPlanned)
    ? chartPoints(figure, showPlanned)
        .map((point) => point.text)
        .join("; ")
    : null;
}

/** Every value of a figure in words, year first, for a series that
 * FigureChart does not draw (one point, or one year): "2025: 54",
 * "2025: 54 · Planned 2025: 60". */
export function figurePointsText(figure: Figure) {
  return chartPoints(figure, true)
    .map((point) => point.text)
    .join(" · ");
}

/** True when FigureChart draws a chart for these points. */
export function chartDrawn(
  figure: Figure,
  edition: number,
  showPlanned: boolean,
) {
  return chartLabels(figure, edition, showPlanned) !== null;
}

/** A neutral note for a figure whose chart already names the values
 * (panel): the target is lower than the value. Null when there is
 * nothing to add. */
function FigureNote({ figure }: { figure: Figure }) {
  const latest = figure.actual.at(-1);
  const { target } = figure;
  if (!latest || !target || !targetBelowValue(figure)) return null;
  return (
    <span className={styles.caption}>
      The {target.period} target is lower than the {latest.period} value.
    </span>
  );
}

/** True when the panel's FigureSummary (`detail`) draws the full chart
 * (actual and planned values) of this figure. */
export function figureSummaryChart(figure: Figure, edition: number) {
  return (
    figureMode(figure) !== "value" &&
    figureHasShape(figure) &&
    chartDrawn(figure, edition, true)
  );
}

/** The figure block of a card or panel: big number, label, and the one
 * graphic that fits the data (see figureMode), plus the caption in the
 * panel. A card shows no small numbers outside a plot (r10): no caption;
 * the chart of actual and planned values, not interactive, or the trend
 * line (the owner chose the "chart" card, 8 Dec 2026). */
export function FigureSummary({
  figure,
  edition,
  size = "md",
  numberSize,
  detail = false,
  query,
  source,
}: {
  figure: Figure;
  edition: number;
  /** "sm" (compact card): the number and its label only, no graphic or
   * caption. */
  size?: "sm" | "md" | "lg";
  numberSize?: "sm" | "md" | "lg";
  /** Panel use: the chart of actual and planned values wherever the
   * figure has two years or more (every value of the series), else the
   * full caption with notes (see FigureCaption). */
  detail?: boolean;
  /** Search words to mark in the label. */
  query?: string | null;
  /** The source icon of the figure (panel), after its label; the label
   * then shows in full (a clip would hide the icon). Not in a card (a
   * button cannot hold a button). */
  source?: ReactNode;
}) {
  const mode = figureMode(figure);
  const compact = size === "sm";
  const graphicSize = size === "lg" ? "lg" : "md";
  // An actual value of an earlier year than the reported one (the 2025
  // value is missing in the data) names its year after the number ("453
  // in 2024"), so it never reads as the 2025 result (A6).
  const earlier =
    figure.valueType === "actual" && figure.year < edition - 2
      ? (figure.actual.at(-1)?.period ?? String(figure.year))
      : null;
  // The panel and the card draw the full chart (actual and planned
  // values) wherever the values have a shape, else a line for a trend. A
  // chart names its values on the axis, so no caption repeats them. A
  // compact card draws nothing under the number.
  // The panel (`detail`) draws every figure with two years or more, so
  // the chart holds every value of the series (E2, E3: one point is
  // words); a card only a figure whose values have a shape.
  const charted = !compact;
  const fullChart =
    charted &&
    (detail
      ? chartDrawn(figure, edition, true)
      : figureSummaryChart(figure, edition));
  const trendChart =
    charted &&
    !fullChart &&
    mode === "trend" &&
    chartDrawn(figure, edition, false);
  // "cumulative" (§3.5): in brackets after the label, in its words
  // ("29,199 jobs maintained (cumulative)"), not beside the number
  // (owner, 18 Dec 2026).
  const qualifier = figure.qualifier ? ` (${figure.qualifier})` : null;
  const number = (
    <BigNumber
      value={figureDisplayNumber(figure.value, figure.digits)}
      percent={figure.percent}
      scale={figure.scale}
      currency={figure.currency}
      unit={figure.measure}
      size={numberSize ?? (compact ? "sm" : graphicSize)}
    />
  );
  const chartText = trendChart
    ? figureChartText(figure, edition, false)
    : fullChart && !detail
      ? figureChartText(figure, edition, true)
      : null;
  return (
    <span className={styles.figure} data-size={size}>
      <span
        className={styles.figureHead}
        data-target-only={figure.valueType === "planned" || undefined}
      >
        {figure.valueType === "planned" ? (
          // Only a target exists: say so before the number and set the
          // number lighter, so it never reads as an achieved value.
          <span className={styles.targetLine}>
            <span className={styles.targetPrefix}>Target {figure.year}:</span>
            <BigNumber
              value={figureDisplayNumber(figure.value, figure.digits)}
              percent={figure.percent}
              scale={figure.scale}
              currency={figure.currency}
              unit={figure.measure}
              size={numberSize ?? (compact ? "sm" : graphicSize)}
              className={styles.targetNumber}
            />
          </span>
        ) : earlier ? (
          // The year after the number, never in front of it (owner, 8 Dec
          // 2026): "453 in 2024" still says it is not the 2025 value.
          <span className={styles.targetLine}>
            {number}
            <span className={styles.targetPrefix} data-earlier>
              in {earlier}
            </span>
          </span>
        ) : (
          number
        )}
        <span
          className={styles.figureLabel}
          data-sourced={source || detail ? true : undefined}
        >
          {/* The full label on hover of the words only, not of the
              source icon and its citation. */}
          <span title={figure.fullLabel}>
            <Highlight text={figure.label} query={query} />
            {qualifier}
          </span>
          {source}
        </span>
      </span>
      {compact ? null : fullChart && detail ? (
        <>
          <FigureChart
            figure={figure}
            edition={edition}
            size={graphicSize}
            interactive
            valuesAbove
          />
          <FigureNote figure={figure} />
        </>
      ) : fullChart ? (
        <>
          {/* On a card (a button): not interactive, the words for screen
              readers. */}
          <FigureChart figure={figure} edition={edition} size={graphicSize} />
          <span className="sr-only">{chartText}</span>
        </>
      ) : trendChart ? (
        <>
          <FigureChart
            figure={figure}
            edition={edition}
            size={graphicSize}
            planned={false}
          />
          <span className="sr-only">{chartText}</span>
        </>
      ) : detail ? (
        <FigureCaption figure={figure} detail />
      ) : null}
    </span>
  );
}

/** One series group of a printed figure in the result panel (E1): its
 * printed name (`name`; none for the only series of a figure), then the
 * chart in the panel design (interactive, values above the dots, on the
 * figure's shared scale `domain`), or, for one point or one year, every
 * value in words (E3). The label and qualifier of the series show only
 * where the figure has one series: its caption above names it. */
export function SeriesFigure({
  figure,
  edition,
  name,
  domain,
}: {
  figure: Figure;
  edition: number;
  /** The printed legend name; null for the only series of a figure, ""
   * for a series the legend does not name. */
  name: string | null;
  domain?: number;
}) {
  const drawn = chartDrawn(figure, edition, true);
  return (
    <div className={styles.seriesFigure}>
      {name !== null && (
        <p className={styles.seriesName}>
          {name || (
            <span className={styles.seriesUnnamed}>
              Series without a name in the budget
            </span>
          )}
        </p>
      )}
      {drawn ? (
        <FigureChart
          figure={figure}
          edition={edition}
          interactive
          valuesAbove
          domain={domain}
        />
      ) : (
        <p className={styles.seriesWords}>{figurePointsText(figure)}</p>
      )}
    </div>
  );
}
