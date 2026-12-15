"use client";

import { useMemo, useState, type CSSProperties, type MouseEvent } from "react";
import { flushSync } from "react-dom";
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
import {
  byFewerCountries,
  countryCount,
  globalLineText,
  placeSpecificMax,
  reachSections,
} from "./place-order";
import { AreaPanels, type AreaPanel } from "./AreaPanels";
import type { PlaceVersion } from "../ResultsPrototypeBar";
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
 * areas", or "42 results for Argentina" in the list by reach. Null without
 * matches (the page then says that no area has matching results). */
export function listCountText(
  results: number,
  areas: number,
  placeName: string | null = null,
) {
  if (results === 0) return null;
  if (placeName) return `${resultCountText(results)} for ${placeName}`;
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
  place,
  layout,
  globals,
  showGlobal,
  onShowGlobal,
  onBudget,
  ...shared
}: {
  /** Areas with at least one match, in report order; `units` are the
   * programmes with at least one match. */
  groups: AreaMatch[];
  query: string;
  /** The chosen "for" group, as the sentence says it; null: none. */
  forWhom: string | null;
  /** The place filter when it is one country; null: no place, a region,
   * global or untagged. */
  place: { code: string; name: string } | null;
  /** With one country: "reach" (default) or "areas" (the layout before,
   * extended profile only; ResultsPrototypeBar). */
  layout: PlaceVersion;
  /** The global results that fit the other choices (offered under the
   * list by reach). */
  globals: ExplorerResult[];
  /** The global results show under the list by reach (the page keeps
   * this per country, so another country starts without them). */
  showGlobal: boolean;
  onShowGlobal: () => void;
  onBudget: (level: BudgetLevel, opener: HTMLElement | null) => void;
} & Shared) {
  if (place && layout === "reach")
    return (
      <ReachList
        place={place}
        results={groups.flatMap((group) => group.results)}
        globals={globals}
        showGlobal={showGlobal}
        onShowGlobal={onShowGlobal}
        query={query}
        edition={shared.edition}
        context={shared.context}
      />
    );
  return (
    <div className="space-y-12 sm:space-y-14">
      {place && (
        <PlaceSection
          place={place}
          groups={groups}
          query={query}
          edition={shared.edition}
          context={shared.context}
        />
      )}
      {groups.map((group) => (
        <MatchGroup
          key={group.story.id}
          group={group}
          query={query}
          forWhom={forWhom}
          place={place}
          onBudget={onBudget}
          {...shared}
        />
      ))}
    </div>
  );
}

/** The results of a list that are "for" the place: tagged with at most
 * placeSpecificMax countries, in the order of the cards. */
function placeSpecific(
  results: ExplorerResult[],
  edition: number,
  query: string,
) {
  return byFewerCountries(
    leadResults(results, results.length, edition - 2, query),
  ).filter((result) => (countryCount(result) ?? Infinity) <= placeSpecificMax);
}

/** With one country as the place: first the results for that country
 * (tagged with at most placeSpecificMax countries), across the areas; the
 * area groups below hold every match, the others first (fewer countries
 * first), so the first cards of a group are not the ones above. Six cards
 * (three on phones), then "Show all". No section when every match is for
 * the place: the area groups then say it all. Without such results, one
 * line says so, so that the reader knows why the list starts with results
 * for large groups of countries. */
function PlaceSection({
  place,
  groups,
  query,
  edition,
  context,
}: {
  place: { code: string; name: string };
  groups: AreaMatch[];
  query: string;
} & Pick<Shared, "edition" | "context">) {
  const openResult = useOpenResult();
  const [open, setOpen] = useState(false);
  const specific = useMemo(
    () =>
      placeSpecific(
        groups.flatMap((group) => group.results),
        edition,
        query,
      ),
    [groups, edition, query],
  );
  const total = groups.reduce((sum, group) => sum + group.results.length, 0);
  if (specific.length === total) return null;
  const few = `alone or with up to ${placeSpecificMax - 1} other countries`;
  const shown = open ? specific : specific.slice(0, groupPreview);
  const hidden = specific.length > (open ? Infinity : groupPreviewPhone);
  return (
    <section aria-labelledby="place-heading">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-t border-foreground/15 pt-5">
        <div className="min-w-0">
          <h2
            id="place-heading"
            tabIndex={-1}
            className="rounded-sm text-xl font-bold tracking-tight text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:text-2xl"
          >
            For {place.name}
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-foreground/70">
            {specific.length > 0
              ? `${resultCountText(specific.length)} for ${place.name} ${few}. Below: all ${resultCountText(total)} by priority area.`
              : `No result is for ${place.name} ${few}. ${total === 1 ? "The result below covers" : `The ${resultCountText(total)} below cover`} ${place.name} as part of a larger group of countries.`}
          </p>
        </div>
        {hidden && (
          <div className={cn(specific.length <= groupPreview && "md:hidden")}>
            <ActionPill
              icon={ArrowRight}
              aria-expanded={false}
              onClick={() => setOpen(true)}
            >
              Show all {specific.length.toLocaleString("en")} results
            </ActionPill>
          </div>
        )}
      </div>
      {specific.length > 0 && (
        <ul className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((result, index) => (
            <li
              key={result.id}
              className={cn(
                resultRowCell,
                !open && index >= groupPreviewPhone && "max-md:hidden",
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
      )}
    </section>
  );
}

/** An area group under a place section: the results that are not in the
 * section first (fewer countries first), then those that are. */
function placeGroupOrder(
  results: ExplorerResult[],
  edition: number,
  query: string,
) {
  const order = byFewerCountries(
    leadResults(results, results.length, edition - 2, query),
  );
  const specific = new Set(placeSpecific(results, edition, query));
  // Every match for the place: no section above, keep the order.
  if (specific.size === results.length) return order;
  return [
    ...order.filter((result) => !specific.has(result)),
    ...order.filter((result) => specific.has(result)),
  ];
}

function MatchGroup({
  group: { story, results, units },
  query,
  forWhom,
  place,
  onBudget,
  edition,
  budget,
  mandates,
  context,
}: {
  group: AreaMatch;
  query: string;
  forWhom: string | null;
  place: { code: string; name: string } | null;
  onBudget: (level: BudgetLevel, opener: HTMLElement | null) => void;
} & Shared) {
  const [panel, setPanel] = useState<AreaPanel | null>(null);
  const openResult = useOpenResult();
  const shown = useMemo(
    () =>
      place
        ? placeGroupOrder(results, edition, query).slice(0, groupPreview)
        : leadResults(results, groupPreview, edition - 2, query),
    [results, edition, query, place],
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

/** One part of the list by reach: a heading, one line, then the cards (six,
 * three on phones) and "Show all". */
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
} & Pick<Shared, "edition" | "context">) {
  const openResult = useOpenResult();
  const [open, setOpen] = useState(false);
  const shown = open ? results : results.slice(0, groupPreview);
  const hidden = !open && results.length > groupPreviewPhone;
  return (
    <section aria-labelledby={id}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-t border-foreground/15 pt-5">
        <div className="min-w-0">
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
        {hidden && (
          <div className={cn(results.length <= groupPreview && "md:hidden")}>
            <ActionPill
              icon={ArrowRight}
              aria-expanded={false}
              onClick={() => setOpen(true)}
            >
              Show all {results.length.toLocaleString("en")} results
            </ActionPill>
          </div>
        )}
      </div>
      {results.length > 0 && (
        <ul className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((result, index) => (
            <li
              key={result.id}
              className={cn(
                resultRowCell,
                !open && index >= groupPreviewPhone && "max-md:hidden",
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
