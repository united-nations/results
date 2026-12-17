import { ChartFrame } from "@un-eosg/ui/components/chart-frame";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@un-eosg/ui/components/data-table";
import { typography } from "@un-eosg/ui/typography";
import { formatBudgetHeading } from "@/lib/budget-text";
import {
  twoAxes,
  type Status,
  type TimePoint,
  type TimeSeries,
} from "@/lib/budget-time-series";
import { cn } from "@/lib/utils";

const colors = [
  "var(--color-un-blue-text)",
  "var(--color-au-chico)",
  "var(--color-un-green-shade)",
  "var(--color-un-purple-text)",
  "var(--color-faded-jade)",
];

const statusLabel: Record<Status, string> = {
  actual: "Actual",
  planned: "Planned",
  unlabelled: "Unlabelled",
};

function metricName(name: string) {
  return name
    .replace(/\s*\((?:actuals?|planned|targets?)\)\s*$/i, "")
    .replace(/^(?:actuals?|planned|targets?)\b\s*/i, "")
    .trim();
}

function scaleTicks(min: number, max: number) {
  // Every value zero (Figure 26.XVI: no outbreaks in any year): one step
  // from 0 to 1, never a scale below zero.
  if (min === 0 && max === 0) return { bottom: 0, top: 1, ticks: [0, 1] };
  const spread = max - min || Math.abs(max) || 1;
  const rawStep = spread / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const step =
    ([1, 2, 2.5, 5, 10].find((factor) => factor * magnitude >= rawStep) ?? 10) *
    magnitude;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const bottom =
    lo === hi ? (min >= 0 ? Math.max(0, lo - step) : lo - step) : lo;
  const top = lo === hi ? hi + step : hi;
  const ticks = Array.from(
    { length: Math.round((top - bottom) / step) + 1 },
    (_, index) => Number((bottom + index * step).toPrecision(12)),
  );
  return { bottom, top, ticks };
}

const axisNumber = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 3,
});
const detailNumber = new Intl.NumberFormat("en", {
  maximumFractionDigits: 20,
});

type Side = "primary" | "secondary";

/** The @un-eosg/ui table header is uppercase and tracked; r11: no
 * all-caps on this site. */
export const sentenceCase = "normal-case tracking-normal";

/** A time chart of budget values. Series on two value axes (a figure that
 * prints a left and a right axis, e.g. Fig. 31.II.II: a count and a
 * percentage) get one scale per side, as printed: the left scale for the
 * main axis, the right scale for the second one. Never one shared scale
 * for two units. */
