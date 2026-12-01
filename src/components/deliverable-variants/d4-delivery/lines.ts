import {
  entityLabel,
  shortEntityName,
} from "@/components/variants/shared/units";
import {
  formatQuantity,
  isOffice,
  observed,
  outputName,
  quantityKey,
  reportingUnitName,
  unitLabel,
  type Deliverable,
} from "../shared/data";

/** "delivery": 2025 plan against 2025 actual. "ahead": 2025 actual against
 * the 2027 plan. */
export type Mode = "delivery" | "ahead";

export type Status =
  "none" | "less" | "equal" | "more" | "down" | "same" | "up";

/** Worst or lowest first: the order of the summary bar. */
export const statusOrder: Record<Mode, Status[]> = {
  delivery: ["none", "less", "equal", "more"],
  ahead: ["down", "same", "up"],
};

export const statusLabel: Record<Status, string> = {
  none: "Not delivered",
  less: "Less than planned",
  equal: "As planned",
  more: "More than planned",
  down: "Lower plan for 2027",
  same: "Same plan for 2027",
  up: "Higher plan for 2027",
};

export type Line = {
  item: Deliverable;
  /** The 2025 actual. */
  actual: number;
  /** The plan it is compared with: 2025 plan, or 2027 plan in "ahead". */
  plan: number;
  /** Negative = shortfall (delivery) or planned reduction (ahead). */
  diff: number;
  status: Status;
  /** |diff| relative to the base, damped for small bases (SMALL) so that 1
   * against 0 does not outrank 60 against 30. */
  share: number;
  officeId: string;
  office: string;
  officeName: string;
  isOffice: boolean;
  /** Plain output type; null for lines without a standardized type and unit. */
  type: string | null;
};

const SMALL = 5;

function deliveryStatus(plan: number, actual: number): Status {
  if (actual === plan) return "equal";
  if (actual === 0 && plan > 0) return "none";
  return actual > plan ? "more" : "less";
}

/** Numerical lines that report both values of the comparison. */
export function buildLines(records: Deliverable[], mode: Mode): Line[] {
  const lines: Line[] = [];
  for (const item of records) {
    if (item.kind !== "numeric") continue;
    const actual = observed(item, 2025, "actual");
    const plan = observed(item, mode === "delivery" ? 2025 : 2027, "planned");
    if (plan === null || actual === null) continue;
    const diff = mode === "delivery" ? actual - plan : plan - actual;
    const base = mode === "delivery" ? plan : actual;
    const office = isOffice(item.entity);
    lines.push({
      item,
      actual,
      plan,
      diff,
      status:
        mode === "delivery"
          ? deliveryStatus(plan, actual)
          : diff < 0
            ? "down"
            : diff > 0
              ? "up"
              : "same",
      share: Math.abs(diff) / (base + SMALL),
      officeId: item.entity.id,
      office: office ? entityLabel(item.entity) : reportingUnitName(item),
      officeName: office
        ? shortEntityName(item.entity.name)
        : reportingUnitName(item),
      isOffice: office,
      type: quantityKey(item) ? outputName(item) : null,
    });
  }
  return lines;
}

/** Direction first ("down": shortfall or reduction), then the measure. */
export type SortKey = "down-share" | "up-share" | "down-units" | "up-units";

export function sortOptions(mode: Mode, typeSelected: boolean) {
  const down = mode === "delivery" ? "Largest shortfall" : "Largest reduction";
  const up = mode === "delivery" ? "Largest excess" : "Largest increase";
  const base = mode === "delivery" ? "share of plan" : "share of 2025";
  return typeSelected
    ? [
        { value: "down-units", label: `${down} (units)` },
        { value: "up-units", label: `${up} (units)` },
        { value: "down-share", label: `${down} (${base})` },
        { value: "up-share", label: `${up} (${base})` },
      ]
    : [
        { value: "down-share", label: `${down} (${base})` },
        { value: "up-share", label: `${up} (${base})` },
      ];
}

/** Units can only be compared within one output type. */
export function effectiveSort(sort: SortKey, typeSelected: boolean): SortKey {
  if (typeSelected) return sort;
  return sort === "down-units"
    ? "down-share"
    : sort === "up-units"
      ? "up-share"
      : sort;
}

export function compareLines(sort: SortKey) {
  const down = sort.startsWith("down");
  const units = sort.endsWith("units");
  const score = (line: Line) => {
    const signed = down ? -line.diff : line.diff;
    if (signed <= 0) return signed === 0 ? 0 : -1;
    return units ? signed : line.share;
  };
  return (a: Line, b: Line) =>
    score(b) - score(a) ||
    Math.abs(b.diff) - Math.abs(a.diff) ||
    a.office.localeCompare(b.office) ||
    a.item.title.localeCompare(b.item.title);
}

export function countStatuses(lines: Line[]) {
  const counts = Object.fromEntries(
    Object.keys(statusLabel).map((key) => [key, 0]),
  ) as Record<Status, number>;
  for (const line of lines) counts[line.status]++;
  return counts;
}

/** "publications", "three-hour meetings", "thousand words"; null if none. */
export function unitText(item: Pick<Deliverable, "unit">) {
  if (!item.unit) return null;
  if (/^thousands of words$/i.test(item.unit)) return "thousand words";
  return unitLabel(item.unit);
}

function withUnit(text: string, unit: string | null) {
  return unit ? `${text} ${unit}` : text;
}

/** Main figure: "45 of 60 publications" or "45 → 57 publications". */
export function mainText(
  mode: Mode,
  actual: number,
  plan: number,
  unit: string | null,
) {
  return withUnit(
    mode === "delivery"
      ? `${formatQuantity(actual)} of ${formatQuantity(plan)}`
      : `${formatQuantity(actual)} → ${formatQuantity(plan)}`,
    unit,
  );
}

export function lineMain(mode: Mode, line: Line) {
  return mainText(mode, line.actual, line.plan, unitText(line.item));
}

/** Difference: "−15", "As planned", "+12 planned for 2027". */
export function diffText(mode: Mode, diff: number) {
  if (diff === 0) return mode === "delivery" ? "As planned" : "Same for 2027";
  const value = `${diff > 0 ? "+" : "−"}${formatQuantity(Math.abs(diff))}`;
  return mode === "delivery" ? value : `${value} planned for 2027`;
}

export const formatCount = new Intl.NumberFormat("en").format;

/** "1 office", "2 offices". */
export function plural(count: number, one: string, many = `${one}s`) {
  return `${formatCount(count)} ${count === 1 ? one : many}`;
}

export function percent(part: number, whole: number) {
  return whole ? `${Math.round((part / whole) * 100)}%` : "–";
}
