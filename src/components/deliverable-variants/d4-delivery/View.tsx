"use client";

import { useMemo, useState } from "react";
import { SearchInput } from "@un-eosg/ui/components/search-input";
import { SegmentedControl } from "@un-eosg/ui/components/segmented-control";
import { typography } from "@un-eosg/ui/typography";
import { withBasePath } from "@/lib/paths";
import type { DeliverableViewProps } from "../types";
import {
  quantityKey,
  reportingUnitName,
  useDeliverables,
} from "../shared/data";
import {
  buildLines,
  compareLines,
  effectiveSort,
  formatCount,
  plural,
  sortOptions,
  statusLabel,
  type Line,
  type Mode,
  type SortKey,
  type Status,
} from "./lines";
import {
  DotKey,
  Filter,
  LineRow,
  SummaryStrip,
  focusRing,
  type FilterOption,
} from "./parts";
import { OfficeRow, groupByOffice } from "./office";
import { Panel, type PanelState } from "./Panel";

const PAGE = 30;

type Facet = "type" | "office" | "category";
type Filters = {
  query: string;
  /** One output type at most (quantityKey), so units can be added up. */
  type: string[];
  office: string[];
  category: string[];
};
const noFilters: Filters = { query: "", type: [], office: [], category: [] };

function showOptions(mode: Mode, show: Status | "all", short: boolean) {
  const base =
    mode === "delivery"
      ? [
          { value: "less", label: short ? "Less" : "Less than planned" },
          { value: "more", label: short ? "More" : "More than planned" },
          { value: "none", label: "Not delivered" },
        ]
      : [
          { value: "down", label: short ? "Lower" : "Lower plan" },
          { value: "up", label: short ? "Higher" : "Higher plan" },
        ];
  const listed = new Set(["all", ...base.map((option) => option.value)]);
  return [
    { value: "all", label: "All" },
    ...base,
    // Reached only from the summary bar.
    ...(!listed.has(show)
      ? [{ value: show, label: statusLabel[show as Status] }]
      : []),
  ];
}

