import {
  hasResult,
  isOverallCell,
  periodLabel,
  resultNumber,
  resultText,
  type CountryResultsData,
  type ReportedIndicator,
  type ResultCell,
  type ResultPeriod,
} from "@/lib/uninfo-results";

/* The metric ids of UN INFO: 1 baseline, 2 target, 3 result. */
const BASELINE = 1;
const TARGET = 2;
const RESULT = 3;

export type Point = {
  periodId: number;
  /** "2025", "2024–25" (fiscal year), "2022–2027" (plan-long period). */
  label: string;
  /** "Jul 2024–Jun 2025". */
  long: string;
  /** Calendar or fiscal year (not a multi-year span). */
  annual: boolean;
  start: string;
  end: string;
  value: number | null;
  text: string;
};

export type Status = "met" | "short" | "reported" | "none";

export const statusLabels: Record<Status, string> = {
  met: "Target met",
  short: "Below target",
  reported: "Reported, no target to compare with",
  none: "No result yet",
};
export const statusShort: Record<Status, string> = {
  met: "Target met",
  short: "Below target",
  reported: "Reported",
  none: "No result yet",
};
/** The site-wide status palette (look/tokens.css). */
export const statusColors: Record<Status, string> = {
  met: "var(--status-met)",
  short: "var(--status-below)",
  reported: "var(--status-words)",
  none: "var(--status-none)",
};
export const statusOrder: Status[] = ["met", "short", "reported", "none"];

export type IndicatorView = {
  indicator: ReportedIndicator;
  overall?: ResultCell;
  baseline?: Point;
  results: Point[];
  targets: Point[];
  latest?: Point;
  /** The latest result is for a period that has not ended yet. */
  ongoing: boolean;
  /** Target for the period of the latest result. */
  latestTarget?: Point;
  /** Target of the last period that has one. */
  finalTarget?: Point;
  direction: "up" | "down" | null;
  status: Status;
  percent: boolean;
  /** Unit in words ("people", "hectares"), or null for plain numbers. */
  unit: string | null;
  /** SDG goals, direct links first. */
  goals: number[];
  /** Code of the top-level framework item ("1", "2"), when known. */
  priority: string | null;
  /** Agencies that report a breakdown. */
  agencies: { code: string; name: string }[];
  breakdownCount: number;
};

function shortLabel(period: ResultPeriod) {
  const start = period.start.slice(0, 4);
  const end = period.end.slice(0, 4);
  if (period.type === "yearly") return start;
  if (period.type === "fiscalYear") return `${start}–${end.slice(2)}`;
  if (start === end) return start;
  return `${start}–${end}`;
}

function points(
  cell: ResultCell | undefined,
  metric: number,
  periods: Map<number, ResultPeriod>,
): Point[] {
  return (cell?.observations ?? [])
    .filter((item) => item.metricId === metric && hasResult(item.value))
    .flatMap((item) => {
      const period = periods.get(item.periodId);
      if (!period) return [];
      return [
        {
          periodId: item.periodId,
          label: shortLabel(period),
          long: periodLabel(period),
          annual: period.type === "yearly" || period.type === "fiscalYear",
          start: period.start,
          end: period.end,
          value: resultNumber(item.value),
          text: resultText(item.value),
        },
      ];
    })
    .sort(
      (a, b) =>
        a.end.localeCompare(b.end) ||
        // A one-year period before a longer one that ends on the same day.
        b.start.localeCompare(a.start),
    );
}

