"use client";

import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { ActionPill, areaShortName, SectionTitle } from "@/components/look";
import type { SecretariatContext } from "@/lib/secretariat-context";
import {
  aggregate2025,
  observed,
  outputName,
  quantityKey,
  unitLabel,
  useDeliverables,
  type Deliverable,
} from "@/components/deliverable-variants/shared/data";
import {
  categoryBlurbs,
  categoryTitles,
  useDeliverableFilter,
  type DeliverableFilter,
} from "@/components/deliverable-variants/shared/filter";
import {
  LineCard,
  LinePanel,
  Loading,
  MoreButton,
  PlanMeter,
  formatCount,
  formatDisplay,
  plural,
} from "@/components/deliverable-variants/shared/kit";
import { DeliverableSentence } from "@/components/deliverable-variants/shared/Sentence";
import { cn } from "@/lib/utils";

const firstPage = 3;
const groupsPerCategory = 3;
const page = 12;

type Group = {
  key: string;
  name: string;
  rows: Deliverable[];
  /** Set when every line is numerical with one unit: then it adds up. */
  unit: string | null;
};

function subcategoryGroups(rows: Deliverable[]): Group[] {
  return [
    ...Map.groupBy(
      rows,
      (row) => `${row.kind}|${row.standardizedSubcategory ?? ""}`,
    ),
  ]
    .map(([key, items]) => {
      const keys = new Set(items.map(quantityKey));
      const unit =
        keys.size === 1 && !keys.has(null) ? unitLabel(items[0].unit) : null;
      return {
        key,
        name: items[0].standardizedSubcategory
          ? outputName(items[0]).replace(/\s*\([^)]*\)$/, "")
          : items[0].kind === "numeric"
            ? "Other counted outputs"
            : "Other services",
        rows: [...items].sort(lineOrder),
        unit,
      };
    })
    .sort(
      (a, b) =>
        Number(a.name.startsWith("Other")) -
          Number(b.name.startsWith("Other")) || b.rows.length - a.rows.length,
    );
}

/** Lines with both values first, largest result first; services keep the
 * budget order. */
function lineOrder(a: Deliverable, b: Deliverable) {
  if (a.kind !== "numeric" || b.kind !== "numeric") return 0;
  const score = (row: Deliverable) =>
    (observed(row, 2025, "actual") !== null ? 2 : 0) +
    (observed(row, 2025, "planned") !== null ? 1 : 0);
  return (
    score(b) - score(a) ||
    (observed(b, 2025, "actual") ?? 0) - (observed(a, 2025, "actual") ?? 0)
  );
}

/** Short name of the area with the most lines. */
function mostly(rows: Deliverable[], context: SecretariatContext) {
  const top = [...Map.groupBy(rows, (row) => row.priority)].sort(
    (a, b) => b[1].length - a[1].length,
  )[0];
  return top ? areaShortName(top[0], context) : "";
}

