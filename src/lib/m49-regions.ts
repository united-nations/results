// Server only (reads files at build time).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import m49 from "../../data/m49-subregions.json";
import type { CountryRegion } from "./secretariat-context";

/** ISO2 → M49 region, through the ISO2/ISO3 pairs of the tracked world map. */
export function m49CountryRegions(): Record<string, CountryRegion> {
  const map = JSON.parse(
    readFileSync(join(process.cwd(), "public/data/world-map.geojson"), "utf8"),
  ) as { features: { properties: { ISO2?: string; ISO3?: string } }[] };
  const byIso3 = new Map<string, CountryRegion>();
  for (const [subregion, entry] of Object.entries(m49.subregions)) {
    for (const code of entry.countries)
      byIso3.set(code, { region: entry.region, subregion });
  }
  const regions: Record<string, CountryRegion> = {};
  for (const { properties } of map.features) {
    const region = properties.ISO3 && byIso3.get(properties.ISO3);
    if (properties.ISO2 && region) regions[properties.ISO2] = region;
  }
  // M49 has no own rows for these two; UN statistics include them under
  // China (Taiwan Province of China) and Serbia (Kosovo, UNSCR 1244).
  for (const [code, parent] of [
    ["TW", "CN"],
    ["XK", "RS"],
  ] as const) {
    if (!regions[code] && regions[parent]) regions[code] = regions[parent];
  }
  return regions;
}
