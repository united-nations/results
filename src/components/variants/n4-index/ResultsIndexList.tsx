"use client";

import {
  createContext,
  memo,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { typography } from "@un-eosg/ui/typography";
import { cn } from "@/lib/utils";
import { BudgetResultPreview } from "@/components/BudgetResultPreview";
import { BudgetOverviewSidebar } from "@/components/BudgetOverviewSidebar";
import { PriorityAreaSidebar } from "@/components/PriorityAreaSidebar";
import type { ExplorerResult } from "@/lib/result-explorer";
import {
  estimateGroupHeight,
  groupGap,
  groupHeaderHeight,
  unitHeaderHeight,
  type IndexGroup,
  type IndexUnit,
} from "./grouping";
import {
  CompactFunding,
  CompactMoney,
  type UnitFunding,
} from "./CompactFunding";

/** Money and mandates of every programme unit, keyed by unit key. They do
 * not depend on the filters: a unit's money is the unit's money. */
export const UnitFundingContext = createContext<Map<string, UnitFunding>>(
  new Map(),
);

/** Money of the group headings (budget sections, entities), by group key. */
export const GroupMoneyContext = createContext<
  Map<string, UnitFunding["money"]>
>(new Map());

/** Location names by code while a place is chosen; null otherwise. Rows
 * then show where they apply. */
export const PlaceNamesContext = createContext<Map<string, string> | null>(
  null,
);

const stickyTop = "var(--n4-sticky-top)";

const fewPlaces = 5;

function placeNote(result: ExplorerResult, names: Map<string, string>) {
  // Only results specific to a few places get a note; the rest stay calm.
  if (
    !Array.isArray(result.locations) ||
    !result.locations.length ||
    result.locations.length > fewPlaces
  )
    return;
  if (result.locations.length === 1)
    return names.get(result.locations[0]) ?? result.locations[0];
  return `${result.locations.length} locations`;
}

const Row = memo(function Row({
  result,
  edition,
}: {
  result: ExplorerResult;
  edition: number;
}) {
  const names = useContext(PlaceNamesContext);
  const place = names ? placeNote(result, names) : undefined;
  const achieved = result.kind === "performance";
  const kindLabel = achieved
    ? `Achieved in ${edition - 2}`
    : `Planned for ${edition}`;
  return (
    <li>
      <BudgetResultPreview
        summary={result.reference}
        edition={edition}
        trigger={
          <button
            type="button"
            title={`${result.title} (${kindLabel}${place ? ` · ${place}` : ""})`}
            className="flex min-h-8.5 w-full items-center gap-4 rounded-sm px-2 py-1.5 ps-4 text-start hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:ps-5 md:h-8.5 md:py-0"
          >
            <span
              className={cn(
                typography.body,
                "line-clamp-2 min-w-0 flex-1 leading-normal text-foreground md:block md:truncate",
              )}
            >
              {result.title}
            </span>
            {place && (
              <span
                className={cn(
                  typography.caption,
                  "hidden max-w-40 shrink-0 truncate sm:block",
                )}
              >
                {place}
              </span>
            )}
            <span
              className={cn(
                typography.caption,
                "w-9 shrink-0 text-end tabular-nums",
                achieved && "text-foreground",
              )}
            >
              <span className="sr-only">{kindLabel}</span>
              <span aria-hidden>{achieved ? edition - 2 : edition}</span>
            </span>
          </button>
        }
      />
    </li>
  );
});

const UnitBlock = memo(function UnitBlock({
  unit,
  edition,
}: {
  unit: IndexUnit;
  edition: number;
}) {
  const funding = useContext(UnitFundingContext).get(unit.key);
  return (
    <section aria-label={unit.name} className="pb-2">
      <div
        className="z-10 flex flex-wrap items-center gap-x-3 gap-y-0.5 bg-background px-2 pb-1 lg:sticky lg:flex-nowrap lg:pb-0"
        style={{
          minHeight: unitHeaderHeight,
          top: `calc(${stickyTop} + ${groupHeaderHeight}px)`,
        }}
      >
        <h4 className="flex min-w-0 flex-1 basis-full items-baseline gap-2 pt-2 lg:basis-auto lg:pt-0">
          <BudgetOverviewSidebar
            entityId={unit.entityId}
            subprogrammeId={unit.subprogrammeId}
            title={unit.fullName}
            trigger={
              <button
                type="button"
                title={unit.fullName}
                className={cn(
                  typography.body,
                  "min-w-0 truncate rounded-sm text-start font-medium text-foreground hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                )}
              >
                {unit.name}
              </button>
            }
          />
          <span className={cn(typography.caption, "shrink-0")}>
            {unit.entityCode}
          </span>
        </h4>
        {funding && <CompactFunding funding={funding} />}
      </div>
      <ul>
        {unit.results.map((result) => (
          <Row key={result.id} result={result} edition={edition} />
        ))}
      </ul>
    </section>
  );
});

function GroupHeading({ group }: { group: IndexGroup }) {
  const title = (
    <span
      className="flex min-w-0 flex-1 items-baseline gap-2"
      title={group.title}
    >
      <span className={cn(typography.subTitle, "min-w-0 truncate")}>
        {group.label}
      </span>
      {group.secondary && (
        <span
          className={cn(
            typography.meta,
            "hidden min-w-0 flex-1 basis-0 truncate sm:block",
          )}
        >
          {group.secondary}
        </span>
      )}
    </span>
  );
  const buttonClass =
    "min-w-0 flex-1 rounded-sm text-start hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
  if (group.sidebar?.kind === "priority")
    return (
      <PriorityAreaSidebar
        priority={group.sidebar.priority}
        trigger={
          <button type="button" className={buttonClass}>
            {title}
          </button>
        }
      />
    );
  if (group.sidebar?.kind === "entity")
    return (
      <BudgetOverviewSidebar
        entityId={group.sidebar.entityId}
        title={group.sidebar.title}
        trigger={
          <button type="button" className={buttonClass}>
            {title}
          </button>
        }
      />
    );
  return title;
}

const Group = memo(function Group({
  group,
  edition,
  eager,
}: {
  group: IndexGroup;
  edition: number;
  eager: boolean;
}) {
  const money = useContext(GroupMoneyContext).get(group.key);
  const ref = useRef<HTMLElement>(null);
  const [near, setNear] = useState(eager);
  useEffect(() => {
    if (near || !ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setNear(true);
      },
      { rootMargin: "1200px 0px" },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near]);
  const estimate = estimateGroupHeight(group);
  return (
    <section
      ref={ref}
      id={group.domId}
      data-n4-group={group.key}
      aria-labelledby={`${group.domId}-heading`}
      className="pb-4"
      style={
        {
          contentVisibility: "auto",
          containIntrinsicSize: `auto ${estimate}px`,
        } as CSSProperties
      }
    >
      <h3
        id={`${group.domId}-heading`}
        tabIndex={-1}
        className="z-20 flex items-center justify-between gap-4 border-b bg-background px-2 outline-none lg:sticky"
        style={{ top: stickyTop, height: groupHeaderHeight }}
      >
        <GroupHeading group={group} />
        <span className="flex shrink-0 items-center gap-4">
          {money && <CompactMoney money={money} />}
          <span className={cn(typography.caption, "tabular-nums")}>
            {group.count.toLocaleString("en")}{" "}
            {group.count === 1 ? "result" : "results"}
          </span>
        </span>
      </h3>
      {near ? (
        <div>
          {group.units.map((unit) => (
            <UnitBlock key={unit.key} unit={unit} edition={edition} />
          ))}
        </div>
      ) : (
        <div
          aria-hidden
          style={{ height: estimate - groupHeaderHeight - groupGap }}
        />
      )}
    </section>
  );
});

export function ResultsIndexList({
  groups,
  edition,
}: {
  groups: IndexGroup[];
  edition: number;
}) {
  return (
    <div>
      {groups.map((group, index) => (
        <Group
          key={group.domId}
          group={group}
          edition={edition}
          eager={index < 2}
        />
      ))}
    </div>
  );
}
