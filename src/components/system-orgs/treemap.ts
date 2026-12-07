export type Rect = { x: number; y: number; w: number; h: number };

/** Squarified treemap (Bruls, Huizing, van Wijk 2000): rectangles whose
 * areas are proportional to `values`, close to square, largest first.
 * Returns one rect per input value, in input order. */
export function squarify(values: number[], frame: Rect): Rect[] {
  const order = values
    .map((value, index) => ({ value: Math.max(0, value), index }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value);
  const out: Rect[] = values.map(() => ({
    x: frame.x,
    y: frame.y,
    w: 0,
    h: 0,
  }));
  const sum = order.reduce((total, item) => total + item.value, 0);
  if (!sum) return out;
  const scale = (frame.w * frame.h) / sum;
  let rest = { ...frame };
  let row: { value: number; index: number }[] = [];

  const worst = (items: typeof row, side: number) => {
    const areas = items.map((item) => item.value * scale);
    const total = areas.reduce((a, b) => a + b, 0);
    const max = Math.max(...areas);
    const min = Math.min(...areas);
    return Math.max(
      (side * side * max) / (total * total),
      (total * total) / (side * side * min),
    );
  };

  const layRow = (items: typeof row) => {
    const area = items.reduce((total, item) => total + item.value * scale, 0);
    const horizontal = rest.w >= rest.h; // stack along the short side
    if (horizontal) {
      const width = area / rest.h;
      let y = rest.y;
      for (const item of items) {
        const h = (item.value * scale) / width;
        out[item.index] = { x: rest.x, y, w: width, h };
        y += h;
      }
      rest = { x: rest.x + width, y: rest.y, w: rest.w - width, h: rest.h };
    } else {
      const height = area / rest.w;
      let x = rest.x;
      for (const item of items) {
        const w = (item.value * scale) / height;
        out[item.index] = { x, y: rest.y, w, h: height };
        x += w;
      }
      rest = { x: rest.x, y: rest.y + height, w: rest.w, h: rest.h - height };
    }
  };

  for (const item of order) {
    const side = Math.min(rest.w, rest.h);
    if (!row.length || worst([...row, item], side) <= worst(row, side)) {
      row.push(item);
    } else {
      layRow(row);
      row = [item];
    }
  }
  if (row.length) layRow(row);
  return out;
}

/** Squarified treemap with a gap of `gap` between neighbours, whose
 * VISIBLE rectangles (the cells net of the gaps) have areas proportional
 * to `values`. A fixed gap takes a larger share from a small cell than
 * from a large one, so the cells are laid out on corrected weights,
 * found by a few rounds of fixed-point iteration (stops at 0.1 % error).
 * Returns the visible rect of each value, in input order; together with
 * the gaps they fill `frame` exactly. */
export function squarifyGapped(
  values: number[],
  frame: Rect,
  gap: number,
): Rect[] {
  return squarifyFitted(values, frame, gap, (rect) => rect.w * rect.h);
}

/** Like squarifyGapped, but the area that must be proportional to
 * `values` is `shown(rect, index)`: a part of each visible rect, such as
 * the tiles inside a band without its label strip and padding. */
function squarifyFitted(
  values: number[],
  frame: Rect,
  gap: number,
  shown: (rect: Rect, index: number) => number,
): Rect[] {
  /* Cells are laid out on the frame grown by `gap`; the visible part of
   * a cell is the cell less `gap` on the right and the bottom. */
  const grown = { ...frame, w: frame.w + gap, h: frame.h + gap };
  const visible = (cell: Rect): Rect => ({
    x: cell.x,
    y: cell.y,
    w: Math.max(0, cell.w - gap),
    h: Math.max(0, cell.h - gap),
  });
  const targets = values.map((value) => Math.max(0, value));
  const total = targets.reduce((sum, value) => sum + value, 0);
  let weights = targets;
  let best = squarify(weights, grown).map(visible);
  if (!total) return best;
  let bestError = Infinity;
  for (let round = 0; round < 60; round += 1) {
    const rects = squarify(weights, grown).map(visible);
    const areas = rects.map((rect, index) =>
      targets[index] ? shown(rect, index) : 0,
    );
    const sum = areas.reduce((total, area) => total + area, 0);
    let error = 0;
    const next = weights.map((weight, index) => {
      if (!targets[index]) return 0;
      const target = (targets[index] / total) * sum;
      const area = areas[index];
      if (area <= 0) {
        error = Infinity;
        return weight * 2;
      }
      error = Math.max(error, Math.abs(area - target) / target);
      return weight * (target / area);
    });
    if (error < bestError) {
      best = rects;
      bestError = error;
    }
    if (error < 0.001) break;
    weights = next;
  }
  return best;
}

/** Spacing of the "Group goals" mosaic: `gap` between tiles and as the
 * padding of a band around its tiles, `bandGap` between bands, and the
 * `label` strip on top of a band that is large enough (hasLabel). */
export const bandSpacing = {
  gap: 3,
  bandGap: 10,
  label: 26,
  hasLabel: (rect: Rect) => rect.h > 90 && rect.w > 70,
};

/** The "Group goals" mosaic: one band per group, `bandGap` apart, each
 * with its tiles (one per value of `groups[i]`) `gap` apart inside a
 * `gap` padding, below a label strip when hasLabel. The TILE area of each
 * band is proportional to the band total, so every tile of the mosaic has
 * an area proportional to its value; the label strip and the padding are
 * added on top of that area. Returns the band rects and, per band, the
 * tile rects in input order. */
export function bandLayout(
  groups: number[][],
  frame: Rect,
  spacing: typeof bandSpacing = bandSpacing,
): { bands: Rect[]; tiles: Rect[][] } {
  const { gap, label, hasLabel } = spacing;
  const tilesIn = (rect: Rect, values: number[]) => {
    const strip = hasLabel(rect) ? label : 0;
    return squarifyGapped(
      values,
      {
        x: rect.x + gap,
        y: rect.y + strip + gap,
        w: Math.max(0, rect.w - 2 * gap),
        h: Math.max(0, rect.h - strip - 2 * gap),
      },
      gap,
    );
  };
  const bands = squarifyFitted(
    groups.map((values) => values.reduce((sum, value) => sum + value, 0)),
    frame,
    spacing.bandGap,
    (rect, index) =>
      tilesIn(rect, groups[index]).reduce(
        (sum, tile) => sum + tile.w * tile.h,
        0,
      ),
  );
  return {
    bands,
    tiles: bands.map((rect, index) => tilesIn(rect, groups[index])),
  };
}