export function BudgetTimeChart({
  label,
  series,
  percent = false,
  highlightYear,
}: {
  label: string;
  series: TimeSeries[];
  /** One axis: the values are percentages. With two axes, each side is a
   * percentage scale when all its series are. */
  percent?: boolean;
  /** The latest reported year (r11: 2025): its x label 600 in the area
   * ink, its points one unit larger, a dashed guide at that year. Only
   * when the chart has the year. */
  highlightYear?: number;
}) {
  const points = series.flatMap((item) => item.points);
  const years = [
    ...new Map(points.map(({ year, period }) => [year, period])),
  ].sort(([a], [b]) => a - b);
  const first = years[0][0];
  const last = years.at(-1)![0];
  const dual = twoAxes(series);
  const sideOf = (item: TimeSeries): Side =>
    dual && item.axis === "secondary" ? "secondary" : "primary";
  const sides = (
    dual ? (["primary", "secondary"] as const) : (["primary"] as const)
  ).map((side) => {
    const items = series.filter((item) => sideOf(item) === side);
    const values = items.flatMap((item) =>
      item.points.map((point) => point.value),
    );
    const titles = [
      ...new Set(items.map((item) => item.axisTitle).filter(Boolean)),
    ];
    return {
      side,
      items,
      percent: dual ? items.every((item) => item.percent) : percent,
      title: titles.join("; "),
      ...scaleTicks(Math.min(...values), Math.max(...values)),
    };
  });
  const scaleOf = (side: Side) =>
    sides.find((entry) => entry.side === side) ?? sides[0];
  const { ticks } = sides[0];
  // One colour and one legend entry per measure. A series whose name the
  // budget does not print keeps its own colour, keyed by the chart data's
  // name (R3: two unnamed series of Fig. 31.II.II are not one line).
  const metricKey = (item: TimeSeries) =>
    metricName(item.name) || `\u0000${metricName(item.dataName ?? "")}`;
  const metrics = [...new Set(series.map(metricKey))];
  const unnamed = metrics.filter((key) => key.startsWith("\u0000"));
  const metricLabel = (key: string) =>
    key.startsWith("\u0000")
      ? unnamed.length > 1
        ? `Series ${unnamed.indexOf(key) + 1} (no name printed)`
        : ""
      : formatBudgetHeading(key);
  const statuses = [...new Set(points.map(({ status }) => status))];
  const suffixOf = (side: Side) => (scaleOf(side).percent ? "%" : "");
  const left = 54;
  const right = dual ? 406 : 438;
  const baseline = 166;
  const x = (year: number) =>
    first === last
      ? (left + right) / 2
      : left + ((year - first) / (last - first)) * (right - left);
  const y = (value: number, side: Side = "primary") => {
    const { bottom, top } = scaleOf(side);
    return baseline - ((value - bottom) / (top - bottom)) * 150;
  };
  const color = (item: TimeSeries) =>
    colors[metrics.indexOf(metricKey(item)) % colors.length];
  const gap = (point: TimePoint, previous: TimePoint) =>
    point.year - previous.year > 1;
  const marked =
    highlightYear !== undefined &&
    years.some(([year]) => year === highlightYear)
      ? highlightYear
      : undefined;
  const markInk = "var(--area-ink, var(--data-ink))";

  return (
    <ChartFrame
      className="max-w-2xl"
      footer={
        <div className="space-y-3">
          {metrics.some(metricLabel) && (
            <ul
              className={`${typography.caption} flex flex-wrap gap-x-4 gap-y-2`}
            >
              {metrics.map((key, index) => (
                <li key={key} className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className="inline-block h-0.5 w-4"
                    style={{ backgroundColor: colors[index % colors.length] }}
                  />
                  {metricLabel(key) || "Other series"}
                  {dual &&
                    (series.some(
                      (item) =>
                        metricKey(item) === key && sideOf(item) === "secondary",
                    )
                      ? " (right scale)"
                      : " (left scale)")}
                </li>
              ))}
            </ul>
          )}
          {dual && sides.some((entry) => entry.title) && (
            // The axis titles as the chart prints them.
            <ul className={`${typography.caption} space-y-1`}>
              {sides.map((entry) =>
                entry.title ? (
                  <li key={entry.side}>
                    {entry.side === "primary" ? "Left" : "Right"} scale:{" "}
                    {formatBudgetHeading(entry.title)}
                  </li>
                ) : null,
              )}
            </ul>
          )}
          {statuses.some((status) => status !== "unlabelled") && (
            <ul
              className={`${typography.caption} flex flex-wrap gap-x-4 gap-y-2`}
            >
              {statuses.map((status) => (
                <li key={status} className="flex items-center gap-1.5">
                  <span
                    aria-hidden
                    className={`size-2.5 border border-foreground ${status === "unlabelled" ? "rotate-45" : "rounded-full"} ${status === "actual" ? "bg-foreground" : "bg-background"}`}
                  />
                  {statusLabel[status]}
                </li>
              ))}
            </ul>
          )}
          <details>
            <summary
              className={cn(
                typography.caption,
                "w-fit cursor-pointer text-un-blue-text underline-offset-4 hover:underline any-pointer-coarse:py-3",
              )}
            >
              View values
            </summary>
            <Table aria-label={`${label} values`}>
              <TableHeader>
                <TableRow>
                  <TableHead className={sentenceCase}>Year</TableHead>
                  <TableHead className={sentenceCase}>Series</TableHead>
                  <TableHead className={sentenceCase}>Status</TableHead>
                  <TableHead numeric className={sentenceCase}>
                    Value
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {series.flatMap((item, seriesIndex) =>
                  item.points.map((point) => (
                    <TableRow key={`${seriesIndex}-${point.year}`}>
                      <TableCell>{point.period}</TableCell>
                      <TableCell>
                        {metricLabel(metricKey(item)) || "—"}
                      </TableCell>
                      <TableCell>{statusLabel[point.status]}</TableCell>
                      <TableCell numeric>
                        {detailNumber.format(point.value)}
                        {suffixOf(sideOf(item))}
                      </TableCell>
                    </TableRow>
                  )),
                )}
              </TableBody>
            </Table>
          </details>
        </div>
      }
    >
      <svg
        viewBox="0 0 460 197"
        className="w-full"
        role="img"
        aria-label={label}
      >
        <title>{label}</title>
        {ticks.map((tick) => (
          <g key={tick}>
            <path
              d={`M ${left} ${y(tick)} H ${right}`}
              stroke="var(--border)"
            />
            <text
              x={left - 7}
              y={y(tick)}
              dy="0.32em"
              textAnchor="end"
              className={`${typography.caption} fill-current tabular-nums max-sm:text-base`}
            >
              {axisNumber.format(tick)}
              {suffixOf("primary")}
            </text>
          </g>
        ))}
        {dual &&
          scaleOf("secondary").ticks.map((tick) => (
            // The second scale on the right, without grid lines of its own.
            <text
              key={`right-${tick}`}
              x={right + 7}
              y={y(tick, "secondary")}
              dy="0.32em"
              textAnchor="start"
              className={`${typography.caption} fill-current tabular-nums max-sm:text-base`}
            >
              {axisNumber.format(tick)}
              {suffixOf("secondary")}
            </text>
          ))}
        {marked !== undefined && (
          <path
            d={`M ${x(marked)} ${baseline - 150} V ${baseline}`}
            stroke={markInk}
            strokeWidth="1"
            strokeDasharray="3 3"
            aria-hidden
          />
        )}
        {years.map(([year, period], index) =>
          years.length <= 7 ||
          index === 0 ||
          index === years.length - 1 ||
          index % Math.ceil(years.length / 6) === 0 ||
          year === marked ? (
            <text
              key={year}
              x={x(year)}
              y={baseline + 18}
              textAnchor="middle"
              fontWeight={year === marked ? 600 : undefined}
              style={year === marked ? { fill: markInk } : undefined}
              className={cn(
                typography.caption,
                "fill-current tabular-nums max-sm:text-base",
                first !== last && index === 0 && "max-sm:[text-anchor:start]",
                first !== last &&
                  index === years.length - 1 &&
                  "max-sm:[text-anchor:end]",
                years.length > 5 &&
                  index % 2 === 1 &&
                  index < years.length - 1 &&
                  "max-sm:hidden",
              )}
            >
              {period}
            </text>
          ) : null,
        )}
        {series.map((item, seriesIndex) => (
          <g key={seriesIndex}>
            {item.points.slice(1).map((point, index) => {
              const previous = item.points[index];
              if (gap(point, previous)) return null;
              return (
                <line
                  key={point.year}
                  x1={x(previous.year)}
                  y1={y(previous.value, sideOf(item))}
                  x2={x(point.year)}
                  y2={y(point.value, sideOf(item))}
                  stroke={color(item)}
                  strokeWidth="2.25"
                  strokeDasharray={
                    point.status === "planned" || previous.status === "planned"
                      ? "5 4"
                      : undefined
                  }
                />
              );
            })}
            {item.points.map((point) => (
              <g key={point.year}>
                {point.status === "unlabelled" ? (
                  <rect
                    x={x(point.year) - 2.8}
                    y={y(point.value, sideOf(item)) - 2.8}
                    width="5.6"
                    height="5.6"
                    transform={`rotate(45 ${x(point.year)} ${y(point.value, sideOf(item))})`}
                    fill="var(--background)"
                    stroke={color(item)}
                    strokeWidth="1.8"
                  />
                ) : (
                  <circle
                    cx={x(point.year)}
                    cy={y(point.value, sideOf(item))}
                    r={point.year === marked ? "4.7" : "3.7"}
                    stroke={color(item)}
                    strokeWidth="1.8"
                    fill={
                      point.status === "actual"
                        ? color(item)
                        : "var(--background)"
                    }
                  />
                )}
                <circle
                  cx={x(point.year)}
                  cy={y(point.value, sideOf(item))}
                  r="7"
                  fill="transparent"
                >
                  <title>
                    {[
                      formatBudgetHeading(metricName(item.name)),
                      point.period,
                      statusLabel[point.status],
                      detailNumber.format(point.value) + suffixOf(sideOf(item)),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </title>
                </circle>
              </g>
            ))}
          </g>
        ))}
      </svg>
    </ChartFrame>
  );
}