const genericUnit =
  /^(number|numbers|no\.?|#|%|percent|percentage|binary|scale|range|count|value)$/i;

function isYesNo(text: string) {
  return /^(yes|no)$/i.test(text.trim());
}

export function describeIndicator(
  indicator: ReportedIndicator,
  data: CountryResultsData,
  periods: Map<number, ResultPeriod>,
): IndicatorView {
  const overall = indicator.cells.find(isOverallCell);
  const baselines = points(overall, BASELINE, periods);
  const baseline = baselines.at(-1);
  const results = points(overall, RESULT, periods).filter(
    (point) => point.start <= data.retrievedAt.slice(0, 10),
  );
  const targets = points(overall, TARGET, periods);
  // The latest result of a completed period; a period still running only
  // when nothing else is reported (its result is partial).
  const today = data.retrievedAt.slice(0, 10);
  const completed = results.filter((point) => point.end <= today);
  const latest = completed.at(-1) ?? results.at(-1);
  const ongoing = !!latest && latest.end > today;
  const latestTarget = latest
    ? targets.find((point) => point.periodId === latest.periodId)
    : undefined;
  const finalTarget =
    [...targets].reverse().find((point) => point.value != null) ??
    targets.at(-1);

  const percent =
    /%|percent/i.test(indicator.unit ?? "") ||
    (latest ? /%\s*$/.test(latest.text) : false);

  // Which way is better: from the baseline to the targets.
  // Counts of new things each period ("incremental") cannot be compared with
  // a baseline level; for those, a count is better when higher, unless the
  // title names something to reduce.
  let direction: IndicatorView["direction"] = null;
  const goal = finalTarget?.value ?? latestTarget?.value ?? null;
  const reduce =
    /\b(rate|ratio|death|deaths|mortality|incidence|prevalence|cases|violence|stunting|wasting|unemploy\w*|poverty|reduc\w*|decreas\w*|loss)\b/i.test(
      indicator.title,
    );
  const count = /^(number|#|no\.)\b/i.test(indicator.title.trim());
  if (indicator.calculation === "incremental" && !percent) {
    if (count && !reduce) direction = "up";
  } else if (baseline?.value != null && goal != null && goal !== baseline.value)
    direction = goal > baseline.value ? "up" : "down";
  else if (baseline?.value == null && goal != null && count && !reduce)
    direction = "up";

  let status: Status = "none";
  if (latest) {
    if (latest.value == null)
      status =
        latestTarget && isYesNo(latest.text) && isYesNo(latestTarget.text)
          ? latest.text.toLowerCase() === latestTarget.text.toLowerCase()
            ? "met"
            : "short"
          : "reported";
    else if (latestTarget?.value != null && direction)
      status = (
        direction === "up"
          ? latest.value >= latestTarget.value
          : latest.value <= latestTarget.value
      )
        ? "met"
        : "short";
    else status = "reported";
  }

  const goals: number[] = [];
  for (const source of ["direct", "framework", "catalogue"] as const)
    for (const link of indicator.sdgs ?? [])
      if (link.source === source && !goals.includes(link.goal))
        goals.push(link.goal);

  const agencies = [
    ...new Map(
      indicator.cells
        .filter((cell) => cell.agency)
        .map((cell) => [cell.agency!.id, cell.agency!]),
    ).values(),
  ]
    .map(({ code, name }) => ({ code: code || name, name }))
    .sort((a, b) => a.code.localeCompare(b.code));

  const unit =
    indicator.unit && !genericUnit.test(indicator.unit.trim())
      ? indicator.unit.trim().toLocaleLowerCase()
      : null;

  return {
    indicator,
    overall,
    baseline,
    results,
    targets,
    latest,
    ongoing,
    latestTarget,
    finalTarget,
    direction,
    status,
    percent,
    unit,
    goals,
    priority: indicator.parentCode?.split(".")[0] ?? null,
    agencies,
    breakdownCount: indicator.cells.length - (overall ? 1 : 0),
  };
}

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const plain = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** "34.3M", "6", "72%". */
export function formatPoint(value: number, percent: boolean) {
  if (percent) return `${plain.format(value)}%`;
  return Math.abs(value) >= 100_000
    ? compact.format(value)
    : plain.format(value);
}

/** Full number for sentences: "34,267,756". */
export function formatFull(value: number, percent: boolean) {
  return percent ? `${plain.format(value)}%` : plain.format(value);
}

/** Values of one breakdown cell for a period. */
export function cellValue(
  cell: ResultCell,
  periodId: number,
  metric: number = RESULT,
) {
  const item = cell.observations.find(
    (entry) =>
      entry.periodId === periodId &&
      entry.metricId === metric &&
      hasResult(entry.value),
  );
  return item
    ? { value: resultNumber(item.value), text: resultText(item.value) }
    : undefined;
}
