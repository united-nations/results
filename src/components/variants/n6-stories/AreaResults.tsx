"use client";

/* All results of one area of work on the page (?area=<story id>), in place
 * of the old "See all" drawer. The view mounts it in place of the chapters
 * while ?area= is set.
 *
 * Props:
 * - story: the area (Story of model.ts); its `units` give the programmes.
 * - results: the area's results to show, already filtered by the view
 *   (all of story.results when nothing else is set). Each must be in one
 *   of story.units.
 * - query: the free-text search, if the view keeps it with ?area= (marks
 *   the words on the cards); default "".
 * - edition, context: as for every result card (VariantProps).
 * - onClear: back to all areas (the view removes ?area=; a history
 *   entry, or history.back()).
 *
 * Needs ResultNavProvider and PanelNavProvider above it (cards open the
 * result panel, programme heads the programme panel). The section has the
 * chapter's id (`story.id`, data-story) and its heading the id
 * `${story.id}-heading` with tabIndex -1, so the view can focus it on
 * arrival as it does for a chapter or a list group. */

import { useMemo, type CSSProperties } from "react";
import type { ExplorerResult } from "@/lib/result-explorer";
import { resultCountText } from "@/lib/result-counts";
import { ActionPill, areaStyle } from "@/components/look";
import type { VariantProps } from "../types";
import type { Story } from "./model";
import { ResultGrid } from "./ResultGrid";

export type AreaResultsProps = {
  story: Story;
  results: readonly ExplorerResult[];
  query?: string;
  onClear: () => void;
} & Pick<VariantProps, "edition" | "context">;

export function AreaResults({
  story,
  results,
  query = "",
  onClear,
  edition,
  context,
}: AreaResultsProps) {
  const programmes = useMemo(() => {
    const ids = new Set(results.map((result) => result.id));
    return story.units.filter((unit) =>
      unit.results.some((result) => ids.has(result.id)),
    ).length;
  }, [story.units, results]);
  const headingId = `${story.id}-heading`;
  const style = {
    ...areaStyle(story.name, context),
    // The page pads scrolling by the site header; leave room for the
    // sentence band (as the chapters do).
    scrollMarginTop: "4.5rem",
  } as CSSProperties;
  return (
    <section id={story.id} data-story aria-labelledby={headingId} style={style}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t border-foreground/15 pt-5">
        <div className="min-w-0">
          <span
            aria-hidden="true"
            className="block h-1 w-8 rounded-full"
            style={{ background: story.color }}
          />
          <h2
            id={headingId}
            tabIndex={-1}
            className="mt-2.5 rounded-sm text-2xl font-bold tracking-tight text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:text-3xl"
          >
            {story.title}
          </h2>
          <p className="mt-1 text-sm text-foreground/70 tabular-nums">
            {resultCountText(results.length)} from{" "}
            {programmes.toLocaleString("en")}{" "}
            {programmes === 1 ? "programme" : "programmes"}
          </p>
        </div>
        <ActionPill onClick={onClear}>Back to all areas of work</ActionPill>
      </div>
      <div className="mt-6">
        {results.length > 0 ? (
          <ResultGrid
            results={results}
            units={story.units}
            query={query}
            edition={edition}
            context={context}
          />
        ) : (
          <p className="text-foreground/75">
            No results in this area of work match.
          </p>
        )}
      </div>
    </section>
  );
}
