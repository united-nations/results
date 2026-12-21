"use client";

/* All results of one area of work on the page: the view of the area
 * filter (the sentence's topic, `?about=`), in place of the chapters or
 * the list while the topic is set (owner, 18 Dec 2026, option B).
 *
 * Props:
 * - story: the area (Story of model.ts); its `units` give the programmes.
 * - results: the area's results that every other filter keeps (the
 *   view's matches). Each must be in one of story.units.
 * - query: the free-text search (marks the words on the cards); default "".
 * - edition, context: as for every result card (VariantProps).
 * - onClear: all areas of work (the view clears only the topic; the other
 *   filters stay).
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
  const { programmes, missions } = useMemo(() => {
    const ids = new Set(results.map((result) => result.id));
    const shown = story.units.filter((unit) =>
      unit.results.some((result) => ids.has(result.id)),
    );
    // Peacekeeping missions (version "With peacekeeping") are counted apart.
    const missions = shown.filter((unit) => unit.headline.peacekeeping).length;
    return { programmes: shown.length - missions, missions };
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
            {programmes > 0 &&
              `${programmes.toLocaleString("en")} ${programmes === 1 ? "programme" : "programmes"}`}
            {programmes > 0 && missions > 0 && " and "}
            {missions > 0 &&
              `${missions.toLocaleString("en")} ${missions === 1 ? "mission" : "missions"}`}
          </p>
        </div>
        <ActionPill onClick={onClear}>All areas of work</ActionPill>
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
