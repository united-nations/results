/* The peacekeeping map, projected at build time (server only): the land
 * of the bundled world map (public/data/world-map.geojson, UNDP, MIT)
 * clipped to one frame from West Africa to Iran, a small inset for Haiti, and one
 * point per mission (data/peacekeeping-places.json, from Open UN). The
 * page gets SVG paths, not the 787 KB file. No country is shaded: several
 * missions work in areas without a country of their own (Abyei, the
 * Golan, Kosovo, Western Sahara). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  fitBox,
  project,
  projectWorld,
  type WorldMap,
} from "@/components/country-teams/geo";
import type { MissionKind } from "./peacekeeping";
import placesFile from "../../data/peacekeeping-places.json";
import labelsFile from "../../data/peacekeeping-map-labels.json";

/** Open UN's kind of a place, in the order of its
 * peacekeepingAccountKind (src/lib/peacekeepingBudgetRows.ts): the budget
 * category first, then UNSOS by code, then the map kind. */
export function kindOf(
  code: string,
  place: { kind: string; budgetCategory?: string },
): MissionKind {
  if (place.budgetCategory === "field_mission") return "mission";
  if (place.budgetCategory === "support_center") return "service-centre";
  if (place.budgetCategory === "support_office" || code === "UNSOS")
    return "support-office";
  if (place.kind === "support") return "service-centre";
  if (["RSCE", "UNGSC", "UNLB"].includes(code)) return "service-centre";
  return "mission";
}

export type MapPoint = {
  id: string;
  x: number;
  y: number;
  kind: MissionKind;
  area: string;
  note?: string;
  label: { dx: number; dy: number; anchor: "start" | "end"; leader?: boolean };
};

/** A small map for a mission outside the main frame (UNSOH in Haiti),
 * at its own scale, drawn in a box of the main map. */
export type MapInset = {
  /** The mission key (used in the SVG clip id). */
  id: string;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  land: string;
};

export type PeacekeepingMapData = {
  width: number;
  height: number;
  land: string;
  insets: MapInset[];
  points: MapPoint[];
  placement: string;
  source: string;
};

const WIDTH = 1000;
const RATIO = 2;

type Place = {
  code: string;
  kind: string;
  budgetCategory?: string;
  area: string;
  displayArea?: string;
  note?: string;
  lat: number;
  long: number;
};

type Box = [number, number, number, number];
type Frame = { x: number; y: number; width: number; height: number };

/** The land of the world map in a frame: a lon/lat box fitted into
 * `frame` (map units), rings outside it left out, rounded to 1 unit. */
function landIn(world: WorldMap, box: Box, frame: Frame) {
  const view = fitBox(box, 0, frame.width / frame.height);
  const k = frame.width / view.width;
  const local = (x: number, y: number) =>
    [frame.x + (x - view.x) * k, frame.y + (y - view.y) * k] as const;
  const near = (x: number, y: number) =>
    x > frame.x - 40 &&
    x < frame.x + frame.width + 40 &&
    y > frame.y - 40 &&
    y < frame.y + frame.height + 40;
  const land: string[] = [];
  for (const country of projectWorld(world)) {
    for (const ring of country.path.split("Z")) {
      if (!ring) continue;
      const pts = ring
        .slice(1)
        .split("L")
        .map((p) => p.split(" ").map(Number) as [number, number])
        .map(([x, y]) => local(x, y));
      if (!pts.some(([x, y]) => near(x, y))) continue;
      let d = "";
      let last = "";
      for (const [x, y] of pts) {
        const point = `${Math.round(x)} ${Math.round(y)}`;
        if (point === last) continue;
        d += `${d ? "L" : "M"}${point}`;
        last = point;
      }
      if (d.split("L").length > 2) land.push(`${d}Z`);
    }
  }
  const inside = (x: number, y: number) =>
    x >= frame.x &&
    x <= frame.x + frame.width &&
    y >= frame.y &&
    y <= frame.y + frame.height;
  return { land: land.join(""), local, inside };
}

type InsetLayout = Frame & { title: string; box: Box };

export function peacekeepingMap(missionIds: string[]): PeacekeepingMapData {
  const world = JSON.parse(
    readFileSync(join(process.cwd(), "public/data/world-map.geojson"), "utf8"),
  ) as WorldMap;
  const height = WIDTH / RATIO;
  const main = landIn(world, labelsFile.frame as Box, {
    x: 0,
    y: 0,
    width: WIDTH,
    height,
  });
  const insetLayouts = labelsFile.insets as unknown as Record<
    string,
    InsetLayout
  >;
  const insets = new Map(
    Object.entries(insetLayouts).map(([id, layout]) => [
      id,
      { layout, frame: landIn(world, layout.box, layout) },
    ]),
  );
  const places = placesFile.places as Record<string, Place>;
  const labels = labelsFile.labels as Record<string, MapPoint["label"]>;
  const points = missionIds.map((id) => {
    const place = places[id];
    const label = labels[id];
    if (!place || !label)
      throw new Error(`No map place or label for mission "${id}".`);
    const frame = insets.get(id)?.frame ?? main;
    const [x, y] = frame.local(...project(place.long, place.lat));
    if (!frame.inside(x, y))
      throw new Error(`Mission "${id}" is outside its map frame.`);
    return {
      id,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      kind: kindOf(place.code, place),
      area: place.displayArea ?? place.area,
      ...(place.note ? { note: place.note } : {}),
      label,
    };
  });
  return {
    width: WIDTH,
    height,
    land: main.land,
    insets: [...insets.entries()].map(([id, { layout, frame }]) => ({
      id,
      title: layout.title,
      x: layout.x,
      y: layout.y,
      width: layout.width,
      height: layout.height,
      land: frame.land,
    })),
    points,
    placement: placesFile.meta.placement,
    source: placesFile.meta.source,
  };
}
