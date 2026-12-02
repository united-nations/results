// Builds the small dot-grid world map of the result cards from
// public/data/world-map.geojson: one dot per grid cell whose centre is on
// land, the country of each dot, and one dot for each country too small to
// own a cell, and the UN names of the result tag locations. Run: node scripts/build-card-world-dots.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const out = join(root, "src/components/variants/shared/card/world-dots.json");
const step = 5; // degrees per cell
const north = 80;
const south = -55; // leave out Antarctica
const cols = 360 / step;
const rows = (north - south) / step;

const names = JSON.parse(
  readFileSync(join(root, "data/result-locations.json"), "utf8"),
);
// UN names (UN M49 / UNTERM) where the tag list uses other forms.
const unNames = {
  GB: "United Kingdom of Great Britain and Northern Ireland",
  NL: "Netherlands (Kingdom of the)",
  TR: "Türkiye",
  TW: "Taiwan Province of China",
  FK: "Falkland Islands (Malvinas)",
  VI: "United States Virgin Islands",
};
const map = JSON.parse(
  readFileSync(join(root, "public/data/world-map.geojson"), "utf8"),
);

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

function inPolygon(x, y, polygon) {
  return (
    inRing(x, y, polygon[0]) &&
    polygon.slice(1).every((hole) => !inRing(x, y, hole))
  );
}

const countries = map.features
  .filter((feature) => feature.properties.ISO2 && feature.geometry)
  .map((feature) => {
    const { geometry, properties } = feature;
    const polygons =
      geometry.type === "Polygon"
        ? [geometry.coordinates]
        : geometry.coordinates;
    const points = polygons.flat(2);
    const xs = points.map((point) => point[0]);
    const ys = points.map((point) => point[1]);
    return {
      code: properties.ISO2,
      lon: properties.LON,
      lat: properties.LAT,
      polygons,
      box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    };
  });

const cell = (lon, lat) => [
  Math.min(cols - 1, Math.max(0, Math.floor((lon + 180) / step))),
  Math.min(rows - 1, Math.max(0, Math.floor((north - lat) / step))),
];

const owner = new Map(); // "x,y" → ISO2
for (let row = 0; row < rows; row++) {
  for (let col = 0; col < cols; col++) {
    const lon = -180 + (col + 0.5) * step;
    const lat = north - (row + 0.5) * step;
    const country = countries.find(
      ({ box, polygons }) =>
        lon >= box[0] &&
        lon <= box[2] &&
        lat >= box[1] &&
        lat <= box[3] &&
        polygons.some((polygon) => inPolygon(lon, lat, polygon)),
    );
    if (country) owner.set(`${col},${row}`, country.code);
  }
}

const dots = new Map(); // ISO2 → [[x, y]]
for (const [key, code] of owner) {
  const list = dots.get(code) ?? [];
  list.push(key.split(",").map(Number));
  dots.set(code, list);
}
// Small countries and islands: the cell of their centroid.
for (const { code, lon, lat } of countries) {
  if (dots.has(code) || typeof lon !== "number" || lat < south) continue;
  dots.set(code, [cell(lon, lat)]);
}

const path = (points) => points.map(([x, y]) => `M${x} ${y}h0`).join("");
const data = {
  source: "public/data/world-map.geojson",
  step,
  north,
  width: cols,
  height: rows,
  /** SVG path of every land dot (round line caps draw the dots). */
  land: path([...owner.keys()].map((key) => key.split(",").map(Number))),
  /** Dots of each country by ISO2 code, as "x y" pairs joined by ",". */
  countries: Object.fromEntries(
    [...dots]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([code, points]) => [
        code,
        points.map(([x, y]) => `${x} ${y}`).join(","),
      ]),
  ),
  /** Location names of the result tags (data/result-locations.json). */
  names: Object.fromEntries(
    Object.entries(names).map(([code, entry]) => [
      code,
      unNames[code] ?? entry.name,
    ]),
  ),
};
writeFileSync(out, `${JSON.stringify(data, null, 2)}\n`);
console.log(
  `${owner.size} land dots, ${dots.size} countries, ${JSON.stringify(data).length} bytes → ${out}`,
);
