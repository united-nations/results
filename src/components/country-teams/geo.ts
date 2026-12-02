/* Equal Earth projection and SVG paths for the country-team map. Plain
   maths, no map library: the map only needs shapes, a zoom per region and a
   centre point per country. */

export type WorldFeature = {
  type: "Feature";
  properties: {
    ISO3: string;
    ISO2: string;
    NAME: string;
    LAT: number;
    LON: number;
  };
  geometry:
    | { type: "Polygon"; coordinates: number[][][] }
    | { type: "MultiPolygon"; coordinates: number[][][][] };
};
export type WorldMap = { type: "FeatureCollection"; features: WorldFeature[] };

const A1 = 1.340264;
const A2 = -0.081106;
const A3 = 0.000893;
const A4 = 0.003796;
const M = Math.sqrt(3) / 2;
/** World width in SVG units. */
export const WORLD_WIDTH = 1000;
const SCALE = WORLD_WIDTH / (2 * 2.7066);

/** Longitude in degrees around a centre meridian, wrapped to ±180. */
function wrap(longitude: number) {
  return ((((longitude + 180) % 360) + 360) % 360) - 180;
}

/** [x, y] in SVG units; the world is 0…1000 wide, north up. */
export function project(
  longitude: number,
  latitude: number,
  centre = 0,
): [number, number] {
  const lambda = (wrap(longitude - centre) * Math.PI) / 180;
  const phi = (latitude * Math.PI) / 180;
  const theta = Math.asin(M * Math.sin(phi));
  const t2 = theta * theta;
  const t6 = t2 * t2 * t2;
  const x =
    (2 * Math.sqrt(3) * lambda * Math.cos(theta)) /
    (3 * (9 * A4 * t6 * t2 + 7 * A3 * t6 + 3 * A2 * t2 + A1));
  const y =
    A4 * t6 * t2 * theta + A3 * t6 * theta + A2 * t2 * theta + A1 * theta;
  return [WORLD_WIDTH / 2 + x * SCALE, 250 - y * SCALE];
}

/** Top and bottom of the drawn world: 84° N to 57° S (no Antarctica). */
export const WORLD_TOP = project(0, 84)[1];
export const WORLD_BOTTOM = project(0, -57)[1];
export const WORLD_HEIGHT = WORLD_BOTTOM - WORLD_TOP;

export type ProjectedCountry = {
  iso3: string;
  path: string;
  /** Projected centre of the label point of the data. */
  centre: [number, number];
  /** Diagonal of the projected bounding box; small ones get a dot. */
  size: number;
};

/** SVG paths of every feature for a centre meridian. Rings that would cross
 * the seam of a rotated map are left out (they are far from the view that
 * uses the rotation). */
export function projectWorld(map: WorldMap, centre = 0): ProjectedCountry[] {
  return map.features
    .filter(({ properties }) => properties.ISO2 !== "AQ")
    .map(({ properties, geometry }) => {
      const polygons =
        geometry.type === "Polygon"
          ? [geometry.coordinates]
          : geometry.coordinates;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      const parts: string[] = [];
      for (const polygon of polygons) {
        for (const ring of polygon) {
          let seam = false;
          let previous: number | undefined;
          for (const [longitude] of ring) {
            const shifted = wrap(longitude - centre);
            if (previous !== undefined && Math.abs(shifted - previous) > 180)
              seam = true;
            previous = shifted;
          }
          if (seam) continue;
          let d = "";
          let last = "";
          for (const [longitude, latitude] of ring) {
            const [x, y] = project(longitude, latitude, centre);
            const point = `${x.toFixed(1)} ${y.toFixed(1)}`;
            if (point === last) continue;
            d += `${d ? "L" : "M"}${point}`;
            last = point;
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minY = Math.min(minY, y);
            maxY = Math.max(maxY, y);
          }
          if (d) parts.push(`${d}Z`);
        }
      }
      return {
        iso3: properties.ISO3,
        path: parts.join(""),
        centre: project(properties.LON, properties.LAT, centre),
        size: Number.isFinite(minX) ? Math.hypot(maxX - minX, maxY - minY) : 0,
      };
    })
    .filter((country) => country.path);
}

export type View = { x: number; y: number; width: number; height: number };

/** The world view, and a view that fits a lon/lat box into the world's
 * aspect ratio (with a margin). */
export const worldView: View = {
  x: 0,
  y: WORLD_TOP,
  width: WORLD_WIDTH,
  height: WORLD_HEIGHT,
};

export function fitBox(
  [west, south, east, north]: [number, number, number, number],
  centre = 0,
  ratio = WORLD_WIDTH / WORLD_HEIGHT,
): View {
  const points: [number, number][] = [];
  for (let step = 0; step <= 8; step++) {
    const longitude = west + ((east - west) * step) / 8;
    const latitude = south + ((north - south) * step) / 8;
    points.push(
      project(longitude, south, centre),
      project(longitude, north, centre),
      project(west, latitude, centre),
      project(east, latitude, centre),
    );
  }
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  let width = Math.max(...xs) - Math.min(...xs);
  let height = Math.max(...ys) - Math.min(...ys);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  width *= 1.08;
  height *= 1.08;
  if (width / height > ratio) height = width / ratio;
  else width = height * ratio;
  return { x: cx - width / 2, y: cy - height / 2, width, height };
}

/** A view grown to an aspect ratio around its centre. */
export function withAspect(view: View, ratio: number): View {
  let { width, height } = view;
  if (width / height > ratio) height = width / ratio;
  else width = height * ratio;
  return {
    x: view.x + (view.width - width) / 2,
    y: view.y + (view.height - height) / 2,
    width,
    height,
  };
}
