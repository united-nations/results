"use client";

import { useMemo, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import type { ExplorerResult } from "@/lib/result-explorer";
import { resultCountText } from "@/lib/result-counts";
import { areaStyle } from "@/components/look";
import type { ProgrammeUnit } from "../shared/units";
import type { VariantProps } from "../types";
import { leadResults, type Story } from "./model";
import { globalLineText, reachSections } from "./place-order";
import { ResultGrid } from "./ResultGrid";

type Shared = Pick<VariantProps, "edition" | "context">;

/** The matches of one priority area. */
export type AreaMatch = {
  story: Story;
  results: ExplorerResult[];
  units: ProgrammeUnit[];
};

/** "4 programmes": the end of a group's head line ("12 results from 4
 * programmes"). */
function programmeCountText(programmes: number) {
  return `${programmes.toLocaleString("en")} ${programmes === 1 ? "programme" : "programmes"}`;
}

/** "4 programmes", "4 programmes and 2 missions" or "2 missions" for
 * units of which some are peacekeeping missions (version "With
 * peacekeeping"). */
function unitCountText(units: readonly ProgrammeUnit[]) {
  const missions = units.filter((unit) => unit.headline.peacekeeping).length;
  const programmes = units.length - missions;
  const missionText = `${missions.toLocaleString("en")} ${missions === 1 ? "mission" : "missions"}`;
  if (!missions) return programmeCountText(programmes);
  if (!programmes) return missionText;
  return `${programmeCountText(programmes)} and ${missionText}`;
}

/** The count line at the start of the list: "214 results in 7 areas of
 * work", or "42 results for Argentina" in the list by reach. Null without
 * matches (the page then says that no area has matching results). */
export function listCountText(
  results: number,
  areas: number,
  placeName: string | null = null,
) {
  if (results === 0) return null;
  if (placeName) return `${resultCountText(results)} for ${placeName}`;
  return `${resultCountText(results)} in ${areas.toLocaleString("en")} ${areas === 1 ? "area of work" : "areas of work"}`;
}

/** The result list of the page when a filter or a search is set: the
 * priority areas group the matches (in report order), the other blanks of
 * the sentence filter them. No photos, no pills, no programme tiles; the
 * cards are the chapters' featured cards (ResultGrid). Each group has the
 * id of its chapter, so `#story-x` links, the dots, the strip and the
 * panel focus fallback work in both modes. */
export function MatchList({
  groups,
  query,
  place,
  globals,
  showGlobal,
  onShowGlobal,
  ...shared
}: {
  /** Areas with at least one match, in report order; `units` are the
   * programmes with at least one match. */
  groups: AreaMatch[];
  query: string;
  /** The place filter when it is one country; null: no place, a region,
   * global or untagged. */
  place: { code: string; name: string } | null;
  /** The global results that fit the other choices (offered under the
   * list by reach). */
  globals: ExplorerResult[];
  /** The global results show under the list by reach (the page keeps
   * this per country, so another country starts without them). */
  showGlobal: boolean;
  onShowGlobal: () => void;
} & Shared) {
  if (place)
    return (
      <ReachList
        place={place}
        results={groups.flatMap((group) => group.results)}
        globals={globals}
        showGlobal={showGlobal}
        onShowGlobal={onShowGlobal}
        query={query}
        {...shared}
      />
    );
  return (
    <div className="space-y-12 sm:space-y-14">
      {groups.map((group) => (
        <MatchGroup
          key={group.story.id}
          group={group}
          query={query}
          {...shared}
        />
      ))}
    </div>
  );
}

/** The matches of one area: a calm head (title, counts) and the cards by
 * programme (ResultGrid). */
function MatchGroup({
  group: { story, results, units },
  query,
  edition,
  context,
}: {
  group: AreaMatch;
  query: string;
} & Shared) {
  if (results.length === 0)
    throw new Error(`The list has an empty group: ${story.id}`);
  const headingId = `${story.id}-heading`;
  const style = {
    ...areaStyle(story.name, context),
    // The page pads scrolling by the site header; leave room for the
    // sentence band (as the chapters do).
    scrollMarginTop: "4.5rem",
  } as CSSProperties;
  return (
    <section id={story.id} data-story aria-labelledby={headingId} style={style}>
      <div className="border-t border-foreground/15 pt-5">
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
          {resultCountText(results.length)} from {unitCountText(units)}
        </p>
      </div>
      <div className="mt-5">
        <ResultGrid
          results={results}
          units={units}
          query={query}
          edition={edition}
          context={context}
        />
      </div>
    </section>
  );
}

/** One part of the list by reach: a heading, one line, then the cards. */
function ReachSection({
  id,
  heading,
  note,
  results,
  query,
  edition,
  context,
}: {
  id: string;
  heading: string;
  note: string;
  results: ExplorerResult[];
  query: string;
} & Shared) {
  return (
    <section aria-labelledby={id}>
      <div className="border-t border-foreground/15 pt-5">
        <h2
          id={id}
          tabIndex={-1}
          className="rounded-sm text-xl font-bold tracking-tight text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:text-2xl"
        >
          {heading}
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-foreground/70 tabular-nums">
          {note}
        </p>
      </div>
      {results.length > 0 && (
        <div className="mt-5">
          <ResultGrid
            results={results}
            query={query}
            edition={edition}
            context={context}
          />
        </div>
      )}
    </section>
  );
}

/** The list by reach for one country (country filter V1): "<Country>
 * only", "<Country> and other countries" (fewer countries first), then one
 * line with the global results that fit the other choices, shown on
 * request. Results without a place never match a country. The priority
 * area stays on each card (its colour and the programme). */
function ReachList({
  place,
  results,
  globals,
  showGlobal,
  onShowGlobal,
  query,
  edition,
  context,
}: {
  place: { code: string; name: string };
  results: ExplorerResult[];
  globals: ExplorerResult[];
  showGlobal: boolean;
  onShowGlobal: () => void;
  query: string;
} & Pick<Shared, "edition" | "context">) {
  // The button goes when the global results show: focus moves to their
  // heading, not to the page body.
  const showGlobals = () => {
    flushSync(onShowGlobal);
    document.getElementById("place-global-heading")?.focus();
  };
  const { only, shared } = useMemo(
    () =>
      reachSections(leadResults(results, results.length, edition - 2, query)),
    [results, edition, query],
  );
  const globalOrder = useMemo(
    () =>
      showGlobal
        ? leadResults(globals, globals.length, edition - 2, query)
        : [],
    [showGlobal, globals, edition, query],
  );
  const common = { query, edition, context };
  return (
    <div className="space-y-12 sm:space-y-14">
      {/* No empty section: with no result for the country alone, the
          shared section comes first and says so (owner review, 15 Dec). */}
      {only.length > 0 && (
        <ReachSection
          id="place-heading"
          heading={`${place.name} only`}
          note={`${resultCountText(only.length)} for ${place.name} alone.`}
          results={only}
          {...common}
        />
      )}
      {shared.length > 0 && (
        <ReachSection
          id={only.length > 0 ? "place-shared-heading" : "place-heading"}
          heading={`${place.name} and other countries`}
          note={
            only.length > 0
              ? `${resultCountText(shared.length)}, fewer countries first.`
              : `No result is for ${place.name} alone. ${resultCountText(shared.length)} that include it, fewer countries first.`
          }
          results={shared}
          {...common}
        />
      )}
      {globals.length > 0 &&
        (showGlobal ? (
          <ReachSection
            id="place-global-heading"
            heading="Global results"
            note={globalLineText(globals.length)}
            results={globalOrder}
            {...common}
          />
        ) : (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-foreground/15 pt-5 text-sm text-foreground/75 tabular-nums">
            <span>{globalLineText(globals.length)}</span>
            <button
              type="button"
              onClick={showGlobals}
              className="rounded-sm font-medium text-un-blue-text underline decoration-un-blue-text/30 underline-offset-4 hover:decoration-un-blue-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {globals.length === 1 ? "Show it" : "Show them"}
            </button>
          </p>
        ))}
    </div>
  );
}
