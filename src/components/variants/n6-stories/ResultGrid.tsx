"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { ExplorerResult } from "@/lib/result-explorer";
import { resultCountText } from "@/lib/result-counts";
import { rankedFirst, rankingApplies } from "@/lib/editorial-order";
import { ActionPill } from "@/components/look";
import { cn } from "@/lib/utils";
import { ResultCard, achievementOrder, resultRowCell } from "../shared/card";
import { entityLabel, type ProgrammeUnit } from "../shared/units";
import type { VariantProps } from "../types";
import { leadProgrammeRank, searchMatch, unitDisplayName } from "./model";
import { useOpenResult, useOpenUnit } from "./ResultNav";
import { gridMore, gridStep, revealDelay } from "./area-filter";

/** One programme of the grid and its results, in card order. `unit` is
 * null for a list in a given order (no programme heads). */
export type GridGroup = {
  unit: ProgrammeUnit | null;
  results: ExplorerResult[];
};

/** The results by programme: the programmes the area leads with first
 * (leadProgrammeRank), then more results first, then by name. In a
 * programme: without a search, ranked results first (editorial order),
 * then achieved first; with a search, the cards that show the searched
 * words first. Every result must belong to one of `units`. */
export function programmeGroups(
  results: readonly ExplorerResult[],
  units: readonly ProgrammeUnit[],
  query = "",
): GridGroup[] {
  const unitOf = new Map<string, ProgrammeUnit>();
  for (const unit of units)
    for (const result of unit.results) unitOf.set(result.id, unit);
  const byUnit = Map.groupBy(results, (result) => {
    const unit = unitOf.get(result.id);
    if (!unit) throw new Error(`Result ${result.id} has no programme here`);
    return unit;
  });
  const ranked = rankingApplies({ query });
  return [...byUnit]
    .map(([unit, unitResults]) => {
      const ordered = achievementOrder(unitResults);
      return {
        unit,
        results: ranked
          ? rankedFirst(ordered)
          : [
              ...ordered.filter((result) => searchMatch(result, query).shown),
              ...ordered.filter((result) => !searchMatch(result, query).shown),
            ],
      };
    })
    .sort(
      (a, b) =>
        leadProgrammeRank(a.unit) - leadProgrammeRank(b.unit) ||
        b.results.length - a.results.length ||
        unitDisplayName(a.unit).localeCompare(unitDisplayName(b.unit)),
    );
}

/** The first `count` cards of the groups, cut across groups; a group
 * without cards left out. `start`: place of the group's first card in the
 * whole grid; `total`: the group's results, also those not shown yet. */
export function firstCards(groups: readonly GridGroup[], count: number) {
  const out: (GridGroup & { start: number; total: number })[] = [];
  let start = 0;
  for (const group of groups) {
    if (start >= count) break;
    out.push({
      ...group,
      results: group.results.slice(0, count - start),
      start,
      total: group.results.length,
    });
    start += group.results.length;
  }
  return out;
}

/** Many results as the featured result cards (the cards of the chapters),
 * gridStep at a time with "Show more" ("Show all" when few remain). With `units`, the cards come by
 * programme (programmeGroups), each programme with a head that opens it;
 * without, in the order given. */
export function ResultGrid({
  results,
  units,
  query = "",
  edition,
  context,
}: {
  results: readonly ExplorerResult[];
  /** The programmes of the results; omit to keep the given order. */
  units?: readonly ProgrammeUnit[];
  query?: string;
} & Pick<VariantProps, "edition" | "context">) {
  const openResult = useOpenResult();
  const openUnit = useOpenUnit();
  const groups = useMemo(
    () =>
      units
        ? programmeGroups(results, units, query)
        : [{ unit: null, results: [...results] }],
    [results, units, query],
  );
  // A new list starts at the first step again, without animation.
  const [shown, setShown] = useState(gridStep);
  // The first card that "Show more" added: it and the cards after it come
  // in (fade and slide, staggered). Null: no card comes in.
  const [firstNew, setFirstNew] = useState<number | null>(null);
  const [source, setSource] = useState(groups);
  if (source !== groups) {
    setSource(groups);
    setShown(gridStep);
    setFirstNew(null);
  }
  // "Show more" moves focus to the first new card, not to the page body,
  // and the page does not scroll: the new cards come in under the reader.
  const list = useRef<HTMLDivElement>(null);
  const focusAt = useRef<number | null>(null);
  useEffect(() => {
    if (focusAt.current === null) return;
    list.current
      ?.querySelector<HTMLElement>(`[data-card="${focusAt.current}"] button`)
      ?.focus({ preventScroll: true });
    focusAt.current = null;
  }, [shown]);
  const showTo = (count: number) => {
    focusAt.current = shown;
    setFirstNew(shown);
    setShown(count);
  };

  const total = results.length;
  const more = gridMore(shown, total);
  // A name that more than one office uses gets its office in the head.
  const names = Map.groupBy(
    groups.flatMap((group) => (group.unit ? [group.unit] : [])),
    unitDisplayName,
  );
  return (
    <div ref={list} className="space-y-8">
      {firstCards(groups, shown).map(
        ({ unit, results: cards, start, total: all }) => {
          const name = unit ? unitDisplayName(unit) : null;
          return (
            <div key={unit?.key ?? "results"}>
              {unit && name && (
                <h3 className="text-base font-semibold text-foreground">
                  <button
                    type="button"
                    onClick={(event) => openUnit(unit, event.currentTarget)}
                    className="rounded-sm text-start underline decoration-foreground/25 underline-offset-4 hover:decoration-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {(names.get(name)?.length ?? 0) > 1 && (
                      <>{entityLabel(unit.entity)} · </>
                    )}
                    {name}
                  </button>{" "}
                  <span className="font-normal text-foreground/70 tabular-nums">
                    · {resultCountText(all)}
                  </span>
                </h3>
              )}
              <ul
                className={cn(
                  "grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3",
                  unit && "mt-3",
                )}
              >
                {cards.map((result, at) => {
                  const index = start + at;
                  const entering = firstNew !== null && index >= firstNew;
                  return (
                    <li
                      key={result.id}
                      data-card={index}
                      className={cn(
                        resultRowCell,
                        // Only when the reader allows motion.
                        entering &&
                          "motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in-0 motion-safe:fill-mode-backwards motion-safe:slide-in-from-bottom-2",
                      )}
                      style={
                        entering
                          ? {
                              animationDelay: `${revealDelay(index, firstNew)}ms`,
                            }
                          : undefined
                      }
                    >
                      <ResultCard
                        featured
                        result={result}
                        context={context}
                        edition={edition}
                        onOpen={openResult}
                        note={query ? searchMatch(result, query).note : null}
                        query={query}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        },
      )}
      {more && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <ActionPill
            icon={ArrowRight}
            onClick={() => showTo(shown + more.next)}
          >
            Show {more.next.toLocaleString("en")} more
          </ActionPill>
          {more.all !== null && (
            <ActionPill onClick={() => showTo(total)}>
              Show all {more.all.toLocaleString("en")}
            </ActionPill>
          )}
          <span className="text-sm text-foreground/70 tabular-nums">
            {shown.toLocaleString("en")} of {total.toLocaleString("en")} shown
          </span>
        </div>
      )}
    </div>
  );
}
