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