function CategoryTabs({
  records,
  filter,
  context,
}: {
  records: Deliverable[];
  filter: DeliverableFilter;
  context: SecretariatContext;
}) {
  const byCategory = Map.groupBy(records, (row) => row.categoryCode);
  const selected = filter.state.type?.split("|")[0] ?? null;
  return (
    <div
      role="group"
      aria-label="Categories"
      className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pt-1 pb-3 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0"
    >
      {Object.keys(categoryTitles).map((code) => {
        const rows = byCategory.get(code) ?? [];
        const active = selected === code;
        return (
          <button
            key={code}
            type="button"
            aria-pressed={active}
            onClick={() => filter.set({ type: active ? null : code })}
            className={cn(
              "flex w-[11.5rem] shrink-0 snap-start flex-col gap-2 rounded-2xl p-4 text-start transition-[box-shadow,background-color,transform] duration-200 ease-out hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-un-blue motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:w-auto",
              active
                ? "bg-un-blue-text text-white shadow-[0_8px_24px_-10px_rgb(0_105_155/0.6)]"
                : "bg-[#f7f5f1] hover:bg-[#f1ede6]",
              !rows.length && !active && "opacity-50",
            )}
          >
            <span
              className={cn(
                "text-xs font-semibold tracking-[0.12em] uppercase",
                active ? "text-white/80" : "text-muted-foreground",
              )}
            >
              {code}
            </span>
            <span className="text-[2rem] leading-none font-light tracking-tight tabular-nums">
              {formatCount(rows.length)}
            </span>
            <span className="text-[15px] leading-snug font-semibold">
              {categoryTitles[code]}
            </span>
            {rows.length > 0 && (
              <span
                className={cn(
                  "mt-auto text-[13px] leading-snug",
                  active ? "text-white/80" : "text-muted-foreground",
                )}
              >
                mostly {mostly(rows, context)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function GroupBlock({
  group,
  context,
  onOpen,
  expanded,
}: {
  group: Group;
  context: SecretariatContext;
  onOpen: (item: Deliverable) => void;
  expanded: boolean;
}) {
  const [shown, setShown] = useState(expanded ? page : firstPage);
  const agg = group.unit ? aggregate2025(group.rows) : null;
  const offices = new Set(group.rows.map((row) => row.entity.id)).size;
  const areas = new Map(
    [...Map.groupBy(group.rows, (row) => row.priority)].map(
      ([priority, items]) => [priority, items.length],
    ),
  );
  const top = [...areas].sort((a, b) => b[1] - a[1])[0];
  return (
    <section className="border-t border-un-black/8 pt-8">
      <div className="mb-5 grid gap-x-10 gap-y-4 md:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]">
        <div className="min-w-0">
          <h3 className="text-[1.5rem] leading-tight font-bold tracking-[-0.01em] text-pretty">
            {group.name}
          </h3>
          <p className="mt-1.5 text-[15px] text-muted-foreground">
            {plural(group.rows.length, "output")} · {plural(offices, "office")}
            {top &&
              areas.size > 1 &&
              ` · mostly ${areaShortName(top[0], context)}`}
          </p>
        </div>
        {agg && agg.actualLines > 0 && (
          <div className="flex flex-col gap-2.5">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-[2.5rem] leading-none font-light tracking-[-0.02em] tabular-nums">
                {formatDisplay(agg.actual)}
              </span>
              <span className="text-[15px] text-muted-foreground">
                {group.unit} in 2025
              </span>
            </p>
            <PlanMeter agg={agg} short />
          </div>
        )}
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {group.rows.slice(0, shown).map((item) => (
          <li key={item.id} className="min-w-0">
            <LineCard
              item={item}
              context={context}
              onOpen={() => onOpen(item)}
              showType={false}
            />
          </li>
        ))}
      </ul>
      <MoreButton
        className="mt-5"
        shown={shown}
        total={group.rows.length}
        page={page}
        noun="outputs"
        onMore={() => setShown(shown === firstPage ? page : shown + page)}
      />
    </section>
  );
}

/** The deliverables page as categories and output types, with every line as
 * a card (the "Categories" view of the deliverables page). */
export function SecretariatDeliverables({
  context,
}: {
  context: SecretariatContext;
}) {
  const { data, failed, retry } = useDeliverables();
  const filter = useDeliverableFilter(data?.records, context);
  const [open, setOpen] = useState<Deliverable | null>(null);
  const matches = filter.matches;
  const categories = useMemo(
    () =>
      [...Map.groupBy(matches, (row) => row.categoryCode)].sort(([a], [b]) =>
        a.localeCompare(b),
      ),
    [matches],
  );
  if (!data) return <Loading failed={failed} retry={retry} />;

  const single = categories.length === 1;
  const filterKey = JSON.stringify(filter.state);
  return (
    <section aria-label="Secretariat deliverables" className="pt-8 pb-16">
      <DeliverableSentence
        variant="compact"
        filter={filter}
        count={matches.length}
        noun={["output", "outputs"]}
      />

      <div className="mt-8">
        <CategoryTabs
          records={filter.facetRows("type")}
          filter={filter}
          context={context}
        />
      </div>

      {categories.map(([code, rows]) => {
        const groups = subcategoryGroups(rows);
        return (
          <div key={code} className="mt-14">
            <header className="mb-2">
              <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                {code} · {formatCount(rows.length)} outputs
              </p>
              <SectionTitle className="mt-2">
                {categoryTitles[code]}
              </SectionTitle>
              <p className="mt-2 max-w-2xl text-lg font-light text-muted-foreground">
                {categoryBlurbs[code]}
              </p>
            </header>
            <div className="mt-8 flex flex-col gap-12">
              {(single ? groups : groups.slice(0, groupsPerCategory)).map(
                (group) => (
                  <GroupBlock
                    key={`${filterKey}|${group.key}`}
                    group={group}
                    context={context}
                    onOpen={setOpen}
                    expanded={single && groups.length === 1}
                  />
                ),
              )}
            </div>
            {!single && groups.length > groupsPerCategory && (
              <ActionPill
                variant="primary"
                icon={ArrowRight}
                className="mt-10"
                onClick={() => {
                  filter.set({ type: code });
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                See all {groups.length} output types in{" "}
                {categoryTitles[code].toLowerCase()}
              </ActionPill>
            )}
          </div>
        );
      })}
      {!matches.length && (
        <p className="py-16 text-2xl font-light text-muted-foreground">
          No outputs match. Try another office or topic.
        </p>
      )}
      <LinePanel item={open} context={context} onClose={() => setOpen(null)} />
    </section>
  );
}
