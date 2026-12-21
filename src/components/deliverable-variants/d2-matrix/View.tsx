"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown } from "lucide-react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { typography } from "@un-eosg/ui/typography";
import {
  areaColor,
  DisplayTitle,
  Eyebrow,
  PillToggle,
  SortMenu,
} from "@/components/look";
import { searchTerms } from "@/lib/search-text";
import type { DeliverableViewProps } from "../types";
import { formatQuantity, useDeliverables } from "../shared/data";
import {
  buildMatrix,
  groupOffices,
  type Cell,
  type Office,
  type OutputType,
} from "./model";
import { MatrixPanel, rateCoverage, type Selection } from "./Panels";
import { Loading } from "../shared/kit";
import { SearchPill } from "../shared/Sentence";
import {
  updateUrlParams,
  useUrlSearch,
} from "@/components/variants/shared/sentence";
import { Ranking } from "./Ranking";

type Mode = "volume" | "rate";
type Grouping = "topic" | "budget";

const defaultColumns = 10;
/** Width of one output-type column, in rem. */
const columnRem = 6;
const focusRing =
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue";

/** The shared Tooltip opens upward; header tips open downward so they do
 * not cover the caption above the table. Same look as the shared one. */
function HeaderTip({
  content,
  children,
}: {
  content: ReactNode;
  children: ReactElement;
}) {
  return (
    <TooltipPrimitive.Provider delayDuration={200} skipDelayDuration={100}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Content
            side="bottom"
            align="center"
            sideOffset={4}
            collisionPadding={16}
            className={`${typography.caption} z-[100] max-w-[min(250px,calc(100vw-2rem))] rounded-md border border-border bg-un-white px-3 py-1.5 text-un-black shadow-lg`}
          >
            {content}
          </TooltipPrimitive.Content>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  );
}

/** "Special political missions: Envoys … · Section 3" → the distinguishing
 * part first, the shared prefix muted below it. */
function UnitLabel({ label }: { label: string }) {
  const separator = label.indexOf(": ");
  const kind = separator > 0 ? label.slice(0, separator) : "";
  const rest = separator > 0 ? label.slice(separator + 2) : label;
  return (
    <span className="flex min-w-0 flex-col">
      <span className={`${typography.body} line-clamp-2`}>
        {rest[0].toUpperCase() + rest.slice(1)}
      </span>
      {kind && <span className={`${typography.caption} truncate`}>{kind}</span>}
    </span>
  );
}

function percent(rate: number) {
  return `${Math.round(rate * 100)}%`;
}

function wash(color: string, share: number) {
  return `color-mix(in oklab, ${color} ${share.toFixed(1)}%, white)`;
}

/** Wash in the office's area colour by the value's place in its own
 * column (log scale). */
function volumeShade(value: number, max: number, color: string) {
  if (!(value > 0) || !(max > 0)) return undefined;
  return wash(color, 5 + 45 * (Math.log1p(value) / Math.log1p(max)));
}

const below = "var(--status-below)";
const above = "var(--status-above)";

/** Warm below the plan, blue above it, stronger with the distance from
 * 100 %; the ▲/▼ marker says which way. Low coverage gets half the wash. */
function rateShade(agg: Cell["agg"]) {
  if (agg.rate === null) return undefined;
  const distance = Math.min(1, Math.abs(agg.rate - 1));
  if (distance < 0.005) return undefined;
  return wash(
    agg.rate < 1 ? below : above,
    (6 + 40 * distance) * (agg.coverage < 0.5 ? 0.5 : 1),
  );
}

function lineCount(count: number) {
  return `${count} ${count === 1 ? "output" : "outputs"}`;
}

