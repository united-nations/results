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
 * - "progress": an actual value and a higher target → both values in
 *   words (no bar: the site does not set the value against the target,
 *   owner decision D4);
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
    // No site-made ratio to the target (D4): the 2027 target is not the target of
    // the 2025 value. The budget's own verdict shows with the card
    // (ExplorerResult `verdict`, src/lib/result-verdict.ts).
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
 * falls between. Every point names its own year and value on hover. With
 * `interactive` (panel) the chart is one keyboard stop (role "img", its
 * accessible name lists every value) and, on focus or hover, a line under
 * it lists every value. Without it the chart is hidden from assistive
 * technology; `figureChartText` gives the same words for an sr-only text. */
export function FigureChart({
  figure,
  edition,
  size = "md",
  planned: showPlanned = true,
  interactive = false,
}: {
  figure: Figure;
  edition: number;
  size?: "md" | "lg";
  planned?: boolean;
  interactive?: boolean;
}) {
  const { actual } = figure;
  const planned = showPlanned ? figure.planned : [];
  const labels = chartLabels(figure, edition, showPlanned);
  if (!labels) return null;
  const { start, end } = labels;
  const all = [...actual, ...planned];
  const max = Math.max(...all.map((point) => point.value), 0) || 1;
  // Dots stay inside the plot; the end labels sit flush with its edges.
  const x = (year: number) => 2 + ((year - start) / (end - start)) * 96;
  const y = (value: number) => 92 - (value / max) * 80;
  const line = actual.map((point) => `${x(point.year)},${y(point.value)}`);
  const points = chartPoints(figure, showPlanned);
  const text = points.map((point) => point.text).join("; ");
  return (
    <span
      className={styles.chart}
      data-size={size}
      data-interactive={interactive || undefined}
      {...(interactive
        ? { role: "img", tabIndex: 0, "aria-label": `Chart: ${text}` }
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
        {points.map((point) => {
          const left = x(point.year);
          return (
            <span
              key={point.key}
              className={styles.point}
              data-align={left < 20 ? "start" : left > 80 ? "end" : undefined}
              style={{ left: `${left}%`, top: `${y(point.value)}%` }}
            >
              <span
                className={
                  point.kind === "actual" ? styles.actualDot : styles.plannedDot
                }
                data-latest={point.latest || undefined}
                data-target={point.kind === "target" || undefined}
              />
              <span className={styles.pointTip}>{point.text}</span>
            </span>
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
            {label.value && (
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
        // Every value in one line, shown while the chart has focus or the
        // pointer (the accessible name says the same).
        <span className={styles.chartValues} aria-hidden>
          {text}
        </span>
      )}
    </span>
  );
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
      ? `${figureValueText(figure, point.value, compact)}${planned ? orLess : ""}`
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

/** True when FigureChart draws a chart for these points. */
function chartDrawn(figure: Figure, edition: number, showPlanned: boolean) {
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

/** The figure block of a card or panel: big number, label, the one graphic
 * that fits the data (see figureMode) and the caption. */
export function FigureSummary({
  figure,
  edition,
  size = "md",
  numberSize,
  detail = false,
  query,
}: {
  figure: Figure;
  edition: number;
  /** "sm" (compact card): the number and its label only, no graphic or
   * caption. */
  size?: "sm" | "md" | "lg";
  numberSize?: "sm" | "md" | "lg";
  /** Panel use: full caption with notes (see FigureCaption), and the
   * chart with planned values wherever the values have a shape. */
  detail?: boolean;
  /** Search words to mark in the label. */
  query?: string | null;
}) {
  const mode = figureMode(figure);
  const compact = size === "sm";
  const graphicSize = size === "lg" ? "lg" : "md";
  // An actual value of an earlier year than the reported one (the 2025
  // value is missing in the data) names its year before the number, so it
  // never reads as the 2025 result (A6).
  const earlier =
    figure.valueType === "actual" && figure.year < edition - 2
      ? (figure.actual.at(-1)?.period ?? String(figure.year))
      : null;
  // The panel draws the full chart (actual and planned values) wherever
  // the values have a shape; the card draws a line for a trend only. A
  // chart names its values on the axis, so no caption repeats them.
  const fullChart = !compact && detail && figureSummaryChart(figure, edition);
  const trendChart =
    !compact &&
    !fullChart &&
    mode === "trend" &&
    chartDrawn(figure, edition, false);
  const chartText = trendChart ? figureChartText(figure, edition, false) : null;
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
              size={numberSize ?? (compact ? "sm" : graphicSize)}
              className={styles.targetNumber}
            />
          </span>
        ) : earlier ? (
          <span className={styles.targetLine}>
            <span className={styles.targetPrefix}>{earlier}:</span>
            <BigNumber
              value={figureDisplayNumber(figure.value, figure.digits)}
              percent={figure.percent}
              scale={figure.scale}
              currency={figure.currency}
              size={numberSize ?? (compact ? "sm" : graphicSize)}
            />
          </span>
        ) : (
          <BigNumber
            value={figureDisplayNumber(figure.value, figure.digits)}
            percent={figure.percent}
            scale={figure.scale}
            currency={figure.currency}
            size={numberSize ?? (compact ? "sm" : graphicSize)}
          />
        )}
        <span className={styles.figureLabel} title={figure.fullLabel}>
          <Highlight text={figure.label} query={query} />
        </span>
      </span>
      {compact ? null : fullChart ? (
        <>
          <FigureChart
            figure={figure}
            edition={edition}
            size={graphicSize}
            interactive
          />
          <FigureNote figure={figure} />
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
      ) : (
        <FigureCaption figure={figure} detail={detail} />
      )}
    </span>
  );
}
