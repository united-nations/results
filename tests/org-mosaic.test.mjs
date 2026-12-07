import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  bandLayout,
  bandSpacing,
  squarify,
  squarifyGapped,
} from "../src/components/system-orgs/treemap.ts";

const snapshot = JSON.parse(
  readFileSync(
    new URL("../data/system-entities.json", import.meta.url),
    "utf8",
  ),
);
const spendingOf = (number) =>
  snapshot.goals.find((goal) => goal.number === number)?.spending ?? 0;
/* The "Group goals" bands of the mosaic (pillars in model.ts). */
const pillarGoals = [
  [1, 2, 3, 4, 5],
  [6, 12, 13, 14, 15],
  [7, 8, 9, 10, 11],
  [16],
  [17],
  [0],
];
const pillarSpending = pillarGoals.map((goals) =>
  goals.reduce((sum, number) => sum + spendingOf(number), 0),
);
const goalSpending = snapshot.goals.map((goal) => goal.spending);

/* Largest relative difference between each visible area and its fair
 * share of the visible total. */
const areaError = (values, rects) => {
  const total = values.reduce((sum, value) => sum + value, 0);
  const areas = rects.map((rect) => rect.w * rect.h);
  const shown = areas.reduce((sum, area) => sum + area, 0);
  return Math.max(
    ...values.map((value, index) => {
      const target = (value / total) * shown;
      return Math.abs(areas[index] - target) / target;
    }),
  );
};

/* Mosaic sizes: desktop, narrow desktop, phone (see Mosaic.tsx). */
const frames = [
  { x: 0, y: 0, w: 1120, h: 493 },
  { x: 0, y: 0, w: 760, h: 380 },
  { x: 0, y: 0, w: 360, h: 468 },
];

test("Group goals: visible band areas are proportional to spending", () => {
  assert.ok(pillarSpending.every((value) => value > 0));
  for (const frame of frames) {
    const rects = squarifyGapped(pillarSpending, frame, 10);
    const error = areaError(pillarSpending, rects);
    assert.ok(error < 0.005, `${frame.w}x${frame.h}: ${error}`);
  }
});

test("bands do not overlap, are at least the gap apart and fill the frame", () => {
  for (const frame of frames) {
    const rects = squarifyGapped(pillarSpending, frame, 10);
    for (const rect of rects) {
      assert.ok(rect.x >= -1e-6 && rect.y >= -1e-6);
      assert.ok(rect.x + rect.w <= frame.w + 1e-6);
      assert.ok(rect.y + rect.h <= frame.h + 1e-6);
    }
    for (const [i, a] of rects.entries())
      for (const b of rects.slice(i + 1)) {
        const apart =
          a.x + a.w + 10 <= b.x + 1e-6 ||
          b.x + b.w + 10 <= a.x + 1e-6 ||
          a.y + a.h + 10 <= b.y + 1e-6 ||
          b.y + b.h + 10 <= a.y + 1e-6;
        assert.ok(apart, `${frame.w}: bands closer than the gap`);
      }
  }
});

test("ungrouped Goal tiles keep proportional areas with their gap", () => {
  for (const frame of frames) {
    const rects = squarifyGapped(goalSpending, frame, 3);
    assert.ok(areaError(goalSpending, rects) < 0.005);
  }
});

test("a plain inset (the old way) is not proportional, so the test can fail", () => {
  const grown = { x: 0, y: 0, w: 370, h: 478 };
  const rects = squarify(pillarSpending, grown).map((rect) => ({
    ...rect,
    w: rect.w - 10,
    h: rect.h - 10,
  }));
  assert.ok(areaError(pillarSpending, rects) > 0.005);
});

const goalGroups = pillarGoals.map((goals) => goals.map(spendingOf));

test("Group goals: every tile area is proportional to its spending", () => {
  for (const frame of frames) {
    const { tiles } = bandLayout(goalGroups, frame);
    const error = areaError(goalGroups.flat(), tiles.flat());
    assert.ok(error < 0.005, `${frame.w}x${frame.h}: ${error}`);
  }
});

test("Group goals: tiles sit inside their band, below its label strip", () => {
  const { gap, label, hasLabel } = bandSpacing;
  for (const frame of frames) {
    const { bands, tiles } = bandLayout(goalGroups, frame);
    bands.forEach((band, index) => {
      const top = band.y + (hasLabel(band) ? label : 0) + gap;
      for (const tile of tiles[index]) {
        assert.ok(tile.x >= band.x + gap - 1e-6);
        assert.ok(tile.y >= top - 1e-6);
        assert.ok(tile.x + tile.w <= band.x + band.w - gap + 1e-6);
        assert.ok(tile.y + tile.h <= band.y + band.h - gap + 1e-6);
      }
    });
  }
});

test("Group goals: label and padding inside a proportional band (the old way) are not proportional", () => {
  const { gap, label, hasLabel } = bandSpacing;
  const frame = frames[0];
  const bands = squarifyGapped(pillarSpending, frame, bandSpacing.bandGap);
  const tiles = bands.flatMap((band, index) => {
    const strip = hasLabel(band) ? label : 0;
    return squarifyGapped(
      goalGroups[index],
      {
        x: band.x + gap,
        y: band.y + strip + gap,
        w: band.w - 2 * gap,
        h: band.h - strip - 2 * gap,
      },
      gap,
    );
  });
  assert.ok(areaError(goalGroups.flat(), tiles) > 0.05);
});