function cellDescription(cell: Cell, type: OutputType, mode: Mode) {
  const { agg } = cell;
  if (mode === "rate")
    return agg.rate === null
      ? `${type.name}: no output reports both the 2025 plan and the result (${lineCount(agg.lines)})`
      : `${type.name}: ${percent(agg.rate)} of the 2025 plan, ${formatQuantity(agg.rateActual)} of ${formatQuantity(agg.ratePlanned)} ${type.unit}; ${rateCoverage(agg)}`;
  return agg.actualLines
    ? `${type.name}: ${formatQuantity(agg.actual)} ${type.unit} in 2025; ${agg.actualLines < agg.lines ? `sum of ${agg.actualLines} of ${agg.lines} outputs that report it` : lineCount(agg.lines)}`
    : `${type.name}: 2025 actual not reported (${lineCount(agg.lines)})`;
}

function CellValue({ cell, mode }: { cell: Cell; mode: Mode }) {
  const { agg } = cell;
  if (mode === "volume")
    return agg.actualLines ? (
      <>{formatQuantity(agg.actual)}</>
    ) : (
      <span className="text-muted-foreground">–</span>
    );
  if (agg.rate === null)
    return <span className="text-muted-foreground">–</span>;
  const marker = agg.rate > 1.005 ? "▲" : agg.rate < 0.995 ? "▼" : "";
  return (
    <span className={agg.coverage < 0.5 ? "text-muted-foreground italic" : ""}>
      {marker && (
        <span aria-hidden className="me-1 text-micro text-muted-foreground">
          {marker}
        </span>
      )}
      {percent(agg.rate)}
    </span>
  );
}