export default function View(props: DeliverableViewProps) {
  void props;
  const { data, failed, retry } = useDeliverables();
  const [mode, setMode] = useState<Mode>("delivery");
  const lines = useMemo(
    () => (data ? buildLines(data.records, mode) : []),
    [data, mode],
  );

  const [filters, setFilters] = useState<Filters>(noFilters);
  const [show, setShow] = useState<Status | "all">("all");
  const [chosenSort, setSort] = useState<SortKey>("down-share");
  const [grouped, setGrouped] = useState(false);
  const [openOffices, setOpenOffices] = useState<Set<string>>(new Set());
  const [panel, setPanel] = useState<PanelState | null>(null);

  const typeSelected = filters.type.length === 1;
  const sort = effectiveSort(chosenSort, typeSelected);
  const measure = sort.endsWith("units") ? "units" : "share";

  /** Choosing an outcome also picks the direction of the sort. */
  const showOutcome = (value: Status | "all") => {
    setShow(value);
    if (value === "more" || value === "up") setSort(`up-${measure}`);
    else if (value !== "all" && value !== "equal" && value !== "same")
      setSort(`down-${measure}`);
  };
  const changeMode = (next: Mode) => {
    setMode(next);
    setShow("all");
    setPanel(null);
  };

  const matches = useMemo(() => {
    const terms = filters.query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    return (line: Line, except?: Facet) =>
      (except === "type" ||
        !filters.type.length ||
        filters.type.includes(quantityKey(line.item) ?? "")) &&
      (except === "office" ||
        !filters.office.length ||
        filters.office.includes(line.officeId)) &&
      (except === "category" ||
        !filters.category.length ||
        filters.category.includes(line.item.categoryCode)) &&
      terms.every((term) =>
        `${line.item.title} ${line.office} ${line.item.entity.name}`
          .toLowerCase()
          .includes(term),
      );
  }, [filters]);

  /** All numerical lines of the selected output type per office, whether or
   * not they report both figures: the base of "over n of m lines". */
  const typeLines = useMemo(() => {
    const counts = new Map<string, number>();
    if (!data || filters.type.length !== 1) return counts;
    const terms = filters.query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    for (const item of data.records) {
      if (quantityKey(item) !== filters.type[0]) continue;
      if (
        filters.category.length &&
        !filters.category.includes(item.categoryCode)
      )
        continue;
      const text =
        `${item.title} ${item.entity.code ?? ""} ${reportingUnitName(item)} ${item.entity.name}`.toLowerCase();
      if (!terms.every((term) => text.includes(term))) continue;
      counts.set(item.entity.id, (counts.get(item.entity.id) ?? 0) + 1);
    }
    return counts;
  }, [data, filters]);

  /** Lines matching the filters, before the "Show" outcome filter. */
  const scoped = useMemo(
    () => lines.filter((line) => matches(line)),
    [lines, matches],
  );

  const options = useMemo(() => {
    const facet = (
      key: Facet,
      value: (line: Line) => string | null,
      label: (line: Line) => string,
      group?: (line: Line) => string | undefined,
    ) => {
      const found = new Map<string, FilterOption>();
      for (const line of lines) {
        const id = value(line);
        if (id === null) continue;
        const entry = found.get(id) ?? {
          value: id,
          label: label(line),
          count: 0,
          group: group?.(line),
        };
        if (matches(line, key)) entry.count++;
        found.set(id, entry);
      }
      return [...found.values()];
    };
    return {
      type: facet(
        "type",
        (line) => (line.type ? quantityKey(line.item) : null),
        (line) => line.type!,
      ).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
      office: facet(
        "office",
        (line) => line.officeId,
        (line) =>
          line.officeName === line.office
            ? line.office
            : `${line.office} · ${line.officeName}`,
        (line) => (line.isOffice ? undefined : "Other budget units"),
      ).sort(
        (a, b) =>
          Number(Boolean(a.group)) - Number(Boolean(b.group)) ||
          a.label.localeCompare(b.label),
      ),
      category: facet(
        "category",
        (line) => line.item.categoryCode,
        (line) => `${line.item.categoryCode}. ${line.item.category}`,
      ).sort((a, b) => a.label.localeCompare(b.label)),
    };
  }, [lines, matches]);

  const shown = useMemo(
    () =>
      scoped
        .filter((line) => show === "all" || line.status === show)
        .sort(compareLines(sort)),
    [scoped, show, sort],
  );
  const groups = useMemo(
    () =>
      grouped ? groupByOffice(shown, sort, mode, typeSelected, typeLines) : [],
    [grouped, shown, sort, mode, typeSelected, typeLines],
  );
  const officeCount = groups.filter((group) => group.isOffice).length;

  const pageKey = JSON.stringify([filters, show, sort, grouped, mode]);
  const [page, setPage] = useState({ key: pageKey, count: PAGE });
  const limit = page.key === pageKey ? page.count : PAGE;
  const total = grouped ? groups.length : shown.length;

  const setFacet = (key: Facet) => (next: string[]) => {
    setFilters((current) => ({ ...current, [key]: next }));
    // One output type: units become comparable, so rank by units.
    if (key === "type" && next.length === 1)
      setSort(sort.startsWith("up") ? "up-units" : "down-units");
  };
  const filtered =
    filters.query.trim() ||
    filters.type.length ||
    filters.office.length ||
    filters.category.length ||
    show !== "all";
  const clearAll = () => {
    setFilters(noFilters);
    setShow("all");
  };

  if (failed)
    return (
      <p role="alert" className={`${typography.body} py-12`}>
        The deliverables could not be loaded.{" "}
        <button
          type="button"
          onClick={retry}
          className={`${focusRing} cursor-pointer rounded-sm underline underline-offset-2`}
        >
          Try again
        </button>
      </p>
    );
  if (!data)
    return (
      <p role="status" className={`${typography.meta} py-12`}>
        Loading deliverables…
      </p>
    );

  const linkButton = `${typography.meta} ${focusRing} cursor-pointer rounded-sm px-1 text-foreground underline underline-offset-2`;

  return (
    <div className="space-y-8 pb-16">
      <SummaryStrip
        mode={mode}
        lines={scoped}
        show={show}
        onShow={showOutcome}
      />

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span aria-hidden="true" className={typography.meta}>
            Compare
          </span>
          <SegmentedControl
            label="Compare"
            value={mode}
            onValueChange={(value) => changeMode(value as Mode)}
            options={[
              { value: "delivery", label: "2025 plan vs actual" },
              { value: "ahead", label: "2025 actual vs 2027 plan" },
            ]}
          />
        </div>
        <div className="max-w-md">
          <SearchInput
            variant="border-bottom"
            aria-label="Search lines and offices"
            placeholder="Search lines and offices"
            value={filters.query}
            showClear
            onClear={() => setFilters((current) => ({ ...current, query: "" }))}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                query: event.target.value,
              }))
            }
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Filter
            label="Output type"
            single
            options={options.type}
            selected={filters.type}
            onChange={setFacet("type")}
          />
          <Filter
            label="Office"
            search
            options={options.office}
            selected={filters.office}
            onChange={setFacet("office")}
          />
          <Filter
            label="Category"
            options={options.category}
            selected={filters.category}
            onChange={setFacet("category")}
          />
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className={typography.meta}>
              Show
            </span>
            <div className="hidden sm:block">
              <SegmentedControl
                label="Show"
                value={show}
                onValueChange={(value) => showOutcome(value as Status | "all")}
                options={showOptions(mode, show, false)}
              />
            </div>
            <div className="sm:hidden">
              <SegmentedControl
                label="Show"
                value={show}
                onValueChange={(value) => showOutcome(value as Status | "all")}
                options={showOptions(mode, show, true)}
              />
            </div>
          </div>
          {filtered && total > 0 && (
            <button type="button" onClick={clearAll} className={linkButton}>
              Clear all
            </button>
          )}
        </div>
      </div>

      {filters.office.length === 1 && (
        <p className={typography.meta}>
          <a
            href={withBasePath("/secretariat/deliverables/?view=d3-offices")}
            className={`${focusRing} rounded-sm text-foreground underline underline-offset-2`}
          >
            Totals by output type for this office
          </a>
        </p>
      )}

      <section aria-labelledby="d4-list">
        <div className="z-10 border-b border-border bg-background py-2 sm:sticky sm:top-[var(--site-header-height,0px)]">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2
              id="d4-list"
              role="status"
              className={`${typography.meta} text-foreground`}
            >
              {grouped
                ? [
                    plural(officeCount, "office"),
                    groups.length > officeCount
                      ? plural(groups.length - officeCount, "other budget unit")
                      : null,
                    plural(shown.length, "line"),
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : plural(shown.length, "line")}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <SegmentedControl
                label="Sort"
                value={sort}
                onValueChange={(value) => setSort(value as SortKey)}
                options={sortOptions(mode, typeSelected)}
              />
              <label
                className={`${typography.meta} inline-flex cursor-pointer items-center gap-2 text-foreground`}
              >
                <input
                  type="checkbox"
                  checked={grouped}
                  onChange={(event) => setGrouped(event.target.checked)}
                  className={`${focusRing} size-4 accent-un-blue`}
                />
                Group by office
              </label>
            </div>
          </div>
          <div className="mt-1">
            <DotKey mode={mode} />
          </div>
        </div>

        {total === 0 ? (
          <p className={`${typography.meta} py-8`}>
            No lines match.{" "}
            {filtered && (
              <button type="button" onClick={clearAll} className={linkButton}>
                Clear all filters
              </button>
            )}
          </p>
        ) : grouped ? (
          [true, false].map((offices) => {
            const part = groups
              .slice(0, limit)
              .filter((group) => group.isOffice === offices);
            if (!part.length) return null;
            return (
              <div key={String(offices)}>
                {!offices && (
                  <h3 className={`${typography.tableHeader} pt-6 pb-2 sm:px-2`}>
                    Other budget units
                  </h3>
                )}
                <ul>
                  {part.map((group) => (
                    <OfficeRow
                      key={group.officeId}
                      group={group}
                      mode={mode}
                      open={openOffices.has(group.officeId)}
                      onToggle={() =>
                        setOpenOffices((current) => {
                          const next = new Set(current);
                          if (!next.delete(group.officeId))
                            next.add(group.officeId);
                          return next;
                        })
                      }
                      onOpenLine={(line) => setPanel({ kind: "line", line })}
                      onShowAll={() => setPanel({ kind: "office", group })}
                    />
                  ))}
                </ul>
              </div>
            );
          })
        ) : (
          <ul>
            {shown.slice(0, limit).map((line) => (
              <LineRow
                key={line.item.id}
                mode={mode}
                line={line}
                onOpen={(next) => setPanel({ kind: "line", line: next })}
              />
            ))}
          </ul>
        )}

        {total > limit && (
          <div className="flex items-center gap-4 pt-4">
            <button
              type="button"
              onClick={() => setPage({ key: pageKey, count: limit + PAGE })}
              className={`${typography.meta} ${focusRing} cursor-pointer rounded-md border border-border px-3 py-1.5 text-foreground hover:bg-muted`}
            >
              Show {Math.min(PAGE, total - limit)} more
            </button>
            <span className={typography.caption}>
              {formatCount(limit)} of{" "}
              {grouped
                ? plural(total, "office or unit", "offices and units")
                : plural(total, "line")}
            </span>
          </div>
        )}
      </section>

      <Panel mode={mode} state={panel} onChange={setPanel} />
    </div>
  );
}
