import type { BudgetResult } from "./programme-budget";

export type Status = "actual" | "planned" | "unlabelled";

export type TimePoint = {
  year: number;
  period: string;
  status: Status;
  value: number;
  /** Decimals the chart prints for this value (see BudgetFigurePoint). */
  decimals?: number;
};

export type TimeSeries = {
  /** The printed legend name ("" when the legend prints none). */
  name: string;
  /** The chart data's own name, when it differs: tells series apart,
   * never shown. */
  dataName?: string;
  percent?: boolean;
  /** The value axis the chart draws the series on (figures only): a chart
   * with series on both sides has one scale per side. */
  axis?: "primary" | "secondary";
  /** The printed title of that axis. */
  axisTitle?: string;
  points: TimePoint[];
};

const periodStart = /^((?:19|20)\d{2})(?:\/(\d{2}))?\b/;

function sourceStatus(label: string): Status {
  const text = label.trim();
  const match =
    /\((actuals?|planned|targets?)\)\s*$/i.exec(text) ??
    /^(actuals?|planned|targets?)\b/i.exec(text);
  if (match) return /^actual/i.test(match[1]) ? "actual" : "planned";
  return "unlabelled";
}

type FigureSeries = BudgetResult["figures"][number]["series"][number];

function figurePointsForDisplay(series: FigureSeries, reportedThrough: number) {
  // The chart data's own name says "(actual)" or "(planned)" also where
  // the legend prints no name.
  const name = series.dataName ?? series.name;
  const { points } = series;
  if (
    /^dividers?$/i.test(name.trim()) ||
    (/^(?:x|#REF!)$/i.test(name.trim()) &&
      points.every((point) => !periodStart.test(point.category.trim())))
  )
    return [];
  return points.filter(({ category }) => {
    const match = periodStart.exec(category.trim());
    if (!match) return true;
    const start = Number(match[1]);
    const fiscal = match[2] !== undefined;
    // An invalid or unknown period remains visible as source data. It must not
    // be converted to a date merely to decide whether to hide it.
    if (fiscal && Number(match[2]) !== (start + 1) % 100) return true;
    const categoryStatus = sourceStatus(category);
    const status =
      categoryStatus === "unlabelled" ? sourceStatus(name) : categoryStatus;
    return status !== "actual" || start + Number(fiscal) <= reportedThrough;
  });
}

/** The chart prints an actual value for this calendar year: a point of a
 * period category ("2025") whose status (from the category or the series
 * name) is "actual" and whose value is printed (not null, not "–").
 * Owner decision D1: such a point makes the result "achieved" in that
 * year. */
export function printedActualIn(
  figure: BudgetResult["figures"][number],
  year: number,
) {
  return figure.series.some((series) => {
    const name = series.dataName ?? series.name;
    if (/^dividers?$/i.test(name.trim())) return false;
    return series.points.some((point) => {
      if (
        point.value === null ||
        (!point.nil &&
          point.printed !== undefined &&
          /^[\s–—-]*$|^\s*n\/?a\.?\s*$/i.test(point.printed))
      )
        return false;
      const match = periodStart.exec(point.category.trim());
      if (!match || match[2] !== undefined || Number(match[1]) !== year)
        return false;
      const categoryStatus = sourceStatus(point.category);
      const status =
        categoryStatus === "unlabelled" ? sourceStatus(name) : categoryStatus;
      return status === "actual";
    });
  });
}

/** True when the series stand on both value axes of their chart: then
 * they are two units, each with its own scale (never one shared scale). */
export function twoAxes(series: readonly { axis?: string }[]) {
  return (
    series.some((item) => item.axis === "primary") &&
    series.some((item) => item.axis === "secondary")
  );
}

/** Raw-category fallback rows follow the same visibility policy as charts.
 * A point without a value (null: the budget prints "–" or nothing) stays
 * a row with no value. */
export function figureDisplayRows(
  figure: BudgetResult["figures"][number],
  reportedThrough: number,
) {
  return figure.series.flatMap((series) =>
    figurePointsForDisplay(series, reportedThrough).map((point) => ({
      series: series.name,
      ...(series.percent ? { percent: true } : {}),
      ...point,
    })),
  );
}

/** The figure as time series, or undefined when its categories are not
 * periods. Points without a value (null) are left out. `minYears`: the
 * least number of years with a value (2 for a chart; the card fact takes
 * one printed value, e.g. Fig. 17.I prints "–", "–", 110). */
export function figureTimeSeries(
  figure: BudgetResult["figures"][number],
  reportedThrough: number,
  minYears = 2,
): TimeSeries[] | undefined {
  const output: TimeSeries[] = [];
  for (const source of figure.series) {
    const { name, percent } = source;
    const statusName = source.dataName ?? name;
    const points = figurePointsForDisplay(source, reportedThrough);
    const series: TimePoint[] = [];
    for (const { category, value, decimals } of points) {
      // No value is no point: a "–" is never drawn as 0 (A4).
      if (value === null) continue;
      const match = periodStart.exec(category.trim());
      if (!match) return undefined;
      const start = Number(match[1]);
      const fiscal = match[2] !== undefined;
      if (fiscal && Number(match[2]) !== (start + 1) % 100) return undefined;
      const categoryStatus = sourceStatus(category);
      const status =
        categoryStatus === "unlabelled"
          ? sourceStatus(statusName)
          : categoryStatus;
      series.push({
        year: start + (fiscal ? 0.5 : 0),
        period: fiscal ? `${start}/${match[2]}` : match[1],
        status,
        value,
        ...(decimals !== undefined ? { decimals } : {}),
      });
    }
    if (series.length === 0) continue;

    // Multiple values at the same time within one source series do not have
    // enough information to connect as a line.
    if (new Set(series.map((point) => point.year)).size !== series.length)
      return undefined;
    output.push({
      name: /^(?:column\s*\d+|x|#REF!)$/i.test(name.trim()) ? "" : name,
      ...(source.dataName !== undefined ? { dataName: source.dataName } : {}),
      ...(percent ? { percent } : {}),
      axis: source.axis,
      ...(source.axisTitle ? { axisTitle: source.axisTitle } : {}),
      points: series.toSorted((a, b) => a.year - b.year),
    });
  }
  return new Set(
    output.flatMap((series) => series.points.map((point) => point.year)),
  ).size >= minYears
    ? output
    : undefined;
}

const numericValue = /^[+-]?(?:\d+|\d{1,3}(?:[,\s]\d{3})+)(?:\.\d+)?\s*%?$/;

export function measureTimeSeries(measures: BudgetResult["measures"]) {
  const points: TimePoint[] = [];
  let percent: boolean | undefined;
  for (const { year, type, value } of measures) {
    if (/^[–—-]$/.test(value)) continue;
    if (!numericValue.test(value)) return undefined;
    const isPercent = value.endsWith("%");
    if (percent !== undefined && percent !== isPercent) return undefined;
    percent = isPercent;
    points.push({
      year,
      period: String(year),
      status: type === "actual" || type === "planned" ? type : "unlabelled",
      value: Number(value.replace(/[,\s%]/g, "")),
    });
  }
  if (new Set(points.map((point) => point.year)).size < 2) return undefined;
  const groups = Map.groupBy(points, (point) => point.status);
  if (
    [...groups.values()].some(
      (group) =>
        new Set(group.map((point) => point.year)).size !== group.length,
    )
  ) {
    return undefined;
  }
  return {
    percent,
    series: [...groups].map(([status, group]) => ({
      name:
        status === "unlabelled"
          ? ""
          : status === "actual"
            ? "Actual"
            : "Planned",
      points: group.toSorted((a, b) => a.year - b.year),
    })),
  };
}
