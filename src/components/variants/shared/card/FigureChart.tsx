import { figureValueText, type ResultHighlight } from "@/lib/result-highlight";
import { BigNumber } from "@/components/look/primitives";
import styles from "./card.module.css";

type Figure = Extract<ResultHighlight, { kind: "figure" }>;

/** How a figure is drawn:
 * - "progress": an actual value and a higher target → progress bar;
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
    return target.value > latest.value ? "progress" : "neutral";
  if (
    figure.actual.length >= 2 &&
    !isFlat(figure.actual.map((point) => point.value))
  )
    return "trend";
  return "value";
}

const value = (point: { value: number }, figure: Figure) =>
  figureValueText(figure, point.value);

/** One line of plain words that carries the numbers. */
export function FigureCaption({ figure }: { figure: Figure }) {
  const { actual, planned, target, percent } = figure;
  const latest = actual.at(-1);
  const first = actual[0];
  const mode = figureMode(figure);
  if (mode === "progress" && latest && target && !percent) {
    const share = Math.round((latest.value / target.value) * 100);
    return (
      <span className={styles.caption}>
        <span>
          <strong>{value(latest, figure)}</strong> in {latest.period} of a
          target of <strong>{value(target, figure)}</strong> for {target.period}{" "}
          ({share}%)
        </span>
      </span>
    );
  }
  if (latest && target)
    return (
      <span className={styles.caption}>
        <span>
          <strong>{value(latest, figure)}</strong> in {latest.period} · target{" "}
          <strong>{value(target, figure)}</strong> for {target.period}
        </span>
      </span>
    );
  if (latest)
    return (
      <span className={styles.caption}>
        <span>
          {first !== latest && (
            <>
              {value(first, figure)} in {first.period} →{" "}
            </>
          )}
          <strong>{value(latest, figure)}</strong> in {latest.period}
        </span>
      </span>
    );
  return (
    <span className={styles.caption}>
      <span>
        {planned.length > 1 && (
          <>
            planned {value(planned[0], figure)} for {planned[0].period} ·{" "}
          </>
        )}
        {target && (
          <>
            target <strong>{value(target, figure)}</strong> for {target.period}
          </>
        )}
      </span>
    </span>
  );
}

/** Slim bar from zero: filled to the actual value, with a tick at the
 * target. Percentages use a 0–100 scale; counts use 0–target. */
export function FigureProgress({
  figure,
  size = "md",
}: {
  figure: Figure;
  size?: "md" | "lg";
}) {
  const latest = figure.actual.at(-1);
  const { target, percent } = figure;
  if (!latest || !target) return null;
  const scale = percent ? Math.max(100, target.value) : target.value;
  const fill = Math.max(0, Math.min(1, latest.value / scale));
  const tick = Math.min(1, target.value / scale);
  return (
    <span className={styles.progress} data-size={size} aria-hidden>
      <span className={styles.progressTrack}>
        <span
          className={styles.progressFill}
          style={{ width: `${fill * 100}%` }}
        />
        <span
          className={styles.progressTick}
          style={{ left: `${tick * 100}%` }}
        />
      </span>
    </span>
  );
}

/** Small line chart of a result figure: actual values as a filled line,
 * planned values as hollow dots, the final target as a larger ring. The x
 * axis spans only the years with data; the y axis starts at zero so heights
 * compare honestly. Set `planned` to false to draw actual values only. The
 * caption names the values, so the chart is hidden from assistive
 * technology. */
export function FigureChart({
  figure,
  edition,
  size = "md",
  planned: showPlanned = true,
}: {
  figure: Figure;
  edition: number;
  size?: "md" | "lg";
  planned?: boolean;
}) {
  const { actual, target } = figure;
  const planned = showPlanned ? figure.planned : [];
  const all = [...actual, ...planned];
  if (all.length < 2) return null;
  const years = all.map((point) => point.year);
  const start = Math.min(...years);
  const end = Math.max(...years);
  if (end === start) return null;
  const max = Math.max(...all.map((point) => point.value), 0) || 1;
  const x = (year: number) => 4 + ((year - start) / (end - start)) * 92;
  const y = (value: number) => 92 - (value / max) * 80;
  const line = actual.map((point) => `${x(point.year)},${y(point.value)}`);
  const latest = actual.at(-1);
  const now = edition - 2;
  const ticks = [
    ...new Set([
      Math.ceil(start),
      ...(now > start && now < end ? [now] : []),
      Math.floor(end),
    ]),
  ];
  return (
    <span className={styles.chart} data-size={size} aria-hidden>
      <span className={styles.plot}>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className={styles.plotSvg}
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
        {planned.map((point) => (
          <span
            key={`p${point.year}`}
            className={styles.plannedDot}
            data-target={point === target || undefined}
            style={{ left: `${x(point.year)}%`, top: `${y(point.value)}%` }}
          />
        ))}
        {actual.map((point) => (
          <span
            key={`a${point.year}`}
            className={styles.actualDot}
            data-latest={point === latest || undefined}
            style={{ left: `${x(point.year)}%`, top: `${y(point.value)}%` }}
          />
        ))}
      </span>
      <span className={styles.ticks}>
        {ticks.map((year) => (
          <span
            key={year}
            className={styles.tick}
            data-now={year === now || undefined}
            style={{ left: `${x(year)}%` }}
          >
            {year}
          </span>
        ))}
      </span>
    </span>
  );
}

/** The figure block of a card or panel: big number, label, the one graphic
 * that fits the data (see figureMode) and the caption. */
export function FigureSummary({
  figure,
  edition,
  size = "md",
  numberSize,
}: {
  figure: Figure;
  edition: number;
  size?: "md" | "lg";
  numberSize?: "sm" | "md" | "lg";
}) {
  const mode = figureMode(figure);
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
            <span className={styles.targetPrefix}>
              Target for {figure.year}:
            </span>
            <BigNumber
              value={figure.value}
              percent={figure.percent}
              scale={figure.scale}
              currency={figure.currency}
              size={numberSize ?? (size === "lg" ? "lg" : "md")}
              className={styles.targetNumber}
            />
          </span>
        ) : (
          <BigNumber
            value={figure.value}
            percent={figure.percent}
            scale={figure.scale}
            currency={figure.currency}
            size={numberSize ?? (size === "lg" ? "lg" : "md")}
          />
        )}
        <span className={styles.figureLabel} title={figure.fullLabel}>
          {figure.label}
        </span>
      </span>
      {mode === "progress" && <FigureProgress figure={figure} size={size} />}
      {mode === "trend" && (
        <FigureChart
          figure={figure}
          edition={edition}
          size={size}
          planned={false}
        />
      )}
      <FigureCaption figure={figure} />
    </span>
  );
}
