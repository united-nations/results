"use client";

import { PrototypeBar } from "@/components/prototype/PrototypeBar";
import { SHOW_PREVIEW, SHOW_VERSIONS } from "@/lib/site-variant";
import { cn } from "@/lib/utils";
import { sentenceParamKeys } from "./shared/sentence/sentence-filter";
import { updateUrlParams, useUrlSearch } from "./shared/sentence/url-state";

/** The Results page has one view (Priority areas, n6-stories; owner, 10 Dec
 * 2026: the earlier versions and the other views are gone). The bar keeps
 * the side-panel style (the background switch was removed on 15 Dec 2026:
 * the page is white).
 *
 * One choice in the extended profile, for comparison (plan of 15 Dec 2026,
 * §3.9): the list for one country. "By reach" (default, and the only
 * version elsewhere): "<Country> only", then "<Country> and other
 * countries", then a line that offers the global results. "By priority
 * area" (`?view=areas`): the layout before, "For <country>" and then the
 * priority areas; both versions have the reach badge on every card. */
const switches = ["panel"] as const;

export type PlaceVersion = "reach" | "areas";

export const defaultPlaceVersion: PlaceVersion = "reach";

const versions: {
  id: PlaceVersion;
  group: "place";
  label: string;
  description: string;
}[] = [
  {
    id: "reach",
    group: "place",
    label: "By reach",
    description:
      "With one country as the place: the results for that country only, then those for it and other countries; the global results on request.",
  },
  {
    id: "areas",
    group: "place",
    label: "By area of work",
    description:
      "With one country as the place: “For <country>” (up to 5 countries), then all matches by area of work.",
  },
];

const groups = [{ id: "place", label: "One country:" }] as const;

/** The version of the country list in a query string ("" while the URL is
 * not read). Outside the extended profile always the default. */
export function placeVersionFrom(search: string): PlaceVersion {
  if (!SHOW_VERSIONS) return defaultPlaceVersion;
  const id = new URLSearchParams(search).get("view");
  return (
    versions.find((version) => version.id === id)?.id ?? defaultPlaceVersion
  );
}

/** The peacekeeping results join the page with `?pk=with` (preview of
 * the extended profile only; docs/peacekeeping/PLAN.md §9). */
export const peacekeepingVersionShown = SHOW_VERSIONS && SHOW_PREVIEW;

export function peacekeepingFrom(search: string) {
  return (
    peacekeepingVersionShown && new URLSearchParams(search).get("pk") === "with"
  );
}

const pkOptions = [
  {
    id: false,
    label: "Programme budget",
    description: "The results of the programme budget only.",
  },
  {
    id: true,
    label: "With peacekeeping",
    description:
      "Also the results of the peacekeeping missions and support offices in 2024/25 (their budget reports), under Peace and security.",
  },
] as const;

/** "Peacekeeping:" in the bar. It keeps every other parameter (the
 * filter, the place version, an open panel). */
function PeacekeepingSwitch() {
  const on = peacekeepingFrom(useUrlSearch());
  return (
    <div
      role="radiogroup"
      aria-label="Peacekeeping"
      className="flex shrink-0 items-center gap-1"
    >
      <span className="me-1.5 text-xs whitespace-nowrap text-white/50">
        Peacekeeping:
      </span>
      {pkOptions.map((option) => {
        const selected = option.id === on;
        return (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={selected}
            title={option.description}
            onClick={() =>
              updateUrlParams({ pk: option.id ? "with" : null })
            }
            className={cn(
              "inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-xs whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue",
              selected
                ? "bg-white font-semibold text-[#1b1a17] shadow-sm"
                : "text-white/80 ring-1 ring-white/15 ring-inset hover:bg-white/10 hover:text-white",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

const carry = [...sentenceParamKeys, "pk"];

/** The prototype bar, rendered above the site header. A switch keeps the
 * filter of the page. */
export function ResultsPrototypeBar() {
  return (
    <PrototypeBar
      options={versions}
      groups={groups}
      defaultId={defaultPlaceVersion}
      carry={carry}
      switches={switches}
    >
      {peacekeepingVersionShown && <PeacekeepingSwitch />}
    </PrototypeBar>
  );
}
