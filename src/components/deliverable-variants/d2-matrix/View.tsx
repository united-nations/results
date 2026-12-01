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
import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@un-eosg/ui/components/button";
import { SearchInput } from "@un-eosg/ui/components/search-input";
import { SegmentedControl } from "@un-eosg/ui/components/segmented-control";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { typography } from "@un-eosg/ui/typography";
import { SidecarContent } from "@/components/SidecarContent";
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
import { CellPanelBody, OfficePanelBody, rateCoverage } from "./Panels";

type Mode = "volume" | "rate";
type Grouping = "topic" | "budget";
type Selection =
  | { kind: "cell"; office: string; type: string }
  | { kind: "office"; office: string }
  | null;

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

function grey(share: number) {
  return `color-mix(in srgb, var(--color-neutral-control) ${share.toFixed(1)}%, transparent)`;
}

/** Grey wash by the value's place in its own column (log scale). */
function volumeShade(value: number, max: number) {
  if (!(value > 0) || !(max > 0)) return undefined;
  return grey(4 + 36 * (Math.log1p(value) / Math.log1p(max)));
}

/** Grey wash by the distance from 100%, either way; the ▲/▼ marker says
 * which way. Low coverage gets half the wash. */
function rateShade(agg: Cell["agg"]) {
  if (agg.rate === null) return undefined;
  const distance = Math.min(1, Math.abs(agg.rate - 1));
  if (distance < 0.005) return undefined;
  return grey((4 + 32 * distance) * (agg.coverage < 0.5 ? 0.5 : 1));
}

function lineCount(count: number) {
  return `${count} ${count === 1 ? "line" : "lines"}`;
}

