"use client";

import { useState, type CSSProperties } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { SearchInput } from "@un-eosg/ui/components/search-input";
import { typography } from "@un-eosg/ui/typography";
import {
  countStatuses,
  diffText,
  formatCount,
  lineMain,
  percent,
  plural,
  statusLabel,
  statusOrder,
  unitText,
  type Line,
  type Mode,
  type Status,
} from "./lines";

export const focusRing =
  "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue";

/** Plan (hollow grey ring) and 2025 actual (filled black dot) on the row's
 * own scale, 0 to the larger of the two. */
export function DotPlot({
  plan,
  actual,
  width = 112,
}: {
  plan: number;
  actual: number;
  width?: number;
}) {
  const height = 16;
  const pad = 6;
  const max = Math.max(plan, actual) || 1;
  const x = (value: number) => pad + (value / max) * (width - 2 * pad);
  const y = height / 2;
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="block shrink-0 overflow-visible"
    >
      <line
        x1={pad}
        x2={width - pad}
        y1={y}
        y2={y}
        className="stroke-border"
        strokeWidth={1}
      />
      <line
        x1={x(plan)}
        x2={x(actual)}
        y1={y}
        y2={y}
        className="stroke-neutral-control"
        strokeWidth={1.5}
      />
      <circle
        cx={x(plan)}
        cy={y}
        r={5}
        className="fill-background stroke-neutral-control"
        strokeWidth={1.5}
      />
      <circle cx={x(actual)} cy={y} r={3.5} className="fill-foreground" />
    </svg>
  );
}

/** Small visible key for the dot plot. */
export function DotKey({ mode }: { mode: Mode }) {
  return (
    <span
      className={`${typography.caption} inline-flex items-center gap-3`}
      aria-hidden="true"
    >
      <span className="inline-flex items-center gap-1">
        <span className="inline-block size-2 rounded-full bg-foreground" />
        2025 actual
      </span>
      <span className="inline-flex items-center gap-1">
        <span className="inline-block size-2.5 rounded-full border-[1.5px] border-neutral-control" />
        {mode === "delivery" ? "2025 plan" : "2027 plan"}
      </span>
    </span>
  );
}

const segmentClass: Record<Status, string> = {
  none: "text-un-white",
  less: "bg-neutral-control text-un-black",
  equal: "bg-foreground text-background",
  more: "bg-neutral-border text-un-black",
  down: "bg-neutral-control text-un-black",
  same: "bg-foreground text-background",
  up: "bg-neutral-border text-un-black",
};

/** Not delivered: darkest grey with hatching, so it never reads as a shade
 * of "as planned". */
const segmentStyle: Partial<Record<Status, CSSProperties>> = {
  none: {
    backgroundImage:
      "repeating-linear-gradient(45deg, var(--color-neutral-text) 0 3px, var(--color-un-black) 3px 5px)",
  },
};

/** One stacked bar of the outcomes; each segment and legend entry filters
 * the list. */
