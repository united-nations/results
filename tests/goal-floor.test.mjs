import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const { contributesToGoal } = await moduleAt("src/lib/goal-floor.ts");
const { entities } = JSON.parse(
  readFileSync(new URL("../data/system-entities.json", import.meta.url)),
);

// OR-07, owner 18 Dec 2026: an amount under USD 100,000 that is also under
// 0.5% of the organization's amounts for all 17 Goals does not list it
// under the Goal.
test("tiny Goal amounts do not list an organization under the Goal", () => {
  const habitat = entities.find((entity) => entity.code === "UN-Habitat");
  assert.equal(Math.round(habitat.sdgSpending["7"]), 92);
  assert.equal(contributesToGoal(habitat.sdgSpending, 7), false);
  assert.equal(contributesToGoal(habitat.sdgSpending, 11), true);
  // Negative amounts never count (UNCDF SDG 5).
  assert.equal(contributesToGoal({ 5: -86_000 }, 5), false);
  // A small organization keeps a Goal that is a large share of its work.
  assert.equal(contributesToGoal({ 1: 50_000, 2: 50_000 }, 1), true);
  let pairs = 0;
  let dropped = 0;
  for (const entity of entities)
    for (let goal = 1; goal <= 17; goal += 1)
      if ((entity.sdgSpending[String(goal)] ?? 0) > 0) {
        pairs += 1;
        if (!contributesToGoal(entity.sdgSpending, goal)) dropped += 1;
      }
  assert.deepEqual([pairs, dropped], [363, 18]);
});
