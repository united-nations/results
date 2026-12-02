import type { ExplorerResult } from "@/lib/result-explorer";
import { displayLocationCodes } from "@/lib/result-location-coverage";
import type { SecretariatContext } from "@/lib/secretariat-context";
import world from "./world-dots.json";

/** Dot-grid world of the cards, built by scripts/build-card-world-dots.mjs. */
export const worldGrid = {
  width: world.width,
  height: world.height,
  land: world.land,
};

const countries = world.countries as Record<string, string>;
const names = world.names as Record<string, string>;

/** Grid cells [x, y] of the dots of the given ISO2 codes. */
export function countryDots(codes: string[]): [number, number][] {
  return codes
    .flatMap((code) => countries[code]?.split(",") ?? [])
    .map((pair) => pair.split(" ").map(Number) as [number, number]);
}

/** SVG path of the dots of the given ISO2 codes ("M x y h0" per dot). */
export function countryDotsPath(codes: string[]) {
  return countryDots(codes)
    .map(([x, y]) => `M${x} ${y}h0`)
    .join("");
}

export function locationName(code: string) {
  return names[code] ?? code;
}

export type Where =
  | { kind: "global"; label: string; codes: [] }
  | { kind: "places"; label: string; codes: string[]; names: string[] };

/** Plain words for a result's locations: "Global", "Sudan", "Chad and Gabon",
 * "5 countries in Africa", "24 countries". Null when the result has no
 * location tags. */
export function resultWhere(
  locations: ExplorerResult["locations"],
  context: SecretariatContext,
): Where | null {
  if (locations === "global")
    return { kind: "global", label: "Global", codes: [] };
  const codes = [...new Set(displayLocationCodes(locations ?? []))];
  if (!codes.length) return null;
  const placeNames = codes.map(locationName).sort((a, b) => a.localeCompare(b));
  if (codes.length <= 2)
    return {
      kind: "places",
      codes,
      names: placeNames,
      label: placeNames.join(" and "),
    };
  const regions = new Set(
    codes.map((code) => context.countryRegions[code]?.region ?? "?"),
  );
  const [region] = regions;
  return {
    kind: "places",
    codes,
    names: placeNames,
    label:
      regions.size === 1 && region !== "?"
        ? `${codes.length} countries in ${region}`
        : `${codes.length} countries`,
  };
}
