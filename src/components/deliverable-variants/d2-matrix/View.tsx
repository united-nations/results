"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { typography } from "@un-eosg/ui/typography";
import { DisplayTitle, Eyebrow, PillToggle, SortMenu } from "@/components/look";
import { searchTerms } from "@/lib/search-text";
import {
  updateUrlParams,
  useUrlSearch,
} from "@/components/variants/shared/sentence";
import type { DeliverableViewProps } from "../types";
import { useDeliverables } from "../shared/data";
import { Loading, formatCount } from "../shared/kit";
import { SearchPill } from "../shared/Sentence";
import {
  buildMatrix,
  groupOffices,
  hasColumn,
  matrixColumns,
  type Category,
  type Grouping,
  type Office,
} from "./model";
import { MatrixPanel, type Selection } from "./Panels";
import { Ranking } from "./Ranking";
import { MatrixTable, type Mode } from "./Table";

/** Who does what: entities in rows, types of deliverables in columns, under
 * the five categories of the "In numbers" version (owner, 22 Dec 2026).
 * The overview shows the common counted types and one column for each
 * category that the budget describes in words. A click on a category zooms
 * in: all its types, only the entities that have one (`?focus=`). */
export default function View({ budget, context }: DeliverableViewProps) {
  const { data, failed, retry } = useDeliverables();
  const matrix = useMemo(
    () => (data ? buildMatrix(data.records, context) : null),
    [data, context],
  );
  // The entity search and the category are in the URL (`q`, `focus`), like
  // the other views' filters. An unknown category is the overview.
  const params = new URLSearchParams(useUrlSearch());
  const query = params.get("q") ?? "";
  const slug = params.get("focus");
  const focus =
    matrix?.categories.find((category) => category.slug === slug) ?? null;
  const setQuery = (value: string) => updateUrlParams({ q: value || null });
  const deferredQuery = useDeferredValue(query);
  const [mode, setMode] = useState<Mode>("volume");
  const [grouping, setGrouping] = useState<Grouping>("topic");
  const [sortKey, setSort] = useState<string | null>(null);
  // A panel belongs to the table it was opened from: another category
  // (also through browser Back) closes it.
  const [opened, setOpened] = useState<{
    slug: string | null;
    selection: Selection;
  }>({ slug: null, selection: null });
  const selection = opened.slug === slug ? opened.selection : null;
  const setSelection = (next: Selection) =>
    setOpened({ slug, selection: next });
  const top = useRef<HTMLDivElement>(null);

  // A history entry between the overview and a category, so browser Back
  // zooms out; from one category to another it is replaced (the arrow keys
  // of the switch pass through them). The button in the table
  // goes away with the zoom: focus moves to the switch above, and the page
  // goes up to it when the reader was far down in the longer table.
  const setFocus = (category: Category | null, fromTable = false) => {
    updateUrlParams(
      { focus: category?.slug ?? null },
      { push: !focus || !category },
    );
    if (!fromTable) return;
    requestAnimationFrame(() => {
      const element = top.current;
      if (!element) return;
      element
        .querySelector<HTMLElement>("[role=radio][aria-checked=true]")
        ?.focus({ preventScroll: true });
      const header = Number.parseFloat(
        getComputedStyle(element).scrollMarginTop,
      );
      if (element.getBoundingClientRect().top < header)
        element.scrollIntoView({ block: "start" });
    });
  };

  const columns = useMemo(
    () => (matrix ? matrixColumns(matrix, focus) : []),
    [matrix, focus],
  );
  // A sort of a column that does not show has no effect.
  const sort = columns.some((column) => column.key === sortKey)
    ? sortKey
    : null;

  // Column maxima over all entities, so shading does not jump while searching.
  const maxima = useMemo(() => {
    const result = new Map<string, number>();
    for (const type of matrix?.types ?? []) {
      let max = 0;
      for (const office of matrix!.offices) {
        const entry = office.cells.get(type.key);
        if (entry?.agg.actualLines) max = Math.max(max, entry.agg.actual);
      }
      result.set(type.key, max);
    }
    return result;
  }, [matrix]);

  const inScope = useMemo(
    () =>
      matrix?.offices.filter((office) =>
        columns.some((column) => hasColumn(office, column)),
      ) ?? [],
    [matrix, columns],
  );
  const groups = useMemo(() => {
    if (!matrix) return [];
    const terms = searchTerms(deferredQuery);
    const value = (office: Office) => {
      const entry = sort ? office.cells.get(sort) : undefined;
      if (!entry) return -Infinity;
      if (mode === "rate") return entry.agg.rate ?? -Infinity;
      return entry.agg.actualLines ? entry.agg.actual : -Infinity;
    };
    const ordered = inScope
      .filter((office) => terms.every((term) => office.search.includes(term)))
      .toSorted(
        (a, b) =>
          (sort ? value(b) - value(a) || 0 : 0) ||
          a.label.localeCompare(b.label),
      );
    return groupOffices(ordered, grouping, matrix.topicOrder);
  }, [matrix, inScope, deferredQuery, sort, mode, grouping]);

  if (!data || !matrix) return <Loading failed={failed} retry={retry} />;

  const shown = groups.flatMap((group) => group.offices);
  const entities = (offices: Office[]) =>
    offices.filter((office) => office.office).length;
  const units = shown.length - entities(shown);
  const inWords = !!focus && !focus.counted.length;
  const selectedOffice = selection
    ? matrix.offices.find((office) => office.id === selection.office)
    : undefined;
  const selectedType =
    selection?.kind === "cell"
      ? matrix.types.find((type) => type.key === selection.type)
      : undefined;
  const status = [
    focus && `${focus.title}`,
    `${entities(shown) < entities(matrix.offices) ? `${formatCount(entities(shown))} of ` : ""}${formatCount(entities(matrix.offices))} entities${units ? ` and ${units} other budget lines` : ""}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const legend = [
    !inWords &&
      (mode === "volume"
        ? "darker: more of that type in 2025"
        : "share of the 2025 plan, ▲ above, ▼ below, faded: fewer than half report both"),
    !(focus && focus.counted.length) && "in words: the work of 2025–2027",
    inWords ? "blank: not listed" : "–: no 2025 figure · blank: not listed",
  ]
    .filter(Boolean)
    .join(" · ");

  const modeToggle = (
    <PillToggle
      label="Show"
      value={mode}
      onChange={setMode}
      options={[
        { value: "volume", label: "Delivered" },
        { value: "rate", label: "Share of plan" },
      ]}
    />
  );
  const clearSearch = (
    <button
      type="button"
      onClick={() => setQuery("")}
      className="rounded-sm text-un-blue-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
    >
      Clear search
    </button>
  );

  return (
    <section aria-label="Output matrix" className="pb-12">
      <header className="mb-8">
        <Eyebrow>Output matrix</Eyebrow>
        <DisplayTitle
          className="mt-3 max-w-4xl"
          lead="Who does what"
          size="page"
          data-page-title="own"
        >
          : entities against the types of deliverables they report
        </DisplayTitle>
      </header>
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-3">
        <SearchPill
          value={query}
          onChange={setQuery}
          placeholder="Find an entity"
          label="Search entities"
          className="sm:w-[16rem]"
        />
        {/* Texts have no quantity: nothing to choose there. */}
        {!inWords && <div className="max-sm:hidden">{modeToggle}</div>}
        <div className="max-sm:hidden">
          {" "}
          <SortMenu
            label="Grouping of the entities"
            lead="Grouped by"
            value={grouping}
            onChange={setGrouping}
            options={[
              { value: "topic", label: "topic" },
              { value: "budget", label: "budget part" },
              { value: "none", label: "nothing" },
            ]}
          />
        </div>
      </div>
      <div className="sm:hidden">
        <Ranking
          categories={matrix.categories}
          focus={focus}
          offices={matrix.offices.filter((office) =>
            searchTerms(deferredQuery).every((term) =>
              office.search.includes(term),
            ),
          )}
          query={deferredQuery}
          clearSearch={clearSearch}
          mode={mode}
          modeToggle={modeToggle}
          context={context}
          onSelect={setSelection}
          onFocus={(category) => updateUrlParams({ focus: category.slug })}
        />
      </div>
      <div
        ref={top}
        className="hidden scroll-mt-[calc(var(--site-header-height,0px)+1rem)] sm:block"
      >
        <div className="mb-5 max-w-full [scrollbar-width:none] overflow-x-auto">
          <PillToggle
            label="Category of deliverables"
            value={focus?.slug ?? "all"}
            onChange={(value) =>
              setFocus(
                matrix.categories.find((entry) => entry.slug === value) ?? null,
              )
            }
            options={[
              { value: "all", label: "All" },
              ...matrix.categories.map((category) => ({
                value: category.slug,
                label: category.title,
              })),
            ]}
          />
        </div>
        <p role="status" className="sr-only">
          {status}
        </p>
        {shown.length === 0 ? (
          <p className={`${typography.body} border-y border-border py-8`}>
            No entity matches “{query}”{focus && ` in ${focus.title}`}.{" "}
            {clearSearch}
          </p>
        ) : (
          <MatrixTable
            groups={groups}
            columns={columns}
            categories={matrix.categories}
            focus={focus}
            mode={mode}
            grouping={grouping}
            sort={sort}
            onSort={setSort}
            onFocus={(category) => setFocus(category, true)}
            maxima={maxima}
            context={context}
            selection={selection}
            onSelect={setSelection}
            caption={`${status} · ${legend}`}
          />
        )}
      </div>

      <MatrixPanel
        office={selectedOffice}
        type={selectedType}
        cell={selectedType && selectedOffice?.cells.get(selectedType.key)}
        words={selection?.kind === "words" ? selection.column : undefined}
        budget={budget}
        context={context}
        onSelect={setSelection}
      />
    </section>
  );
}