function cellDescription(cell: Cell, type: OutputType, mode: Mode) {
  const { agg } = cell;
  if (mode === "rate")
    return agg.rate === null
      ? `${type.name}: no line reports both the 2025 plan and the actual (${lineCount(agg.lines)})`
      : `${type.name}: ${percent(agg.rate)} of the 2025 plan, ${formatQuantity(agg.rateActual)} of ${formatQuantity(agg.ratePlanned)} ${type.unit}; ${rateCoverage(agg)}`;
  return agg.actualLines
    ? `${type.name}: ${formatQuantity(agg.actual)} ${type.unit} in 2025; ${agg.actualLines < agg.lines ? `sum of ${agg.actualLines} of ${agg.lines} lines that report it` : lineCount(agg.lines)}`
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
}: {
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
        <Button
          variant="outline"
          size="sm"
          className={`h-9 border-border text-foreground focus-visible:outline-2 focus-visible:outline-un-blue focus-visible:outline-solid any-pointer-coarse:min-h-11`}
        >
          More output types
          <ChevronDown aria-hidden className="opacity-60" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="z-50 w-[min(24rem,calc(100vw-2rem))] rounded-md border border-border bg-popover p-2 shadow-md"
        >
          <p className={`${typography.caption} px-2 pb-2`}>
            Columns · offices that report each type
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
                    className={`flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-start hover:bg-muted ${focusRing}`}
                  >
                    <span
                      className={`flex size-4 shrink-0 items-center justify-center rounded-sm border ${on ? "border-foreground bg-foreground text-background" : "border-input"}`}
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
              <Button
                variant="ghost"
                size="sm"
                className="focus-visible:outline-2 focus-visible:outline-un-blue focus-visible:outline-solid"
                onClick={() => onChange(defaults)}
              >
                Reset columns
              </Button>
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
  const [query, setQuery] = useState("");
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
    const visible = matrix.offices.filter((office) =>
      terms.every((term) => office.search.includes(term)),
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
  }, [matrix, deferredQuery, sort, mode, grouping]);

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

  if (!data || !matrix)
    return (
      <div className="py-8">
        <p className={typography.body} role={failed ? "alert" : "status"}>
          {failed
            ? "Deliverables could not be loaded."
            : "Loading deliverables…"}
        </p>
        {failed && (
          <Button
            className="mt-3 focus-visible:outline-2 focus-visible:outline-un-blue focus-visible:outline-solid"
            onClick={retry}
          >
            Try again
          </Button>
        )}
      </div>
    );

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
  const stickyLabel = "sticky start-0 bg-background border-e border-border";
  const fade = hiddenColumns > 0 && (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 end-0 w-10 bg-linear-to-l from-background to-transparent"
    />
  );

  return (
    <section
      aria-label="Output matrix"
      className="pb-12 [--d2-first:8rem] sm:[--d2-first:14rem]"
    >
      <div className="my-5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="w-full min-w-0 sm:w-auto sm:min-w-[min(100%,16rem)] sm:flex-1">
          <SearchInput
            variant="border-bottom"
            aria-label="Search offices"
            placeholder="Search offices…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            showClear
            onClear={() => setQuery("")}
          />
        </div>
        <SegmentedControl
          label="Show"
          value={mode}
          onValueChange={(value) => setMode(value as Mode)}
          options={[
            { value: "volume", label: "Volume" },
            { value: "rate", label: "Delivery rate" },
          ]}
        />
        <SegmentedControl
          label="Group by"
          value={grouping}
          onValueChange={(value) => setGrouping(value as Grouping)}
          options={[
            { value: "topic", label: "Topic" },
            { value: "budget", label: "Budget" },
          ]}
        />
        <ColumnPicker
          types={matrix.types}
          selected={columns.map((type) => type.key)}
          onChange={setPicked}
          defaults={defaults}
        />
      </div>
      {shown.length > 0 && (
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className={typography.caption} role="status">
            {filtered
              ? `${officeCount} of ${officeTotal} offices${unitCount ? ` · ${unitCount} other budget units` : ""}`
              : `${officeTotal} offices · ${unitTotal} other budget units`}
            {mode === "volume"
              ? " · 2025 actual, added up only within one output type and unit"
              : " · 2025 actual as a share of the 2025 plan, only lines that report both · ▲ above plan, ▼ below · italic: fewer than half the lines report both"}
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
              {hiddenColumns} more {hiddenColumns === 1 ? "column" : "columns"}{" "}
              →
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
                        className="border-b border-border bg-muted p-0 text-start"
                      >
                        <span
                          className={`${typography.label} sticky start-0 block w-fit max-w-[calc(100vw-2rem)] truncate px-3 py-2`}
                        >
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
                            className={`flex w-full flex-col px-3 py-2 text-start group-hover/row:bg-muted/60 sm:flex-row sm:items-baseline sm:gap-2 ${focusRing} ${selection?.office === office.id && selection.kind === "office" ? "bg-un-blue-surface" : ""}`}
                          >
                            {office.office ? (
                              <>
                                <span
                                  className={`${typography.body} max-w-full shrink-0 truncate font-semibold`}
                                >
                                  {office.label}
                                </span>
                                {office.shortName !== office.label && (
                                  <span
                                    className={`${typography.caption} max-w-full min-w-0 truncate`}
                                  >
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

      <Dialog.Root
        open={Boolean(selectedOffice)}
        onOpenChange={(open) => !open && setSelection(null)}
      >
        {selectedOffice && (
          <SidecarContent
            key={
              selection?.kind + (selectedType?.key ?? "") + selectedOffice.id
            }
            title={selectedType ? selectedType.name : selectedOffice.shortName}
            eyebrow={
              selectedType
                ? selectedOffice.office
                  ? `${selectedOffice.label} · ${selectedOffice.shortName}`
                  : selectedOffice.label
                : selectedOffice.office
                  ? selectedOffice.label !== selectedOffice.shortName
                    ? `${selectedOffice.label} · ${selectedOffice.topic}`
                    : selectedOffice.topic
                  : "Other budget unit"
            }
            closeLabel="Close"
            onClose={() => setSelection(null)}
          >
            {selectedType && selectedCell ? (
              <CellPanelBody
                office={selectedOffice}
                type={selectedType}
                cell={selectedCell}
                onOffice={() =>
                  setSelection({ kind: "office", office: selectedOffice.id })
                }
              />
            ) : (
              <OfficePanelBody
                office={selectedOffice}
                types={matrix.types}
                budget={budget}
                onType={(key) =>
                  setSelection({
                    kind: "cell",
                    office: selectedOffice.id,
                    type: key,
                  })
                }
              />
            )}
          </SidecarContent>
        )}
      </Dialog.Root>
    </section>
  );
}
