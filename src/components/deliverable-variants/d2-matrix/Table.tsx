"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import { ArrowLeft, ChevronDown, ChevronRight } from "lucide-react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { typography } from "@un-eosg/ui/typography";
import { areaColor } from "@/components/look";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { categoryBlurbs } from "../shared/categories";
import { formatQuantity, narrativeBody } from "../shared/data";
import { capitalize, plural } from "../shared/kit";
import {
  wordsCell,
  type Category,
  type Cell,
  type Column,
  type Group,
  type Grouping,
  type Office,
  type OutputType,
} from "./model";
import { rateCoverage, type Selection } from "./Panels";

export type Mode = "volume" | "rate";
type WordsColumn = Extract<Column, { kind: "words" }>;

/** Width of the columns, in rem: in the overview all of them fit in the
 * page; a zoomed text column has room for an excerpt. */
const widths = {
  overview: { first: 15, counted: 5.75, rare: 0, words: 7.5 },
  zoom: { first: 17, counted: 6, rare: 13.25, words: 12.25 },
};
/** Type names in one cell of the overview; then "+2". */
const namesShown = 3;

const focusRing =
  "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue";
/** The vertical rule at the start of a category. */
const groupRule = "border-s border-s-un-black/12";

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
  return `${count} ${count === 1 ? "deliverable" : "deliverables"}`;
}

