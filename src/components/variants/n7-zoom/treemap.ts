/** A squarified treemap (Bruls, Huizing and van Wijk, 2000), written for this
 * view so that it needs no extra dependency. Pure functions only. */

export type Rect = { x: number; y: number; w: number; h: number };

export type Weighted<T> = { item: T; value: number };

export type Placed<T> = Rect & { item: T };

/** Worst aspect ratio of a row of areas laid along a side of length `side`. */
function worst(row: number[], side: number) {
  let sum = 0;
  let max = 0;
  let min = Infinity;
  for (const area of row) {
    sum += area;
    if (area > max) max = area;
    if (area < min) min = area;
  }
  const side2 = side * side;
  const sum2 = sum * sum;
  return Math.max((side2 * max) / sum2, sum2 / (side2 * min));
}

/** Place a finished row along the shorter side of `rect`; return what is left. */
function placeRow<T>(
  row: Weighted<T>[],
  areas: number[],
  rect: Rect,
  out: Placed<T>[],
): Rect {
  const sum = areas.reduce((total, area) => total + area, 0);
  if (rect.w >= rect.h) {
    // Column on the left.
    const width = rect.h > 0 ? sum / rect.h : 0;
    let y = rect.y;
    row.forEach((entry, index) => {
      const height = width > 0 ? areas[index] / width : 0;
      out.push({ item: entry.item, x: rect.x, y, w: width, h: height });
      y += height;
    });
    return { x: rect.x + width, y: rect.y, w: rect.w - width, h: rect.h };
  }
  // Row on top.
  const height = rect.w > 0 ? sum / rect.w : 0;
  let x = rect.x;
  row.forEach((entry, index) => {
    const width = height > 0 ? areas[index] / height : 0;
    out.push({ item: entry.item, x, y: rect.y, w: width, h: height });
    x += width;
  });
  return { x: rect.x, y: rect.y + height, w: rect.w, h: rect.h - height };
}

/** Lay out positive values in `rect`, largest first. Items with a value of
 * zero or less are left out: give them a floor before calling. */
export function squarify<T>(items: Weighted<T>[], rect: Rect): Placed<T>[] {
  const entries = items
    .filter((entry) => entry.value > 0 && Number.isFinite(entry.value))
    .toSorted((a, b) => b.value - a.value);
  const total = entries.reduce((sum, entry) => sum + entry.value, 0);
  const out: Placed<T>[] = [];
  if (!entries.length || rect.w <= 0 || rect.h <= 0) return out;
  const scale = (rect.w * rect.h) / total;
  let remaining = { ...rect };
  let row: Weighted<T>[] = [];
  let areas: number[] = [];
  for (const entry of entries) {
    const area = entry.value * scale;
    const side = Math.min(remaining.w, remaining.h);
    if (!row.length || worst([...areas, area], side) <= worst(areas, side)) {
      row.push(entry);
      areas.push(area);
      continue;
    }
    remaining = placeRow(row, areas, remaining, out);
    row = [entry];
    areas = [area];
  }
  if (row.length) placeRow(row, areas, remaining, out);
  return out;
}

/** Squarify with a gap between tiles but none along the outer edge. */
export function squarifyWithGap<T>(
  items: Weighted<T>[],
  width: number,
  height: number,
  gap: number,
): Placed<T>[] {
  const half = gap / 2;
  return squarify(items, {
    x: -half,
    y: -half,
    w: width + gap,
    h: height + gap,
  }).map((tile) => ({
    ...tile,
    x: tile.x + half,
    y: tile.y + half,
    w: Math.max(0, tile.w - gap),
    h: Math.max(0, tile.h - gap),
  }));
}
