import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { priorityAreaColors } from "../src/lib/priority-area-colors.ts";

const expenditure = JSON.parse(
  readFileSync(
    new URL("../data/priority-area-expenditure-2025.json", import.meta.url),
    "utf8",
  ),
);

// Grid cells of each Stories mosaic tile on desktop, in report order
// (src/components/variants/n6-stories/stories.module.css, 6 columns).
const desktopCells = [8, 4, 2, 2, 8, 2, 2, 2, 6];

test("larger mosaic tiles never go to areas with less expenditure", () => {
  const reportOrder = Object.keys(priorityAreaColors);
  assert.equal(reportOrder.length, desktopCells.length);
  const amount = new Map(
    expenditure.areas.map((area) => [area.name, area.amount]),
  );
  for (const name of reportOrder)
    assert.ok(amount.has(name), `No expenditure for ${name}`);
  for (const [i, a] of reportOrder.entries())
    for (const [j, b] of reportOrder.entries())
      if (desktopCells[i] > desktopCells[j])
        assert.ok(
          amount.get(a) > amount.get(b),
          `${a} has a larger tile than ${b} but less expenditure`,
        );
});