export function SummaryStrip({
  mode,
  lines,
  show,
  onShow,
}: {
  mode: Mode;
  lines: Line[];
  show: Status | "all";
  onShow: (value: Status | "all") => void;
}) {
  const counts = countStatuses(lines);
  const total = lines.length;
  const order = statusOrder[mode];
  const toggle = (status: Status) => onShow(show === status ? "all" : status);
  const headline =
    mode === "delivery"
      ? `${percent(counts.equal + counts.more, total)} of lines delivered as planned or more`
      : `${percent(counts.down, total)} of lines plan less for 2027 than delivered in 2025`;
  return (
    <section aria-labelledby="d4-summary" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="d4-summary" className={typography.subTitle}>
          {mode === "delivery"
            ? "Planned against delivered in 2025"
            : "Delivered in 2025 against the plan for 2027"}{" "}
          · {formatCount(total)} lines
        </h2>
        {total > 0 && <p className={typography.meta}>{headline}</p>}
      </div>
      {total > 0 && (
        <div className="flex h-8 w-full gap-px overflow-hidden rounded-sm">
          {order.map((status) => {
            const count = counts[status];
            if (!count) return null;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={show === status}
                aria-label={`${statusLabel[status]}: ${plural(count, "line")}`}
                title={`${statusLabel[status]}: ${plural(count, "line")}`}
                onClick={() => toggle(status)}
                style={{
                  flexGrow: count,
                  minWidth: 6,
                  ...segmentStyle[status],
                }}
                className={`${segmentClass[status]} ${focusRing} relative basis-0 cursor-pointer text-start transition-opacity ${
                  show !== "all" && show !== status ? "opacity-30" : ""
                } focus-visible:-outline-offset-2`}
              >
                {count / total > 0.07 && (
                  <span
                    className={`${typography.label} absolute inset-y-0 start-2 flex items-center tabular-nums`}
                  >
                    {formatCount(count)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      <ul className={`flex flex-wrap gap-x-5 gap-y-1 ${total ? "" : "hidden"}`}>
        {order.map((status) => (
          <li key={status}>
            <button
              type="button"
              aria-pressed={show === status}
              onClick={() => toggle(status)}
              disabled={!counts[status]}
              className={`${typography.meta} ${focusRing} inline-flex cursor-pointer items-center gap-1.5 rounded-sm disabled:cursor-default ${
                show === status
                  ? "font-medium text-foreground underline underline-offset-4"
                  : "hover:text-foreground"
              }`}
            >
              <span
                aria-hidden="true"
                style={segmentStyle[status]}
                className={`${segmentClass[status]} inline-block size-2.5 rounded-xs`}
              />
              <span>
                <span className="tabular-nums">
                  {formatCount(counts[status])}
                </span>{" "}
                {statusLabel[status].toLowerCase()}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className={typography.caption}>
        {mode === "delivery"
          ? "Only lines that report both a 2025 plan and a 2025 actual. Notes in the source may explain differences."
          : "Only lines that report both a 2025 actual and a 2027 plan."}
      </p>
    </section>
  );
}

/** One numerical line: title, office · output type, dot plot, figures. */
export function LineRow({
  mode,
  line,
  onOpen,
  showOffice = true,
}: {
  mode: Mode;
  line: Line;
  onOpen: (line: Line) => void;
  showOffice?: boolean;
}) {
  const { item } = line;
  const unit = unitText(item);
  const meta = [
    showOffice ? line.office : null,
    line.type ?? "No standard output type",
  ].filter(Boolean);
  return (
    <li className="border-b border-border last:border-b-0">
      <button
        type="button"
        onClick={() => onOpen(line)}
        aria-label={`${item.title}. ${line.office}. ${lineMain(mode, line)}${
          mode === "delivery" ? " in 2025" : ""
        }, ${diffText(mode, line.diff)}.`}
        className={`${focusRing} grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 text-start hover:bg-muted/50 focus-visible:-outline-offset-2 sm:grid-cols-[minmax(0,1fr)_7rem_15rem_1rem] sm:px-2`}
      >
        <span className="min-w-0">
          <span
            title={item.title}
            className={`${typography.body} line-clamp-2 text-foreground sm:line-clamp-1 sm:block sm:truncate`}
          >
            {item.title}
          </span>
          <span
            className={`${typography.caption} block truncate`}
            title={meta.join(" · ")}
          >
            {meta.join(" · ")}
          </span>
        </span>
        <ChevronRight
          aria-hidden="true"
          className="size-4 self-start text-muted-foreground sm:order-last sm:self-center"
        />
        <span className="col-span-2 flex items-center gap-4 sm:contents">
          <DotPlot plan={line.plan} actual={line.actual} />
          <span className="min-w-0 sm:text-end sm:whitespace-nowrap">
            <span className={`${typography.numeric} block text-foreground`}>
              {lineMain(mode, line)}
            </span>
            <span className={`${typography.caption} block tabular-nums`}>
              {diffText(mode, line.diff)}
              {!unit && " · unit not stated"}
            </span>
          </span>
        </span>
      </button>
    </li>
  );
}

export type FilterOption = {
  value: string;
  label: string;
  count: number;
  /** Shown after a divider, e.g. budget units after offices. */
  group?: string;
};

/** Filter list in a popover that always opens downward; labels wrap. */
export function Filter({
  label,
  options,
  selected,
  onChange,
  single = false,
  search = false,
}: {
  label: string;
  options: FilterOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  single?: boolean;
  search?: boolean;
}) {
  const [term, setTerm] = useState("");
  const visible = term
    ? options.filter((option) =>
        option.label.toLowerCase().includes(term.toLowerCase()),
      )
    : options;
  const toggle = (value: string) =>
    onChange(
      single
        ? selected.includes(value)
          ? []
          : [value]
        : selected.includes(value)
          ? selected.filter((entry) => entry !== value)
          : [...selected, value],
    );
  const chosen =
    single && selected.length
      ? options.find((option) => option.value === selected[0])?.label
      : null;
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={`${focusRing} ${typography.label} inline-flex h-8 max-w-full cursor-pointer items-center gap-1.5 rounded-md border px-3 any-pointer-coarse:min-h-11 ${
            selected.length
              ? "border-un-blue bg-un-blue-surface text-foreground"
              : "border-border bg-secondary text-foreground hover:bg-secondary/80"
          }`}
        >
          <span className="truncate">
            {chosen ?? label}
            {!single && selected.length > 0 && ` (${selected.length})`}
          </span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="start"
          sideOffset={6}
          avoidCollisions={false}
          aria-label={label}
          className="z-50 flex max-h-[min(24rem,var(--radix-popover-content-available-height))] w-[min(22rem,calc(100vw-2rem))] flex-col rounded-md border border-border bg-background p-2 shadow-md"
        >
          {search && (
            <div className="mb-2 shrink-0">
              <SearchInput
                aria-label={`Search ${label.toLowerCase()}`}
                placeholder={`Search ${label.toLowerCase()}`}
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                showClear
                onClear={() => setTerm("")}
                variant="bordered"
              />
            </div>
          )}
          <ul
            className="min-h-0 overflow-y-auto"
            role="listbox"
            aria-multiselectable={!single}
            aria-label={label}
          >
            {visible.map((option, index) => {
              const isSelected = selected.includes(option.value);
              const divider =
                option.group && visible[index - 1]?.group !== option.group;
              return (
                <li key={option.value}>
                  {divider && (
                    <p
                      className={`${typography.tableHeader} mt-2 border-t border-border px-2 pt-3 pb-1`}
                    >
                      {option.group}
                    </p>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => toggle(option.value)}
                    className={`${focusRing} flex w-full cursor-pointer items-start gap-2 rounded-sm px-2 py-1.5 text-start hover:bg-muted focus-visible:-outline-offset-2 ${
                      isSelected ? "bg-un-blue-surface" : ""
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex size-4 shrink-0 items-center justify-center border ${
                        single ? "rounded-full" : "rounded-sm"
                      } ${
                        isSelected
                          ? "border-un-blue bg-un-blue-text text-un-white"
                          : "border-input"
                      }`}
                    >
                      {isSelected && <Check className="size-3" />}
                    </span>
                    <span className={`${typography.body} min-w-0 flex-1`}>
                      {option.label}
                    </span>
                    <span
                      className={`${typography.caption} mt-0.5 shrink-0 tabular-nums`}
                    >
                      {formatCount(option.count)}
                    </span>
                  </button>
                </li>
              );
            })}
            {visible.length === 0 && (
              <li className={`${typography.caption} px-2 py-3`}>No matches.</li>
            )}
          </ul>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className={`${typography.meta} ${focusRing} mt-2 shrink-0 cursor-pointer self-start rounded-sm px-2 py-1 text-foreground underline underline-offset-2`}
            >
              Clear
            </button>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
