"use client";

import { PrototypeBar } from "@/components/prototype/PrototypeBar";
import { SHOW_VERSIONS } from "@/lib/site-variant";
import { sentenceParamKeys } from "./shared/sentence/sentence-filter";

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
    label: "By priority area",
    description:
      "With one country as the place: “For <country>” (up to 5 countries), then all matches by priority area.",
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

/** The prototype bar, rendered above the site header. A switch keeps the
 * filter of the page. */
export function ResultsPrototypeBar() {
  return (
    <PrototypeBar
      options={versions}
      groups={groups}
      defaultId={defaultPlaceVersion}
      carry={sentenceParamKeys}
      switches={switches}
    />
  );
}
