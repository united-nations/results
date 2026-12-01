"use client";

import { ChevronDown } from "lucide-react";
import { typography } from "@un-eosg/ui/typography";
import { aggregate2025 } from "../shared/data";
import {
  compareLines,
  diffText,
  formatCount,
  lineMain,
  mainText,
  percent,
  plural,
  unitText,
  type Line,
  type Mode,
  type SortKey,
} from "./lines";
import { LineRow, focusRing } from "./parts";

/** Sums in units, only when every line has one output type and unit. */
type Totals = {
  actual: number;
  plan: number;
  diff: number;
  unit: string | null;
  /** Lines of this output type in the office, with or without both figures;
   * the totals cover only `group.lines`. */
  of: number;
};

export type OfficeGroup = {
  officeId: string;
  office: string;
  officeName: string;
  isOffice: boolean;
  /** Sorted by the current sort. */
  lines: Line[];
  /** Lines below the plan (delivery) or with a lower 2027 plan (ahead). */
  down: number;
  up: number;
  totals: Totals | null;
};

/** `typeSelected`: all lines share one output type and unit, so plan and
 * actual may be added up per office. Never otherwise. */
export function groupByOffice(
  lines: Line[],
  sort: SortKey,
  mode: Mode,
  typeSelected: boolean,
  /** Lines of the selected output type per office, all figures or not. */
  typeLines: Map<string, number>,
): OfficeGroup[] {
  const within = compareLines(sort);
  const down = sort.startsWith("down");
  const groups = [...Map.groupBy(lines, (line) => line.officeId)].map(
    ([officeId, rows]): OfficeGroup => {
      let totals: Totals | null = null;
      if (typeSelected) {
        const sum = aggregate2025(rows.map((line) => line.item));
        const actual = sum.actual;
        const plan = mode === "delivery" ? sum.ratePlanned : sum.planned2027;
        totals = {
          actual: mode === "delivery" ? sum.rateActual : actual,
          plan,
          diff: mode === "delivery" ? sum.rateActual - plan : plan - actual,
          unit: unitText(rows[0].item),
          of: Math.max(typeLines.get(officeId) ?? 0, rows.length),
        };
      }
      return {
        officeId,
        office: rows[0].office,
        officeName: rows[0].officeName,
        isOffice: rows[0].isOffice,
        lines: [...rows].sort(within),
        down: rows.filter((line) => line.diff < 0).length,
        up: rows.filter((line) => line.diff > 0).length,
        totals,
      };
    },
  );
  const units = sort.endsWith("units");
  const score = (group: OfficeGroup) =>
    group.totals
      ? ((down ? -1 : 1) * group.totals.diff) /
        (units
          ? 1
          : Math.max(
              mode === "delivery" ? group.totals.plan : group.totals.actual,
              1,
            ))
      : down
        ? group.down
        : group.up;
  return groups.sort(
    (a, b) =>
      Number(b.isOffice) - Number(a.isOffice) ||
      score(b) - score(a) ||
      b.lines.length - a.lines.length ||
      a.office.localeCompare(b.office),
  );
}

export function OfficeSummary({
  group,
  mode,
}: {
  group: OfficeGroup;
  mode: Mode;
}) {
  const total = group.lines.length;
  const words =
    mode === "delivery" ? "below plan" : "with a lower plan for 2027";
  const { totals } = group;
  return (
    <span className={`${typography.caption} block`}>
      {totals && (
        <span className="block text-foreground">
          {mainText(mode, totals.actual, totals.plan, totals.unit)}
          {mode === "delivery" ? " planned" : " (2025 → 2027 plan)"} ·{" "}
          {diffText(mode, totals.diff)}
          {mode === "delivery" &&
            totals.plan > 0 &&
            ` · ${percent(totals.actual, totals.plan)} of plan`}
        </span>
      )}
      {totals &&
        `Over ${formatCount(total)} of ${plural(totals.of, "line")} with both figures · `}
      {formatCount(group.down)} of {plural(total, "line")} {words}
    </span>
  );
}

const INLINE_LIMIT = 10;

export function OfficeRow({
  group,
  mode,
  open,
  onToggle,
  onOpenLine,
  onShowAll,
}: {
  group: OfficeGroup;
  mode: Mode;
  open: boolean;
  onToggle: () => void;
  onOpenLine: (line: Line) => void;
  onShowAll: () => void;
}) {
  const worst = group.lines.find((line) => line.diff < 0);
  const panelId = `d4-office-${group.officeId}`;
  const worstLabel =
    mode === "delivery" ? "Largest shortfall" : "Largest reduction";
  return (
    <li className="border-b border-border">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className={`${focusRing} grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3 text-start hover:bg-muted/50 focus-visible:-outline-offset-2 sm:px-2`}
      >
        <span className="min-w-0">
          <span
            className={`${typography.body} block truncate font-medium text-foreground`}
            title={
              group.officeName === group.office
                ? group.office
                : `${group.office} · ${group.officeName}`
            }
          >
            {group.office}
            {group.officeName !== group.office && (
              <span className="font-normal text-muted-foreground">
                {" "}
                · {group.officeName}
              </span>
            )}
          </span>
          <OfficeSummary group={group} mode={mode} />
          {worst && (
            <span
              className={`${typography.caption} block truncate`}
              title={`${worstLabel}: ${worst.item.title} (${lineMain(mode, worst)})`}
            >
              {worstLabel}: {worst.item.title} ({lineMain(mode, worst)})
            </span>
          )}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div id={panelId} className="pb-3 sm:ps-4">
          <ul>
            {group.lines.slice(0, INLINE_LIMIT).map((line) => (
              <LineRow
                key={line.item.id}
                mode={mode}
                line={line}
                showOffice={false}
                onOpen={onOpenLine}
              />
            ))}
          </ul>
          {group.lines.length > INLINE_LIMIT && (
            <button
              type="button"
              onClick={onShowAll}
              className={`${typography.meta} ${focusRing} mt-2 cursor-pointer rounded-sm text-foreground underline underline-offset-2 sm:ms-2`}
            >
              Show all {formatCount(group.lines.length)} lines in panel
            </button>
          )}
        </div>
      )}
    </li>
  );
}