function ColumnPicker({
  types,
  selected,
  onChange,
  defaults,
  className,
}: {
  className?: string;
  types: OutputType[];
  selected: string[];
  onChange: (next: string[]) => void;
  defaults: string[];
}) {
  const changed =
    selected.length !== defaults.length ||
    selected.some((key, index) => key !== defaults[index]);
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className={`${className ?? ""} inline-flex h-11 items-center gap-1.5 rounded-full border border-un-black/12 bg-white px-4 text-sm font-medium transition-colors hover:border-un-black/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue data-[state=open]:border-un-blue`}
        >
          Columns · {selected.length} of {types.length}
          <ChevronDown aria-hidden className="size-4 opacity-60" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-un-black/5 bg-white p-2 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_8px_24px_-6px_rgb(0_0_0/0.14),0_24px_56px_-12px_rgb(0_0_0/0.16)]"
        >
          <p className={`${typography.caption} px-2 pb-2`}>
            Columns · entities that report each type
          </p>
          <ul className="max-h-80 overflow-y-auto">
            {types.map((type) => {
              const on = selected.includes(type.key);
              return (
                <li key={type.key}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() =>
                      onChange(
                        on
                          ? selected.filter((key) => key !== type.key)
                          : types
                              .map((entry) => entry.key)
                              .filter(
                                (key) =>
                                  key === type.key || selected.includes(key),
                              ),
                      )
                    }
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-start hover:bg-[#f3f4f6] ${focusRing}`}
                  >
                    <span
                      className={`flex size-[18px] shrink-0 items-center justify-center rounded-[5px] border-[1.5px] ${on ? "border-un-blue bg-un-blue text-white" : "border-un-black/20"}`}
                    >
                      {on && <Check aria-hidden className="size-3" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`${typography.body} line-clamp-2 block`}>
                        {type.name}
                      </span>
                      {type.showUnit && (
                        <span className={`${typography.caption} block`}>
                          {type.unit}
                        </span>
                      )}
                    </span>
                    <span className={`${typography.caption} tabular-nums`}>
                      {type.offices}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {changed && (
            <div className="mt-2 border-t border-border pt-2">
              <button
                type="button"
                className="h-9 rounded-full px-3 text-sm font-medium text-un-blue-text hover:bg-un-blue-tint-50 focus-visible:outline-2 focus-visible:outline-un-blue"
                onClick={() => onChange(defaults)}
              >
                Reset columns
              </button>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export default function View({ budget, context }: DeliverableViewProps) {
  const { data, failed, retry } = useDeliverables();
  const matrix = useMemo(
    () => (data ? buildMatrix(data.records, context) : null),
    [data, context],
  );
  // The office search is in the URL (`q`), like the other views' filters.
  const query = new URLSearchParams(useUrlSearch()).get("q") ?? "";
  const setQuery = (value: string) => updateUrlParams({ q: value || null });
  const deferredQuery = useDeferredValue(query);
  const [mode, setMode] = useState<Mode>("volume");
  const [grouping, setGrouping] = useState<Grouping>("topic");
  const [picked, setPicked] = useState<string[] | null>(null);
  const [sort, setSort] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const headScroll = useRef<HTMLDivElement>(null);
  const bodyScroll = useRef<HTMLDivElement>(null);
  const headBox = useRef<HTMLDivElement>(null);
  const groupRows = useRef(new Map<string, HTMLTableRowElement>());
  const [hiddenColumns, setHiddenColumns] = useState(0);
  const [currentGroup, setCurrentGroup] = useState<string | null>(null);

  const defaults = useMemo(
    () => matrix?.types.slice(0, defaultColumns).map((type) => type.key) ?? [],
    [matrix],
  );
  const columns = useMemo(() => {
    if (!matrix) return [];
    const keys = picked ?? defaults;
    return matrix.types.filter((type) => keys.includes(type.key));
  }, [matrix, picked, defaults]);

  // Column maxima over all offices, so shading does not jump while searching.
  const maxima = useMemo(() => {
    const result = new Map<string, number>();
    if (!matrix) return result;
    for (const type of columns) {
      let max = 0;
      for (const office of matrix.offices) {
        const entry = office.cells.get(type.key);
        if (entry?.agg.actualLines) max = Math.max(max, entry.agg.actual);
      }
      result.set(type.key, max);
    }
    return result;
  }, [matrix, columns]);

  const groups = useMemo(() => {
    if (!matrix) return [];
    const terms = searchTerms(deferredQuery);
    // Offices with no counted output in the shown columns are left out.
    const visible = matrix.offices.filter(
      (office) =>
        terms.every((term) => office.search.includes(term)) &&
        columns.some((type) => office.cells.has(type.key)),
    );
    const value = (office: Office) => {
      const entry = sort ? office.cells.get(sort) : undefined;
      if (!entry) return -Infinity;
      if (mode === "rate") return entry.agg.rate ?? -Infinity;
      return entry.agg.actualLines ? entry.agg.actual : -Infinity;
    };
    const ordered = visible.toSorted(
      (a, b) =>
        (sort ? value(b) - value(a) || 0 : 0) || a.label.localeCompare(b.label),
    );
    return groupOffices(ordered, grouping, matrix.topicOrder);
  }, [matrix, deferredQuery, sort, mode, grouping, columns]);

  // One vertical scroller (the page). The header is a separate sticky table
  // whose horizontal position follows the body.
  const measure = useCallback(() => {
    const body = bodyScroll.current;
    if (!body) return;
    const rem = Number.parseFloat(
      getComputedStyle(document.documentElement).fontSize,
    );
    const rest = body.scrollWidth - body.scrollLeft - body.clientWidth;
    setHiddenColumns(rest > 2 ? Math.ceil((rest - 2) / (columnRem * rem)) : 0);
  }, []);
  const sync = useCallback(
    (from: "head" | "body") => {
      const source = from === "head" ? headScroll.current : bodyScroll.current;
      const target = from === "head" ? bodyScroll.current : headScroll.current;
      if (source && target && target.scrollLeft !== source.scrollLeft)
        target.scrollLeft = source.scrollLeft;
      measure();
    },
    [measure],
  );
  useLayoutEffect(() => {
    const body = bodyScroll.current;
    if (!body) return;
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    measure();
    return () => observer.disconnect();
  }, [matrix, columns, measure]);

  // The sticky corner names the group under the header.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const bottom = headBox.current?.getBoundingClientRect().bottom ?? 0;
      let current: string | null = null;
      for (const [title, row] of groupRows.current)
        if (row.getBoundingClientRect().top < bottom) current = title;
      setCurrentGroup(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [groups]);

  if (!data || !matrix) return <Loading failed={failed} retry={retry} />;

  const shown = groups.flatMap((group) => group.offices);
  const officeTotal = matrix.offices.filter((office) => office.office).length;
  const unitTotal = matrix.offices.length - officeTotal;
  const officeCount = shown.filter((office) => office.office).length;
  const unitCount = shown.length - officeCount;
  const filtered = shown.length < matrix.offices.length;
  const selectedOffice = selection
    ? matrix.offices.find((office) => office.id === selection.office)
    : undefined;
  const selectedType =
    selection?.kind === "cell"
      ? matrix.types.find((type) => type.key === selection.type)
      : undefined;
  const selectedCell =
    selectedOffice && selectedType
      ? selectedOffice.cells.get(selectedType.key)
      : undefined;

  const tableStyle: CSSProperties = {
    width: `calc(var(--d2-first) + ${columns.length * columnRem}rem)`,
    minWidth: "100%",
  };
  const colgroup = (
    <colgroup>
      <col style={{ width: "var(--d2-first)" }} />
      {columns.map((type) => (
        <col key={type.key} style={{ width: `${columnRem}rem` }} />
      ))}
    </colgroup>
  );
  const stickyLabel = "sticky start-0 bg-white border-e border-un-black/8";
  const fade = hiddenColumns > 0 && (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 end-0 w-12 bg-linear-to-l from-white to-transparent"
    />
  );

  return (
    <section
      aria-label="Output matrix"
      className="pb-12 [--d2-first:15rem] xl:[--d2-first:17rem]"
    >
      <header className="mb-8">
        <Eyebrow>Output matrix</Eyebrow>
        <DisplayTitle
          className="mt-3 max-w-4xl"
          lead="Who delivered what"
          size="page"
          data-page-title="own"
        >
          {" "}
          in 2025: entities against the types of output they count
        </DisplayTitle>
      </header>
      <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-3">
        <SearchPill
          value={query}
          onChange={setQuery}
          placeholder="Find an entity"
          label="Search entities"
          className="sm:w-[16rem]"
        />
        <PillToggle
          label="Show"
          value={mode}
          onChange={setMode}
          options={[
            { value: "volume", label: "Delivered" },
            { value: "rate", label: "Share of plan" },
          ]}
        />
        <SortMenu
          className="max-sm:hidden"
          label="Grouping of the entities"
          lead="Grouped by"
          value={grouping}
          onChange={setGrouping}
          options={[
            { value: "topic", label: "topic" },
            { value: "budget", label: "budget part" },
          ]}
        />
        <ColumnPicker
          className="max-sm:hidden"
          types={matrix.types}
          selected={columns.map((type) => type.key)}
          onChange={setPicked}
          defaults={defaults}
        />
      </div>
      <div className="sm:hidden">
        <Ranking
          types={matrix.types}
          offices={matrix.offices.filter((office) =>
            searchTerms(deferredQuery).every((term) =>
              office.search.includes(term),
            ),
          )}
          mode={mode}
          context={context}
          onSelect={setSelection}
        />
      </div>
      <div className="hidden sm:block">
        {shown.length > 0 && (
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className={typography.caption} role="status">
              {filtered
                ? `${officeCount} of ${officeTotal} entities${unitCount ? ` and ${unitCount} other budget lines` : ""}`
                : `${officeTotal} entities and ${unitTotal} other budget lines`}
              {` · ${columns.length} of ${matrix.types.length} output types shown`}
              {mode === "volume"
                ? " · darker = more of that output type in 2025"
                : " · share of the 2025 plan · ▲ above, ▼ below · faded: fewer than half report both"}
            </p>
            {hiddenColumns > 0 && (
              <button
                type="button"
                onClick={() => {
                  const body = bodyScroll.current;
                  if (body)
                    body.scrollBy({
                      left: body.clientWidth * 0.6,
                      behavior: "smooth",
                    });
                }}
                className={`${typography.caption} shrink-0 rounded-sm text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue`}
              >
                {hiddenColumns} more{" "}
                {hiddenColumns === 1 ? "column" : "columns"} →
              </button>
            )}
          </div>
        )}

        {shown.length === 0 ? (
          <p className={`${typography.body} border-y border-border py-8`}>
            No office matches “{query}”.{" "}
            <button
              type="button"
              onClick={() => setQuery("")}
              className="rounded-sm text-un-blue-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
            >
              Clear search
            </button>
          </p>
        ) : (
          <div>
            <div
              ref={headBox}
              className="sticky z-20 bg-background"
              style={{ top: "var(--site-header-height, 0px)" }}
            >
              <div className="relative">
                <div
                  ref={headScroll}
                  onScroll={() => sync("head")}
                  className="[scrollbar-width:none] overflow-x-auto [&::-webkit-scrollbar]:hidden"
                >
                  <table
                    className="table-fixed border-separate border-spacing-0"
                    style={tableStyle}
                  >
                    {colgroup}
                    <thead>
                      <tr>
                        <th
                          scope="col"
                          className={`${stickyLabel} z-10 border-y px-3 py-2 text-start align-bottom`}
                        >
                          {currentGroup && (
                            <span
                              className={`${typography.caption} mb-1 line-clamp-2 font-normal`}
                              title={currentGroup}
                            >
                              {currentGroup}
                            </span>
                          )}
                          <span className={typography.label}>Office</span>
                        </th>
                        {columns.map((type) => {
                          const sorted = sort === type.key;
                          return (
                            <th
                              key={type.key}
                              scope="col"
                              aria-sort={sorted ? "descending" : "none"}
                              className="border-y border-border p-0 align-bottom"
                            >
                              <HeaderTip
                                content={
                                  <span className="block">
                                    <span className="block font-medium">
                                      {type.official}
                                    </span>
                                    <span className="block">
                                      {type.unit} · {type.offices} offices ·{" "}
                                      {type.total.lines.length} lines
                                    </span>
                                    <span className="block">
                                      {sorted
                                        ? "Sorted, largest first"
                                        : "Sort by this column"}
                                    </span>
                                  </span>
                                }
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSort(sorted ? null : type.key)
                                  }
                                  className={`flex h-full w-full flex-col items-end gap-0.5 px-2 py-2 text-end hover:bg-muted/60 ${focusRing}`}
                                >
                                  <span
                                    lang="en"
                                    className={`${typography.label} hyphens-auto text-foreground ${type.showUnit ? "line-clamp-3" : "line-clamp-4"}`}
                                  >
                                    {type.name}
                                    {sorted && (
                                      <ChevronDown
                                        aria-hidden
                                        className="ms-0.5 inline size-3 align-[-1px] text-un-blue-text"
                                      />
                                    )}
                                  </span>
                                  {type.showUnit && (
                                    <span
                                      className={`${typography.caption} line-clamp-2`}
                                    >
                                      {type.unit}
                                    </span>
                                  )}
                                </button>
                              </HeaderTip>
                            </th>
                          );
                        })}
                      </tr>
                      <tr>
                        <th
                          scope="row"
                          className={`${stickyLabel} z-10 border-b px-3 py-2 text-start`}
                        >
                          <span className={`${typography.body} font-semibold`}>
                            Total
                          </span>
                        </th>
                        {columns.map((type) => (
                          <td
                            key={type.key}
                            title={cellDescription(type.total, type, mode)}
                            className={`border-b border-border px-2 py-2 text-end ${typography.numeric} font-semibold`}
                          >
                            <CellValue cell={type.total} mode={mode} />
                          </td>
                        ))}
                      </tr>
                    </thead>
                  </table>
                </div>
                {fade}
              </div>
            </div>

            <div className="relative">
              <div
                ref={bodyScroll}
                onScroll={() => sync("body")}
                className="overflow-x-auto overscroll-x-contain"
              >
                <table
                  className="table-fixed border-separate border-spacing-0"
                  style={tableStyle}
                >
                  <caption className="sr-only">
                    Offices against output types,{" "}
                    {mode === "volume" ? "2025 actual" : "2025 delivery rate"}
                  </caption>
                  {colgroup}
                  {groups.map((group) => (
                    <tbody key={group.id}>
                      <tr
                        ref={(row) => {
                          if (row) groupRows.current.set(group.title, row);
                          else groupRows.current.delete(group.title);
                        }}
                      >
                        <th
                          colSpan={columns.length + 1}
                          scope="colgroup"
                          className="border-b border-un-black/8 bg-[#f7f5f1] p-0 text-start"
                        >
                          <span className="sticky start-0 flex w-fit max-w-[calc(100vw-2rem)] items-center gap-2 truncate px-3 pt-5 pb-2 text-[15px] font-semibold">
                            {grouping === "topic" && (
                              <span
                                aria-hidden
                                className="size-2.5 shrink-0 rounded-full"
                                style={{
                                  background: areaColor(
                                    group.offices[0].priority,
                                    context,
                                  ),
                                }}
                              />
                            )}
                            {group.title}
                            <span className="font-normal text-muted-foreground">
                              {" · "}
                              {group.offices.length}{" "}
                              {group.id === "other"
                                ? group.offices.length === 1
                                  ? "unit"
                                  : "units"
                                : group.offices.length === 1
                                  ? "office"
                                  : "offices"}
                            </span>
                          </span>
                        </th>
                      </tr>
                      {group.offices.map((office) => (
                        <tr key={office.id} className="group/row">
                          <th
                            scope="row"
                            className={`${stickyLabel} z-10 border-b p-0 text-start font-normal`}
                          >
                            <button
                              type="button"
                              title={`${office.name} · all outputs`}
                              onClick={() =>
                                setSelection({
                                  kind: "office",
                                  office: office.id,
                                })
                              }
                              className={`flex w-full flex-col px-3 py-1.5 text-start group-hover/row:bg-muted/60 ${focusRing} ${selection?.office === office.id && selection.kind === "office" ? "bg-un-blue-surface" : ""}`}
                            >
                              {office.office ? (
                                <>
                                  <span
                                    className="max-w-full text-[15px] leading-snug font-bold"
                                    style={{
                                      color: `color-mix(in oklab, ${areaColor(office.priority, context)} 78%, black)`,
                                    }}
                                  >
                                    {office.label}
                                  </span>
                                  {office.shortName !== office.label && (
                                    <span className="line-clamp-2 max-w-full min-w-0 text-[13px] leading-snug text-muted-foreground">
                                      {office.shortName}
                                    </span>
                                  )}
                                </>
                              ) : (
                                <UnitLabel label={office.label} />
                              )}
                            </button>
                          </th>
                          {columns.map((type) => {
                            const entry = office.cells.get(type.key);
                            if (!entry)
                              return (
                                <td
                                  key={type.key}
                                  className="border-b border-border group-hover/row:bg-muted/30"
                                />
                              );
                            const active =
                              selection?.kind === "cell" &&
                              selection.office === office.id &&
                              selection.type === type.key;
                            const description = cellDescription(
                              entry,
                              type,
                              mode,
                            );
                            return (
                              <td
                                key={type.key}
                                className="border-b border-border p-0"
                                style={{
                                  background:
                                    mode === "volume"
                                      ? volumeShade(
                                          entry.agg.actual,
                                          maxima.get(type.key) ?? 0,
                                          areaColor(office.priority, context),
                                        )
                                      : rateShade(entry.agg),
                                }}
                              >
                                <button
                                  type="button"
                                  title={description}
                                  aria-label={`${office.label}, ${description}`}
                                  onClick={() =>
                                    setSelection({
                                      kind: "cell",
                                      office: office.id,
                                      type: type.key,
                                    })
                                  }
                                  className={`block h-full w-full px-2 py-2 text-end ${typography.numeric} hover:outline-1 hover:-outline-offset-1 hover:outline-foreground/40 ${focusRing} ${active ? "outline-2 -outline-offset-2 outline-un-blue" : ""}`}
                                >
                                  <CellValue cell={entry} mode={mode} />
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  ))}
                </table>
              </div>
              {fade}
            </div>
          </div>
        )}
      </div>

      <MatrixPanel
        office={selectedOffice}
        type={selectedType}
        cell={selectedCell}
        budget={budget}
        context={context}
        onSelect={setSelection}
      />
    </section>
  );
}
