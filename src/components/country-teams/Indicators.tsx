"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { ExternalLink as ExternalIcon, Search, X } from "lucide-react";
import { ActionPill, Chip, Eyebrow, SectionTitle } from "@/components/look";
import { usePublicJson } from "@/hooks/usePublicJson";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
import { cn } from "@/lib/utils";
import type { UninfoFrameworkNode } from "@/lib/uninfo";
import {
  isOverallCell,
  type CountryResultsData,
  type ResultFramework,
} from "@/lib/uninfo-results";
import { indicatorTitle, stripLevel, unName } from "./data";
import {
  cellValue,
  describeIndicator,
  formatFull,
  formatPoint,
  statusColors,
  statusLabels,
  statusOrder,
  statusShort,
  type IndicatorView,
  type Point,
  type Status,
} from "./indicators";
import { Panel, PanelHeading } from "./Panel";
import { noSdgColor, sdgs, sdgText } from "./sdg";
import styles from "./country-teams.module.css";

const PAGE = 6;

const goalColor = (view: IndicatorView) =>
  view.goals.length ? sdgs[view.goals[0]].color : noSdgColor;

/* ---------- Chart ---------- */

/** One column per year: the result as a bar, the target as a dark tick, the
 * baseline as a dashed line. Only annual periods; nothing is interpolated. */
