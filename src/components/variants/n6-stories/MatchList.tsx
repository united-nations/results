"use client";

import { useMemo, useState, type CSSProperties, type MouseEvent } from "react";
import { ArrowRight } from "lucide-react";
import type { ExplorerResult } from "@/lib/result-explorer";
import { resultCountText } from "@/lib/result-counts";
import { ActionPill, areaStyle } from "@/components/look";
import { ResultCard, resultRowCell } from "../shared/card";
import type { ProgrammeUnit } from "../shared/units";
import type { VariantProps } from "../types";
import {
  leadResults,
  searchMatch,
  type BudgetLevel,
  type Story,
} from "./model";
import { useOpenResult } from "./ResultNav";
import { AreaPanels, type AreaPanel } from "./AreaPanels";
import { cn } from "@/lib/utils";

type Shared = Pick<VariantProps, "edition" | "budget" | "mandates" | "context">;

/** The matches of one priority area. */
export type AreaMatch = {
  story: Story;
  results: ExplorerResult[];
  units: ProgrammeUnit[];
};

/** Cards per area before "See all" (two rows of three). */
const groupPreview = 6;
/** Cards per area on phones (one column), as the chapters' tiles. */
const groupPreviewPhone = 3;

/** "4 programmes": the end of a group's head line ("12 results from 4
 * programmes"). */
function programmeCountText(programmes: number) {
  return `${programmes.toLocaleString("en")} ${programmes === 1 ? "programme" : "programmes"}`;
}

/** The count line at the start of the list: "214 results in 7 priority
 * areas". Null without matches (the page then says that no area has
 * matching results). */
export function listCountText(results: number, areas: number) {
  if (results === 0) return null;
  return `${resultCountText(results)} in ${areas.toLocaleString("en")} ${areas === 1 ? "priority area" : "priority areas"}`;
}

/** The result list of the page when a filter or a search is set: the
 * priority areas group the matches (in report order), the other blanks of
 * the sentence filter them. No photos, no pills, no programme tiles. Each
 * group has the id of its chapter, so `#story-x` links, the dots, the
 * strip and the panel focus fallback work in both modes. */
export function MatchList({
  groups,
  query,
  forWhom,
  onBudget,
  ...shared
}: {
  /** Areas with at least one match, in report order; `units` are the
   * programmes with at least one match. */
  groups: AreaMatch[];
  query: string;
  /** The chosen "for" group, as the sentence says it; null: none. */
  forWhom: string | null;
  onBudget: (level: BudgetLevel, opener: HTMLElement | null) => void;
} & Shared) {
  return (
    <div className="space-y-12 sm:space-y-14">
      {groups.map((group) => (
        <MatchGroup
          key={group.story.id}
          group={group}
          query={query}
          forWhom={forWhom}
          onBudget={onBudget}
          {...shared}
        />
      ))}
    </div>
  );
}

function MatchGroup({
  group: { story, results, units },
  query,
  forWhom,
  onBudget,
  edition,
  budget,
  mandates,
  context,
}: {
  group: AreaMatch;
  query: string;
  forWhom: string | null;
  onBudget: (level: BudgetLevel, opener: HTMLElement | null) => void;
} & Shared) {
  const [panel, setPanel] = useState<AreaPanel | null>(null);
  const openResult = useOpenResult();
  const shown = useMemo(
    () => leadResults(results, groupPreview, edition - 2, query),
    [results, edition, query],
  );
  if (results.length === 0)
    throw new Error(`The list has an empty group: ${story.id}`);
  const headingId = `${story.id}-heading`;
  const style = {
    ...areaStyle(story.name, context),
    // The page pads scrolling by the site header; leave room for the
    // sentence band (as the chapters do).
    scrollMarginTop: "4.5rem",
  } as CSSProperties;
  // One action per group and screen: "See all" when cards are hidden,
  // else "M programmes" opens the same drawer (it groups by programme).
  const moreWide = results.length > groupPreview;
  const morePhone = results.length > groupPreviewPhone;
  const openAll = (event: MouseEvent<HTMLElement>) =>
    setPanel({ kind: "results", opener: event.currentTarget });
  const programmes = programmeCountText(units.length);
  return (
    <section id={story.id} data-story aria-labelledby={headingId} style={style}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-t border-foreground/15 pt-5">
        <div className="min-w-0">
          <span
            aria-hidden="true"
            className="block h-1 w-8 rounded-full"
            style={{ background: story.color }}
          />
          <h2
            id={headingId}
            // Focus target after a "Who it serves" pill and when a panel
            // opened from a link closes.
            tabIndex={-1}
            className="mt-2.5 rounded-sm text-xl font-bold tracking-tight text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:text-2xl"
          >
            {story.title}
          </h2>
          <p className="mt-1 text-sm text-foreground/70 tabular-nums">
            {resultCountText(results.length)} from{" "}
            {moreWide ? (
              programmes
            ) : (
              <>
                <span
                  className={cn(
                    morePhone && "md:hidden",
                    !morePhone && "hidden",
                  )}
                >
                  {programmes}
                </span>
                <button
                  type="button"
                  aria-haspopup="dialog"
                  onClick={openAll}
                  className={cn(
                    "rounded-sm font-medium text-un-blue-text underline decoration-un-blue-text/30 underline-offset-4 hover:decoration-un-blue-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                    morePhone && "hidden md:inline",
                  )}
                >
                  {programmes}
                </button>
              </>
            )}
          </p>
        </div>
        {morePhone && (
          // A wrapper hides it: ActionPill's own display would win.
          <div className={cn(!moreWide && "md:hidden")}>
            <ActionPill
              icon={ArrowRight}
              aria-haspopup="dialog"
              onClick={openAll}
            >
              See all {results.length.toLocaleString("en")} results
            </ActionPill>
          </div>
        )}
      </div>
      <ul className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((result, index) => (
          <li
            key={result.id}
            // Phones: one column, so fewer cards (as the chapter tiles).
            className={cn(
              resultRowCell,
              index >= groupPreviewPhone && "max-md:hidden",
            )}
          >
            <ResultCard
              result={result}
              context={context}
              edition={edition}
              onOpen={openResult}
              note={query ? searchMatch(result, query).note : null}
              query={query}
            />
          </li>
        ))}
      </ul>
      <AreaPanels
        story={story}
        panel={panel}
        onPanel={setPanel}
        results={results}
        units={units}
        filtered
        forWhom={forWhom}
        query={query}
        onBudget={onBudget}
        edition={edition}
        budget={budget}
        mandates={mandates}
        context={context}
      />
    </section>
  );
}