function cellDescription(cell: Cell, type: OutputType, mode: Mode) {
  const { agg } = cell;
  if (mode === "rate")
    return agg.rate === null
      ? `${type.name}: no deliverable reports both the 2025 plan and the result (${lineCount(agg.lines)})`
      : `${type.name}: ${percent(agg.rate)} of the 2025 plan, ${formatQuantity(agg.rateActual)} of ${formatQuantity(agg.ratePlanned)} ${type.unit}; ${rateCoverage(agg)}`;
  return agg.actualLines
    ? `${type.name}: ${formatQuantity(agg.actual)} ${type.unit} in 2025; ${agg.actualLines < agg.lines ? `sum of ${agg.actualLines} of ${agg.lines} deliverables that report it` : lineCount(agg.lines)}`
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

/** A cell of a column in words. Overview: the names of the types that the
 * entity lists (no number: the count of the texts follows the count of
 * its subprogrammes, not the work). Zoomed in: the start of the text. */
function WordsValue({
  office,
  column,
  zoomed,
}: {
  office: Office;
  column: WordsColumn;
  zoomed: boolean;
}) {
  const entries = wordsCell(office, column);
  if (!zoomed) {
    const names = entries.map((entry, index) =>
      index ? entry.type.name.toLowerCase() : entry.type.name,
    );
    const rest = names.length - namesShown;
    return (
      <span className="block text-[12.5px] leading-snug text-foreground/80">
        {names.slice(0, namesShown).join(", ")}
        {rest > 0 && ` +${rest}`}
      </span>
    );
  }
  const shown = entries.slice(0, 2);
  return (
    <span className="flex flex-col gap-1.5 text-[13px] leading-snug">
      {shown.map(({ type, rows }) => (
        <span key={type.key} className="block">
          <span className={shown.length > 1 ? "line-clamp-2" : "line-clamp-4"}>
            {column.types.length > 1 && (
              <b className="font-semibold">{type.name}: </b>
            )}
            {capitalize(narrativeBody(rows[0]))}
          </span>
          {rows.length > 1 && (
            <span className="text-muted-foreground">
              +{plural(rows.length - 1, "more text", "more texts")}
            </span>
          )}
        </span>
      ))}
      {entries.length > shown.length && (
        <span className="text-muted-foreground">
          +{plural(entries.length - shown.length, "more type", "more types")}
        </span>
      )}
    </span>
  );
}

/** Columns side by side that belong to one category. */
function columnGroups(columns: Column[], categories: Category[]) {
  return categories.flatMap((category) => {
    const own = columns.filter((column) => column.category === category.code);
    return own.length ? [{ category, columns: own }] : [];
  });
}

/** The table: entities in rows, types of deliverables in columns, under a
 * band with the five categories. In the overview each category in the band
 * is a button that zooms in on it (`onFocus`). */
export function MatrixTable({
  groups,
  columns,
  categories,
  focus,
  mode,
  grouping,
  sort,
  onSort,
  onFocus,
  maxima,
  context,
  selection,
  onSelect,
  caption,
}: {
  groups: Group[];
  columns: Column[];
  categories: Category[];
  focus: Category | null;
  mode: Mode;
  grouping: Grouping;
  sort: string | null;
  onSort: (key: string | null) => void;
  onFocus: (category: Category | null) => void;
  maxima: Map<string, number>;
  context: SecretariatContext;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  /** The line above the table (counts, legend). */
  caption: string;
}) {
  const headScroll = useRef<HTMLDivElement>(null);
  const bodyScroll = useRef<HTMLDivElement>(null);
  const headBox = useRef<HTMLDivElement>(null);
  const groupRows = useRef(new Map<string, HTMLTableRowElement>());
  const [hiddenColumns, setHiddenColumns] = useState(0);
  const [currentGroup, setCurrentGroup] = useState<string | null>(null);
  const width = focus ? widths.zoom : widths.overview;
  const bands = columnGroups(columns, categories);
  const starts = new Set(bands.map((band) => band.columns[0].key));
  const rule = (column: Column) => (starts.has(column.key) ? groupRule : "");

  // One vertical scroller (the page). The header is a separate sticky table
  // whose horizontal position follows the body.
  const measure = useCallback(() => {
    const body = bodyScroll.current;
    if (!body) return;
    const edge = body.getBoundingClientRect().right;
    setHiddenColumns(
      [...body.querySelectorAll("thead th[data-column]")].filter(
        (cell) => cell.getBoundingClientRect().right > edge + 2,
      ).length,
    );
  }, []);
  const sync = (from: "head" | "body") => {
    const source = from === "head" ? headScroll.current : bodyScroll.current;
    const target = from === "head" ? bodyScroll.current : headScroll.current;
    if (source && target && target.scrollLeft !== source.scrollLeft)
      target.scrollLeft = source.scrollLeft;
    measure();
  };
  useLayoutEffect(() => {
    const body = bodyScroll.current;
    if (!body) return;
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    measure();
    return () => observer.disconnect();
  }, [columns, measure]);
  // Another category starts at its first column.
  useLayoutEffect(() => {
    if (bodyScroll.current) bodyScroll.current.scrollLeft = 0;
  }, [focus]);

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

  const total = columns.reduce(
    (sum, column) => sum + width[column.kind],
    width.first,
  );
  const tableStyle: CSSProperties = { width: `${total}rem`, minWidth: "100%" };
  const colgroup = (
    <colgroup>
      <col style={{ width: `${width.first}rem` }} />
      {columns.map((column) => (
        <col key={column.key} style={{ width: `${width[column.kind]}rem` }} />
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
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className={typography.caption}>{caption}</p>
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
            {plural(hiddenColumns, "more column")} →
          </button>
        )}
      </div>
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
              aria-label="Categories and columns of the table below: zoom in and sort"
              className="table-fixed border-separate border-spacing-0"
              style={tableStyle}
            >
              {colgroup}
              <thead>
                <tr>
                  <td
                    className={`${stickyLabel} z-10 border-t p-0 align-bottom`}
                  >
                    {focus && (
                      <button
                        type="button"
                        onClick={() => onFocus(null)}
                        className={`flex w-full items-center gap-1.5 px-3 py-2.5 text-start text-sm font-medium text-un-blue-text hover:underline ${focusRing}`}
                      >
                        <ArrowLeft aria-hidden className="size-4 shrink-0" />
                        All categories
                      </button>
                    )}
                  </td>
                  {bands.map(({ category, columns: own }) => (
                    <th
                      key={category.code}
                      scope="colgroup"
                      colSpan={own.length}
                      className={`${groupRule} border-t border-t-border p-0 text-start align-top`}
                    >
                      <CategoryHead
                        category={category}
                        shown={own.length}
                        onFocus={focus ? undefined : () => onFocus(category)}
                      />
                    </th>
                  ))}
                </tr>
                <tr>
                  <th
                    scope="col"
                    className={`${stickyLabel} z-10 border-b px-3 py-2 text-start align-bottom`}
                  >
                    {currentGroup && (
                      <span
                        className={`${typography.caption} mb-1 line-clamp-2 font-normal`}
                        title={currentGroup}
                      >
                        {currentGroup}
                      </span>
                    )}
                    <span className={typography.label}>Entity</span>
                  </th>
                  {columns.map((column) =>
                    column.kind === "counted" ? (
                      <CountedHead
                        key={column.key}
                        type={column.type}
                        sorted={sort === column.type.key}
                        grouped={grouping !== "none"}
                        onSort={onSort}
                        className={rule(column)}
                      />
                    ) : (
                      <th
                        key={column.key}
                        scope="col"
                        className={`${rule(column)} border-b border-b-border px-2 py-2 text-start align-bottom`}
                      >
                        {focus ? (
                          <span
                            className={`${typography.label} block text-foreground`}
                            title={column.types
                              .map((type) => type.official)
                              .join("\n")}
                          >
                            {column.kind === "rare"
                              ? "Other types"
                              : column.title}
                          </span>
                        ) : (
                          <span className={`${typography.caption} font-normal`}>
                            in words
                          </span>
                        )}
                      </th>
                    ),
                  )}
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
          className="relative overflow-x-auto overscroll-x-contain"
        >
          <table
            className="table-fixed border-separate border-spacing-0"
            style={tableStyle}
          >
            <caption className="sr-only">
              Entities against types of deliverables
              {focus && `: ${focus.title}`}
            </caption>
            {colgroup}
            {/* The visible header is a table of its own: this one names the
                columns for screen readers, and `measure` reads it. */}
            <thead>
              <tr>
                <th scope="col" className="h-0 p-0">
                  <span className="sr-only">Entity</span>
                </th>
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    data-column
                    aria-sort={sort === column.key ? "descending" : undefined}
                    className="h-0 p-0"
                  >
                    <span className="sr-only">
                      {column.kind === "counted"
                        ? column.type.name
                        : column.kind === "rare"
                          ? "Other types"
                          : column.title}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th
                  scope="row"
                  className={`${stickyLabel} z-10 border-b px-3 py-2 text-start`}
                >
                  <span className={`${typography.body} font-semibold`}>
                    All entities
                  </span>
                </th>
                {columns.map((column) =>
                  column.kind === "counted" ? (
                    <td
                      key={column.key}
                      title={cellDescription(
                        column.type.total,
                        column.type,
                        mode,
                      )}
                      className={`${rule(column)} border-b border-b-border px-2 py-2 text-end ${typography.numeric} font-semibold`}
                    >
                      <CellValue cell={column.type.total} mode={mode} />
                    </td>
                  ) : (
                    <td
                      key={column.key}
                      className={`${rule(column)} border-b border-b-border px-2 py-2 text-[12.5px] text-muted-foreground`}
                    >
                      {column.kind === "rare"
                        ? plural(column.types.length, "type")
                        : plural(column.offices, "entity", "entities")}
                    </td>
                  ),
                )}
              </tr>
            </tbody>
            {groups.map((group) => (
              <tbody key={group.id}>
                {grouping !== "none" && (
                  <tr
                    ref={(row) => {
                      if (row) groupRows.current.set(group.title, row);
                      else groupRows.current.delete(group.title);
                    }}
                  >
                    <th
                      colSpan={columns.length + 1}
                      scope="rowgroup"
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
                          {group.id === "other"
                            ? plural(group.offices.length, "budget line")
                            : plural(
                                group.offices.length,
                                "entity",
                                "entities",
                              )}
                        </span>
                      </span>
                    </th>
                  </tr>
                )}
                {group.offices.map((office) => (
                  <tr key={office.id} className="group/row">
                    <OfficeHead
                      office={office}
                      context={context}
                      className={stickyLabel}
                      // Beside texts of several lines the name stands at
                      // their first line.
                      atTop={columns.every((column) => column.kind === "words")}
                      active={
                        selection?.kind === "office" &&
                        selection.office === office.id
                      }
                      onOpen={() =>
                        onSelect({ kind: "office", office: office.id })
                      }
                    />
                    {columns.map((column) => (
                      <MatrixCell
                        key={column.key}
                        office={office}
                        column={column}
                        className={rule(column)}
                        zoomed={focus !== null}
                        mode={mode}
                        max={maxima.get(column.key) ?? 0}
                        context={context}
                        selection={selection}
                        onSelect={onSelect}
                      />
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
        {fade}
      </div>
    </div>
  );
}

/** A category in the band: its name, and in the overview a button to zoom
 * in, with the count of the types that wait there. */
function CategoryHead({
  category,
  shown,
  onFocus,
}: {
  category: Category;
  shown: number;
  onFocus?: () => void;
}) {
  if (!onFocus)
    return (
      <span className="block px-2 py-2.5">
        <span className="text-[15px] leading-snug font-semibold">
          {category.title}
        </span>
        <span className="ms-2 text-[13px] font-normal text-muted-foreground">
          {categoryBlurbs[category.code]}
        </span>
      </span>
    );
  const more = category.counted.length - shown;
  return (
    <button
      type="button"
      onClick={onFocus}
      className={`group/band flex h-full w-full flex-col items-start gap-0.5 px-2 py-2.5 text-start hover:bg-muted/60 ${focusRing}`}
    >
      <span className="text-[14px] leading-snug font-semibold">
        {category.title}
      </span>
      <span className="inline-flex items-center gap-0.5 text-[12.5px] font-medium text-un-blue-text group-hover/band:underline">
        {category.words.length
          ? plural(category.words.length, "type")
          : `${more} more ${more === 1 ? "type" : "types"}`}
        <ChevronRight aria-hidden className="size-3.5" />
      </span>
    </button>
  );
}

function CountedHead({
  type,
  sorted,
  grouped,
  onSort,
  className,
}: {
  type: OutputType;
  sorted: boolean;
  /** The rows stand in groups: a sort orders each of them. */
  grouped: boolean;
  onSort: (key: string | null) => void;
  className: string;
}) {
  return (
    <th
      scope="col"
      aria-sort={sorted ? "descending" : "none"}
      className={`${className} border-b border-b-border p-0 align-bottom`}
    >
      <HeaderTip
        content={
          <span className="block">
            <span className="block font-medium">{type.official}</span>
            <span className="block">
              {type.unit} · {plural(type.offices, "entity", "entities")} ·{" "}
              {plural(type.total.lines.length, "deliverable")}
            </span>
            <span className="block">
              {sorted
                ? grouped
                  ? "Sorted in each group, largest first"
                  : "Sorted, largest first"
                : "Sort by this column"}
            </span>
          </span>
        }
      >
        <button
          type="button"
          onClick={() => onSort(sorted ? null : type.key)}
          className={`flex h-full w-full flex-col items-end gap-0.5 px-2 py-2 text-end hover:bg-muted/60 ${focusRing}`}
        >
          <span
            lang="en"
            className={`${typography.label} hyphens-auto text-foreground ${type.showUnit ? "line-clamp-4" : "line-clamp-5"}`}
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
            <span className={`${typography.caption} line-clamp-2`}>
              {type.unit}
            </span>
          )}
        </button>
      </HeaderTip>
    </th>
  );
}

function OfficeHead({
  office,
  context,
  className,
  atTop,
  active,
  onOpen,
}: {
  office: Office;
  context: SecretariatContext;
  className: string;
  atTop: boolean;
  active: boolean;
  onOpen: () => void;
}) {
  return (
    <th
      scope="row"
      className={`${className} z-10 h-px border-b p-0 text-start align-top font-normal`}
    >
      <button
        type="button"
        title={`${office.name} · all deliverables`}
        onClick={onOpen}
        className={`flex h-full w-full flex-col ${atTop ? "justify-start" : "justify-center"} px-3 py-1.5 text-start group-hover/row:bg-muted/60 ${focusRing} ${active ? "bg-un-blue-surface" : ""}`}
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
  );
}

function MatrixCell({
  office,
  column,
  className,
  zoomed,
  mode,
  max,
  context,
  selection,
  onSelect,
}: {
  office: Office;
  column: Column;
  className: string;
  zoomed: boolean;
  mode: Mode;
  max: number;
  context: SecretariatContext;
  selection: Selection;
  onSelect: (selection: Selection) => void;
}) {
  // h-px: the button inside can take the full height of the row.
  const frame = `${className} h-px border-b border-b-border`;
  const outline =
    "hover:outline-1 hover:-outline-offset-1 hover:outline-foreground/40";
  const chosen = "outline-2 -outline-offset-2 outline-un-blue";
  if (column.kind === "words") {
    const entries = wordsCell(office, column);
    if (!entries.length)
      return <td className={`${frame} group-hover/row:bg-muted/30`} />;
    const active =
      selection?.kind === "words" &&
      selection.office === office.id &&
      selection.column.key === column.key;
    return (
      <td className={`${frame} p-0`}>
        <button
          type="button"
          aria-label={`${office.label}, ${column.title}: ${entries.map((entry) => entry.type.name).join(", ")}. Open the texts`}
          onClick={() => onSelect({ kind: "words", office: office.id, column })}
          className={`flex h-full w-full px-2 py-2 text-start group-hover/row:bg-muted/30 ${zoomed ? "items-start" : "items-center"} ${outline} ${focusRing} ${active ? chosen : ""}`}
        >
          <WordsValue office={office} column={column} zoomed={zoomed} />
        </button>
      </td>
    );
  }
  if (column.kind === "rare") {
    const types = column.types.filter((type) => office.cells.has(type.key));
    return (
      <td className={`${frame} p-0 align-middle group-hover/row:bg-muted/30`}>
        {types.map((type) => {
          const entry = office.cells.get(type.key)!;
          const active =
            selection?.kind === "cell" &&
            selection.office === office.id &&
            selection.type === type.key;
          const description = cellDescription(entry, type, mode);
          return (
            <button
              key={type.key}
              type="button"
              title={description}
              aria-label={`${office.label}, ${description}`}
              onClick={() =>
                onSelect({ kind: "cell", office: office.id, type: type.key })
              }
              className={`flex w-full items-baseline justify-between gap-3 px-2 py-1.5 text-start ${outline} ${focusRing} ${active ? chosen : ""}`}
            >
              <span className="min-w-0 text-[12.5px] leading-snug text-foreground/80">
                {type.name}
              </span>
              <span className={typography.numeric}>
                <CellValue cell={entry} mode={mode} />
              </span>
            </button>
          );
        })}
      </td>
    );
  }
  const { type } = column;
  const entry = office.cells.get(type.key);
  if (!entry) return <td className={`${frame} group-hover/row:bg-muted/30`} />;
  const active =
    selection?.kind === "cell" &&
    selection.office === office.id &&
    selection.type === type.key;
  const description = cellDescription(entry, type, mode);
  return (
    <td
      className={`${frame} p-0`}
      style={{
        background:
          mode === "volume"
            ? volumeShade(
                entry.agg.actual,
                max,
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
          onSelect({ kind: "cell", office: office.id, type: type.key })
        }
        className={`block h-full w-full px-2 py-2 text-end ${typography.numeric} ${outline} ${focusRing} ${active ? chosen : ""}`}
      >
        <CellValue cell={entry} mode={mode} />
      </button>
    </td>
  );
}