function YearChart({
  view,
  color,
  large = false,
}: {
  view: IndicatorView;
  color: string;
  large?: boolean;
}) {
  const years = new Map<
    string,
    { label: string; start: string; result?: Point; target?: Point }
  >();
  for (const point of view.results)
    if (point.annual && point.value != null)
      years.set(point.label, {
        ...(years.get(point.label) ?? {
          label: point.label,
          start: point.start,
        }),
        result: point,
      });
  for (const point of view.targets)
    if (point.annual && point.value != null)
      years.set(point.label, {
        ...(years.get(point.label) ?? {
          label: point.label,
          start: point.start,
        }),
        target: point,
      });
  const columns = [...years.values()]
    .filter((column) => column.start <= (view.latest?.end ?? "9999"))
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(-6);
  if (columns.filter((column) => column.result).length === 0) return null;
  if (columns.length < 2 && !columns[0]?.target) return null;
  const baseline = view.baseline?.value ?? null;
  const values = columns.flatMap((column) => [
    column.result?.value ?? 0,
    column.target?.value ?? 0,
  ]);
  if (values.some((value) => value < 0)) return null;
  // Every value the same (e.g. 1 each year against a target of 1): the
  // words say it all, a row of equal bars adds nothing.
  const all = [
    ...columns.flatMap((column) => [
      ...(column.result ? [column.result.value!] : []),
      ...(column.target ? [column.target.value!] : []),
    ]),
  ];
  if (!large && all.every((value) => value === all[0])) return null;
  const maximum = Math.max(...values, baseline ?? 0, 1e-9);
  const height = (value: number) => `${(value / maximum) * 100}%`;
  return (
    <div aria-hidden="true" className={large ? "mt-2" : "mt-4"}>
      <div
        className={cn(
          "relative flex items-end gap-2 border-b border-[#d9d4ca]",
          large ? "h-40 gap-4" : "h-16",
        )}
      >
        {baseline != null && baseline > 0 && (
          <span
            className="absolute inset-x-0 z-10 border-t border-dashed border-foreground/45"
            style={{ bottom: height(baseline) }}
          />
        )}
        {columns.map((column) => (
          <div key={column.label} className="relative h-full flex-1">
            {column.result && (
              <span
                className="absolute inset-x-[18%] bottom-0 rounded-t-[3px]"
                style={{
                  height: height(column.result.value!),
                  minHeight: column.result.value! > 0 ? 2 : 0,
                  background:
                    column.result === view.latest
                      ? color
                      : `color-mix(in oklab, ${color} 55%, white)`,
                }}
              />
            )}
            {column.target && (
              <span
                className="absolute inset-x-[calc(18%-4px)] h-0.5 translate-y-px rounded-full bg-[#1a1a1a]/70"
                style={{ bottom: height(column.target.value!) }}
              />
            )}
            {large && column.result && (
              <span
                className="absolute inset-x-0 text-center text-xs font-semibold tabular-nums"
                style={{
                  bottom: `calc(${height(column.result.value!)} + 6px)`,
                }}
              >
                {formatPoint(column.result.value!, view.percent)}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className={cn("flex gap-2", large && "gap-4")}>
        {columns.map((column) => (
          <span
            key={column.label}
            className={cn(
              "flex-1 pt-1 text-center text-[0.6875rem] text-muted-foreground tabular-nums",
              column.result === view.latest && "font-semibold text-foreground",
            )}
          >
            {column.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function ChartKey({ baseline }: { baseline: boolean }) {
  return (
    <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="h-3 w-2 rounded-t-[2px] bg-[var(--tone)]"
        />
        Result
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="h-0.5 w-3.5 rounded-full bg-[#1a1a1a]/70"
        />
        Target for that year
      </span>
      {baseline && (
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="w-3.5 border-t border-dashed border-foreground/60"
          />
          Baseline
        </span>
      )}
    </p>
  );
}

/* ---------- Words ---------- */

function valueText(point: Point, percent: boolean) {
  return point.value != null ? formatFull(point.value, percent) : point.text;
}

/** "Target 2 for 2025 · baseline 1". */
function Caption({ view }: { view: IndicatorView }) {
  const { latestTarget, finalTarget, baseline, percent } = view;
  const target =
    latestTarget?.value != null
      ? latestTarget
      : finalTarget?.value != null
        ? finalTarget
        : undefined;
  if (!target && baseline?.value == null) return null;
  return (
    <p className="mt-3 text-sm leading-snug text-muted-foreground">
      {target && (
        <>
          Target{" "}
          <strong className="font-semibold text-foreground tabular-nums">
            {valueText(target, percent)}
          </strong>{" "}
          for {target.label}
        </>
      )}
      {target && baseline?.value != null && " · "}
      {baseline?.value != null && (
        <>
          {target ? "baseline" : "Baseline"}{" "}
          <span className="tabular-nums">{valueText(baseline, percent)}</span>
        </>
      )}
    </p>
  );
}

function StatusPill({ status }: { status: Status }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#f4f2ee] px-2.5 py-1 text-xs font-semibold text-foreground/80">
      <span
        aria-hidden="true"
        className="size-2 rounded-full"
        style={{ background: statusColors[status] }}
      />
      {statusShort[status]}
    </span>
  );
}

function GoalTag({ goal }: { goal?: number }) {
  if (!goal)
    return (
      <span className="text-xs font-medium text-muted-foreground">
        Not linked to a Goal
      </span>
    );
  return (
    <span
      className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold"
      style={{ color: sdgText(goal) }}
    >
      <span
        aria-hidden="true"
        className="inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] text-[0.625rem] font-bold text-white"
        style={{ background: sdgs[goal].color }}
      >
        {goal}
      </span>
      <span className="truncate">
        <span className="sr-only">SDG {goal}: </span>
        {sdgs[goal].name}
      </span>
    </span>
  );
}

/* ---------- Card ---------- */

function IndicatorCard({
  view,
  onOpen,
}: {
  view: IndicatorView;
  onOpen: (view: IndicatorView) => void;
}) {
  const color = goalColor(view);
  const { latest } = view;
  return (
    <article
      className={cn(styles.card, styles.reveal)}
      style={{ "--tone": color } as CSSProperties}
    >
      <span
        aria-hidden="true"
        className="h-1.5 shrink-0"
        style={{ background: color }}
      />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <GoalTag goal={view.goals[0]} />
          <StatusPill status={view.status} />
        </div>
        <h5 className="mt-3 text-[0.9375rem] leading-snug font-semibold text-foreground">
          <button
            type="button"
            className={cn(styles.stretch, styles.clamp3)}
            onClick={() => onOpen(view)}
          >
            {indicatorTitle(view.indicator.title)}
          </button>
        </h5>
        <div className="mt-4">
          {latest?.value != null ? (
            <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="text-[2.5rem] leading-none font-light tracking-tight tabular-nums">
                {formatPoint(latest.value, view.percent)}
              </span>
              <span className="text-sm text-muted-foreground">
                {view.unit && (
                  <span className="text-foreground">{view.unit} </span>
                )}
                in {latest.label}
                {view.ongoing && " so far"}
              </span>
            </p>
          ) : latest ? (
            <p className="text-sm leading-relaxed">
              <span
                className={cn(
                  styles.clamp3,
                  "border-s-2 ps-3",
                  latest.text.length < 40 && "text-2xl font-light capitalize",
                )}
                style={{ borderColor: color }}
              >
                {latest.text}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground">
                Reported for {latest.label}
                {view.ongoing && " (period still running)"}
              </span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              No result reported yet.
            </p>
          )}
        </div>
        <YearChart view={view} color={color} />
        <Caption view={view} />
        {view.agencies.length > 0 && (
          <p className="mt-4 text-xs text-muted-foreground">
            Reported by{" "}
            {view.agencies.length <= 3
              ? view.agencies.map((agency) => agency.code).join(", ")
              : `${view.agencies
                  .slice(0, 2)
                  .map((agency) => agency.code)
                  .join(", ")} and ${view.agencies.length - 2} more`}
          </p>
        )}
      </div>
    </article>
  );
}

/* ---------- Panel ---------- */

function Breakdown({
  title,
  rows,
  percent,
  color,
}: {
  title: string;
  rows: { label: string; hint?: string; value: number }[];
  percent: boolean;
  color: string;
}) {
  const [all, setAll] = useState(false);
  if (!rows.length) return null;
  const maximum = Math.max(...rows.map((row) => row.value), 1e-9);
  const shown = all ? rows : rows.slice(0, 8);
  return (
    <section>
      <PanelHeading>{title}</PanelHeading>
      <ul className="space-y-2.5 rounded-2xl bg-white p-5 shadow-sm">
        {shown.map((row) => (
          <li
            key={row.label}
            className="grid grid-cols-[minmax(0,8rem)_1fr_4.5rem] items-center gap-3 text-sm"
          >
            <span
              className="truncate font-medium"
              title={row.hint ?? row.label}
            >
              {row.label}
            </span>
            <span aria-hidden="true" className="h-2 rounded-full bg-[#ece8e1]">
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${(Math.max(0, row.value) / maximum) * 100}%`,
                  background: color,
                }}
              />
            </span>
            <span className="text-end tabular-nums">
              {formatPoint(row.value, percent)}
            </span>
          </li>
        ))}
      </ul>
      {rows.length > 8 && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="mt-2 rounded-full text-sm font-semibold text-un-blue-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
        >
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
    </section>
  );
}

function IndicatorPanelBody({
  view,
  data,
}: {
  view: IndicatorView;
  data: CountryResultsData;
}) {
  const color = goalColor(view);
  const { latest, latestTarget, indicator, percent } = view;
  const periodIds = [
    ...new Set(
      [...view.results, ...view.targets].map((point) => point.periodId),
    ),
  ];
  const rows = periodIds
    .map((id) => ({
      result: view.results.find((point) => point.periodId === id),
      target: view.targets.find((point) => point.periodId === id),
    }))
    .map((row) => ({ ...row, period: (row.result ?? row.target)! }))
    .sort(
      (a, b) =>
        a.period.end.localeCompare(b.period.end) ||
        b.period.start.localeCompare(a.period.start),
    );
  const breakdownCells = latest
    ? indicator.cells.filter((cell) => !isOverallCell(cell))
    : [];
  const agencyRows = breakdownCells
    .filter((cell) => cell.agency && !cell.category && !cell.location)
    .flatMap((cell) => {
      const value = cellValue(cell, latest!.periodId)?.value;
      return value != null
        ? [
            {
              label: cell.agency!.code || cell.agency!.name,
              hint: cell.agency!.name,
              value,
            },
          ]
        : [];
    })
    .sort((a, b) => b.value - a.value);
  const groupRows = breakdownCells
    .filter((cell) => cell.category || cell.location)
    .flatMap((cell) => {
      const value = cellValue(cell, latest!.periodId)?.value;
      const label = [cell.category, cell.location, cell.agency?.code]
        .filter(Boolean)
        .join(" · ");
      return value != null ? [{ label, value }] : [];
    })
    .sort((a, b) => b.value - a.value);
  const goals = [
    ...new Map(
      (indicator.sdgs ?? []).map((link) => [link.goal, link]),
    ).values(),
  ];
  const precise = (indicator.sdgs ?? []).filter((link) => link.indicator);

  return (
    <div className="space-y-10" style={{ "--tone": color } as CSSProperties}>
      <section>
        {latest ? (
          latest.value != null ? (
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-[3.5rem] leading-none font-light tracking-tight tabular-nums">
                {formatFull(latest.value, percent)}
              </span>
              <span className="text-base text-muted-foreground">
                {view.unit && (
                  <span className="text-foreground">{view.unit} </span>
                )}
                in {latest.long}
                {view.ongoing && " (period still running)"}
              </span>
            </p>
          ) : (
            <blockquote
              className="border-s-4 ps-4 text-lg leading-relaxed whitespace-pre-line"
              style={{ borderColor: color }}
            >
              {latest.text}
              <footer className="mt-2 text-sm text-muted-foreground">
                Reported for {latest.long}
              </footer>
            </blockquote>
          )
        ) : (
          <p className="text-lg text-muted-foreground">
            No result has been reported yet.
          </p>
        )}
        <p className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <StatusPill status={view.status} />
          <span className="text-muted-foreground">
            {view.status === "met" || view.status === "short"
              ? `Target for ${latestTarget!.label}: ${valueText(latestTarget!, percent)}${view.direction === "down" ? " (lower is better)" : ""}`
              : statusLabels[view.status]}
          </span>
        </p>
        <div className="mt-6 rounded-2xl bg-white p-5 shadow-sm empty:hidden">
          <YearChart view={view} color={color} large />
          <ChartKey baseline={(view.baseline?.value ?? 0) > 0} />
        </div>
      </section>

      <section>
        <PanelHeading>Every reported value</PanelHeading>
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-start text-xs text-muted-foreground">
                <th scope="col" className="px-4 py-2.5 text-start font-medium">
                  Period
                </th>
                <th scope="col" className="px-4 py-2.5 text-end font-medium">
                  Target
                </th>
                <th scope="col" className="px-4 py-2.5 text-end font-medium">
                  Result
                </th>
              </tr>
            </thead>
            <tbody>
              {view.baseline && (
                <tr className="border-b border-border/60">
                  <th
                    scope="row"
                    className="px-4 py-2.5 text-start font-normal"
                  >
                    Baseline{" "}
                    <span className="text-muted-foreground">
                      ({view.baseline.label})
                    </span>
                  </th>
                  <td
                    colSpan={2}
                    className="px-4 py-2.5 text-end break-words tabular-nums"
                  >
                    {valueText(view.baseline, percent)}
                  </td>
                </tr>
              )}
              {rows.map(({ period, result, target }) => (
                <tr
                  key={period.periodId}
                  className="border-b border-border/60 last:border-0"
                >
                  <th
                    scope="row"
                    className="px-4 py-2.5 text-start font-normal whitespace-nowrap"
                  >
                    {period.long}
                  </th>
                  <td className="max-w-[12rem] px-4 py-2.5 text-end break-words text-muted-foreground tabular-nums">
                    {target ? valueText(target, percent) : "—"}
                  </td>
                  <td className="max-w-[12rem] px-4 py-2.5 text-end font-semibold break-words tabular-nums">
                    {result ? valueText(result, percent) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Breakdown
        title={`By organization, ${latest?.label ?? ""}`}
        rows={agencyRows}
        percent={percent}
        color={color}
      />
      <Breakdown
        title={`By group or place, ${latest?.label ?? ""}`}
        rows={groupRows}
        percent={percent}
        color={color}
      />
      {(agencyRows.length > 0 || groupRows.length > 0) && (
        <p className="-mt-6 text-xs text-muted-foreground">
          Breakdowns are reported separately and can overlap; they need not add
          up to the total.
        </p>
      )}

      <section>
        <PanelHeading>About this indicator</PanelHeading>
        <dl className="space-y-4 rounded-2xl bg-white p-5 text-sm shadow-sm">
          {indicator.parentTitle && (
            <div>
              <dt className="text-xs text-muted-foreground">Measures</dt>
              <dd className="mt-1 leading-relaxed">
                {stripLevel(indicator.parentTitle)}
              </dd>
            </div>
          )}
          {indicator.description &&
            indicator.description.trim() !== indicator.title.trim() && (
              <div>
                <dt className="text-xs text-muted-foreground">Definition</dt>
                <dd className="mt-1 leading-relaxed whitespace-pre-line">
                  {indicator.description}
                </dd>
              </div>
            )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-xs text-muted-foreground">Unit</dt>
              <dd className="mt-1">{indicator.unit || "Not specified"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Counting</dt>
              <dd className="mt-1">
                {indicator.calculation === "incremental"
                  ? "New each period"
                  : indicator.calculation === "cumulative"
                    ? "Running total"
                    : "Not specified"}
              </dd>
            </div>
          </div>
          {view.agencies.length > 0 && (
            <div>
              <dt className="text-xs text-muted-foreground">
                Reporting organizations
              </dt>
              <dd className="mt-1 flex flex-wrap gap-1.5">
                {view.agencies.map((agency) => (
                  <abbr
                    key={agency.code}
                    title={agency.name}
                    className="rounded-full bg-[#f4f2ee] px-2.5 py-0.5 text-xs font-semibold no-underline"
                  >
                    {agency.code}
                  </abbr>
                ))}
              </dd>
            </div>
          )}
          {goals.length > 0 && (
            <div>
              <dt className="text-xs text-muted-foreground">
                Sustainable Development Goals
              </dt>
              <dd className="mt-2 flex flex-wrap gap-2">
                {goals.map((link) => (
                  <a
                    key={link.goal}
                    href={`https://sdgs.un.org/goals/goal${link.goal}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full py-1 ps-1 pe-3 text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
                    style={{ background: sdgs[link.goal].color }}
                  >
                    <span className="inline-flex size-5 items-center justify-center rounded-full bg-black/20">
                      {link.goal}
                    </span>
                    {sdgs[link.goal].name}
                    <span className="sr-only">(opens in a new tab)</span>
                  </a>
                ))}
              </dd>
              {precise.length > 0 && (
                <dd className="mt-2 text-xs text-muted-foreground">
                  Linked SDG indicators:{" "}
                  {[...new Set(precise.map((link) => link.indicator))].join(
                    ", ",
                  )}
                  {precise.some((link) => link.source === "catalogue") &&
                    " (some through the UN INFO indicator catalogue)"}
                </dd>
              )}
            </div>
          )}
        </dl>
      </section>

      <a
        href={
          view.overall
            ? `${data.apiBase}/planEntityCell/${view.overall.id}`
            : data.source
        }
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-un-blue-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
      >
        Source record in UN INFO
        <ExternalIcon aria-hidden="true" className="size-4" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </div>
  );
}

/* ---------- Section ---------- */

export function CountryIndicators({
  framework,
  priorities,
  focus,
}: {
  framework: ResultFramework;
  priorities: readonly UninfoFrameworkNode[];
  /** A priority (top framework node id) chosen in the priority panel. */
  focus?: { id: string; at: number };
}) {
  const { data, failed, retry } = usePublicJson<CountryResultsData>(
    `/data/uninfo/results/${framework.planId}.json`,
  );
  const [status, setStatus] = useState<Status | null>(null);
  const [priority, setPriority] = useState<string | null>(null);
  const [goal, setGoal] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  /** Cards shown per priority group; a group not listed shows PAGE. */
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [open, setOpen] = useState<IndicatorView>();
  const [seenFocus, setSeenFocus] = useState(focus?.at);
  if (focus && focus.at !== seenFocus) {
    setSeenFocus(focus.at);
    setPriority(focus.id);
    setStatus(null);
    setGoal(null);
    setQuery("");
    setCounts({});
  }

  /** Framework node id → id of its top-level priority. */
  const topOf = useMemo(() => {
    const map = new Map<number, string>();
    const walk = (nodes: readonly UninfoFrameworkNode[], top?: string) => {
      for (const node of nodes) {
        const id = top ?? String(node.id);
        map.set(Number(node.id), id);
        walk(node.children ?? [], id);
      }
    };
    walk(priorities);
    return map;
  }, [priorities]);
  const priorityName = (id: string | null) => {
    const index = priorities.findIndex((node) => String(node.id) === id);
    return index >= 0
      ? { index, name: stripLevel(priorities[index].name) }
      : null;
  };

  const views = useMemo(() => {
    if (!data) return [];
    const periods = new Map(data.periods.map((period) => [period.id, period]));
    return data.indicators
      .map((indicator) => {
        const view = describeIndicator(indicator, data, periods);
        return {
          ...view,
          priority:
            indicator.parentId != null
              ? (topOf.get(indicator.parentId) ?? null)
              : null,
        };
      })
      .sort(
        (a, b) =>
          statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status) ||
          (priorityName(a.priority)?.index ?? 99) -
            (priorityName(b.priority)?.index ?? 99),
      );
    // priorityName only reads `priorities`, which `topOf` depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, topOf]);

  if (!data)
    return (
      <div>
        <SectionTitle as="h3">What changed</SectionTitle>
        <div
          role={failed ? "alert" : "status"}
          className="mt-4 flex items-center gap-4 text-muted-foreground"
        >
          {failed
            ? "The indicator results could not be loaded."
            : "Loading indicator results…"}
          {failed && <ActionPill onClick={retry}>Try again</ActionPill>}
        </div>
      </div>
    );

  const terms = searchTerms(query);
  const matches = (
    view: IndicatorView,
    skip?: "status" | "priority" | "goal",
  ) =>
    (skip === "status" || !status || view.status === status) &&
    (skip === "priority" || !priority || view.priority === priority) &&
    (skip === "goal" || !goal || view.goals.includes(goal)) &&
    (!terms.length ||
      terms.every((term) =>
        normalizeSearchText(
          `${view.indicator.title} ${view.indicator.description} ${view.indicator.parentTitle} ${view.agencies.map((agency) => `${agency.code} ${agency.name}`).join(" ")} ${view.goals.map((item) => `sdg ${item} ${sdgs[item].name}`).join(" ")}`,
        ).includes(term),
      ));
  const filtered = views.filter((view) => matches(view));
  const statusCounts = statusOrder.map((key) => ({
    key,
    count: views.filter(
      (view) => matches(view, "status") && view.status === key,
    ).length,
  }));
  const statusTotal = statusCounts.reduce((sum, item) => sum + item.count, 0);
  const known = new Set(priorities.map((node) => String(node.id)));
  const groups = [
    ...priorities.map((node, index) => ({
      id: String(node.id),
      label: String(index + 1),
      name: stripLevel(node.name),
      items: filtered.filter((view) => view.priority === String(node.id)),
    })),
    {
      id: "other",
      label: "",
      name: "Not linked to a priority",
      items: filtered.filter(
        (view) => !view.priority || !known.has(view.priority),
      ),
    },
  ].filter((group) => group.items.length > 0);
  const focused = priority ? priorityName(priority) : null;
  const goalCounts = Object.keys(sdgs)
    .map(Number)
    .map((item) => ({
      goal: item,
      count: views.filter(
        (view) => matches(view, "goal") && view.goals.includes(item),
      ).length,
    }));
  const periodsWithResults = new Set(
    views.flatMap((view) => (view.latest ? [view.latest.label] : [])),
  );
  const anyResult = views.some((view) => view.latest);
  const filtersOn = status || priority || goal || query;
  const reset = () => {
    setStatus(null);
    setPriority(null);
    setGoal(null);
    setQuery("");
    setCounts({});
  };
  const country =
    framework.countries.length > 1
      ? unName(framework.label.split(" ·")[0])
      : unName(framework.label);

  return (
    <section aria-labelledby="indicators-title">
      {/* Heading and method note at the left; the status overview is the
          section's figure at the right. */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,34rem)] lg:items-end">
        <div>
          <Eyebrow>Indicator results · UN INFO</Eyebrow>
          <SectionTitle as="h3" id="indicators-title" className="mt-2">
            What changed
          </SectionTitle>
          <p className="mt-2 max-w-xl text-base">
            {views.length} indicators in the{" "}
            {framework.countries.length > 1
              ? `shared ${country}`
              : `${country}`}{" "}
            plan.
          </p>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-muted-foreground">
            {anyResult
              ? "Each card shows the latest result of a completed year against the target set for that same year."
              : "No results have been reported for them yet; the cards show their baselines and targets."}
            {periodsWithResults.size > 1 &&
              " Teams report at different times, so the latest year differs between indicators."}
          </p>
        </div>

        {/* Status overview: one bar, segments are the filters. */}
        {anyResult && (
          <div className="rounded-[var(--radius-card)] bg-[var(--surface-warm)] p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold">
                Latest result against its target
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {statusTotal} {statusTotal === 1 ? "indicator" : "indicators"}
                {(priority || goal || query) && " match the other filters"}
              </p>
            </div>
            <div
              className="mt-3 flex h-3.5 overflow-hidden rounded-full bg-white"
              aria-hidden="true"
            >
              {statusCounts.map(
                (item) =>
                  item.count > 0 && (
                    <span
                      key={item.key}
                      className="h-full border-e-2 border-[var(--surface-warm)] transition-opacity last:border-e-0"
                      style={{
                        width: `${(item.count / Math.max(statusTotal, 1)) * 100}%`,
                        background: statusColors[item.key],
                        opacity: status && status !== item.key ? 0.25 : 1,
                      }}
                    />
                  ),
              )}
            </div>
            <div
              className={cn(styles.scroller, "mt-4 sm:flex-wrap")}
              role="group"
              aria-label="Filter by status"
            >
              {statusCounts.map((item) => (
                <Chip
                  key={item.key}
                  selected={status === item.key}
                  count={item.count}
                  disabled={item.count === 0 && status !== item.key}
                  className="shrink-0 disabled:opacity-40"
                  onClick={() => {
                    setStatus(status === item.key ? null : item.key);
                    setCounts({});
                  }}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="size-2.5 rounded-full ring-1 ring-white/70"
                      style={{ background: statusColors[item.key] }}
                    />
                    {statusShort[item.key]}
                  </span>
                </Chip>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 space-y-4">
        {focused && (
          <div className="flex">
            <Chip
              selected
              className="h-auto min-h-9 py-1.5 text-start [&>span]:whitespace-normal"
              onClick={() => {
                setPriority(null);
                setCounts({});
              }}
              aria-label={`Showing priority ${focused.index + 1}: ${focused.name}. Show all priorities`}
            >
              <span className="inline-flex items-start gap-2">
                <span>
                  Priority {focused.index + 1}: {focused.name}
                </span>
                <X aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              </span>
            </Chip>
          </div>
        )}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="group"
            aria-label="Filter by Sustainable Development Goal"
            className="flex flex-wrap gap-1.5"
          >
            {goalCounts.map(({ goal: item, count: total }) => {
              const active = goal === item;
              return (
                <button
                  key={item}
                  type="button"
                  aria-pressed={active}
                  disabled={total === 0 && !active}
                  title={`SDG ${item} ${sdgs[item].name}: ${total} indicators`}
                  aria-label={`SDG ${item} ${sdgs[item].name}, ${total} indicators`}
                  onClick={() => {
                    setGoal(active ? null : item);
                    setCounts({});
                  }}
                  className={cn(
                    "inline-flex size-8 items-center justify-center rounded-lg text-xs font-bold text-white transition-[opacity,transform,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue disabled:cursor-default disabled:opacity-15",
                    goal && !active && "opacity-40",
                    active &&
                      "scale-110 shadow-md ring-2 ring-foreground ring-offset-2",
                  )}
                  style={{ background: sdgs[item].color }}
                >
                  {item}
                </button>
              );
            })}
          </div>
          <label className="relative block w-full lg:w-72">
            <span className="sr-only">Search indicators</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setCounts({});
              }}
              placeholder="Search indicators or organizations"
              className="h-10 w-full rounded-full border border-border bg-white ps-10 pe-4 text-sm shadow-sm outline-none placeholder:text-muted-foreground focus-visible:border-un-blue focus-visible:ring-2 focus-visible:ring-un-blue/30"
            />
          </label>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm text-muted-foreground">
          {filtered.length === views.length
            ? `${views.length} indicators`
            : `${filtered.length} of ${views.length} indicators`}
          {goal && ` · SDG ${goal} ${sdgs[goal].name}`}
        </p>
        {filtersOn && (
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 rounded-full text-sm font-semibold text-un-blue-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
          >
            <X aria-hidden="true" className="size-4" />
            Clear filters
          </button>
        )}
      </div>

      {groups.length ? (
        <div className="mt-6 space-y-12">
          {groups.map((group) => {
            const limit = counts[group.id] ?? PAGE;
            const shown = group.items.slice(0, limit);
            return (
              <section key={group.id} aria-labelledby={`group-${group.id}`}>
                <h4
                  id={`group-${group.id}`}
                  className="flex items-baseline gap-3 border-t border-[#e2ddd3] pt-5"
                >
                  {group.label && (
                    <span className="text-[2rem] leading-none font-light text-[var(--data-navy)] tabular-nums">
                      {group.label}
                    </span>
                  )}
                  <span className="text-xl leading-snug font-semibold">
                    {group.name}
                    <span className="ms-2 text-sm font-normal text-muted-foreground tabular-nums">
                      {group.items.length}{" "}
                      {group.items.length === 1 ? "indicator" : "indicators"}
                    </span>
                  </span>
                </h4>
                <div className="mt-5 grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {shown.map((view) => (
                    <IndicatorCard
                      key={view.indicator.id}
                      view={view}
                      onOpen={(item) => setOpen(item)}
                    />
                  ))}
                </div>
                {group.items.length > shown.length && (
                  <div className="mt-5 flex justify-center">
                    <ActionPill
                      onClick={() =>
                        setCounts({ ...counts, [group.id]: group.items.length })
                      }
                    >
                      Show {group.items.length - shown.length} more
                      <span className="sr-only"> in {group.name}</span>
                    </ActionPill>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <p className="mt-6 rounded-[var(--radius-card)] bg-[var(--surface-warm)] p-8 text-center text-muted-foreground">
          No indicators match these filters.
        </p>
      )}

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
        Source:{" "}
        <a
          href={data.source}
          target="_blank"
          rel="noreferrer"
          className="text-un-blue-text underline underline-offset-2"
        >
          UN INFO, {framework.planName}
        </a>
        , retrieved{" "}
        {new Date(data.retrievedAt).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
        . Values are shown as the country team reported them. Some indicators
        measure national change that the UN supports, not only UN delivery.
        “Target met” compares a result with the target of the same period, in
        the direction set by baseline and targets.
      </p>

      <Panel
        open={!!open}
        onClose={() => setOpen(undefined)}
        color={open ? goalColor(open) : noSdgColor}
        eyebrow={
          open
            ? `Indicator${priorityName(open.priority) ? ` · Priority ${priorityName(open.priority)!.index + 1}` : ""} · ${country}`
            : ""
        }
        title={open ? indicatorTitle(open.indicator.title) : ""}
      >
        {open && <IndicatorPanelBody view={open} data={data} />}
      </Panel>
    </section>
  );
}
