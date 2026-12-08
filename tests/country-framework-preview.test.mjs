import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { moduleAt } from "./moduleAt.mjs";
import {
  chartLayout,
  countPhrase,
  outputsMode,
  previewShape,
} from "../src/components/country-teams/preview.ts";

const plan = (id) =>
  JSON.parse(readFileSync(`public/data/uninfo/plans/${id}.json`, "utf8"));
const shapeOf = (id) => previewShape(plan(id).framework);

test("Kenya's latest plan: 3 priorities, 5 outcomes, 9 outputs; wide on desktop, stacked on a phone", () => {
  const manifest = JSON.parse(
    readFileSync("public/data/uninfo/plans/manifest.json", "utf8"),
  );
  const kenya = shapeOf(manifest.countries.KEN.latest_plan_id);
  assert.equal(kenya.priorities.length, 3);
  assert.equal(kenya.outcomes, 5);
  assert.equal(kenya.outputs, 9);
  assert.equal(kenya.levelsOk, true);
  assert.equal(
    countPhrase(kenya),
    "3 strategic priorities, 5 outcomes and 9 outputs",
  );
  assert.deepEqual(chartLayout(kenya, 944), {
    mode: "wide",
    labels: true,
    outputs: "squares",
  });
  assert.equal(chartLayout(kenya, 390).mode, "stacked");
});

test("Caribbean 1193 (54 outputs under one outcome) shows counts", () => {
  const caribbean = shapeOf(1193);
  assert.equal(caribbean.outputs, 275);
  assert.equal(caribbean.maxOutputsPerOutcome, 54);
  assert.equal(chartLayout(caribbean, 944).outputs, "counts");
});

test("Burkina Faso 2090 (14 outcomes): its 2-outcome priority is too narrow beside the others, so it stacks; Caribbean 1193 is dense", () => {
  const burkina = shapeOf(2090);
  assert.equal(burkina.outcomes, 14);
  assert.equal(chartLayout(burkina, 944).mode, "stacked");
  assert.equal(chartLayout(burkina, 390).mode, "stacked");
  assert.equal(chartLayout(shapeOf(1193), 944).mode, "dense");
});

test("Afghanistan 1945 keeps its outcomes without outputs", () => {
  const afghanistan = shapeOf(1945);
  const empty = afghanistan.priorities
    .flatMap((priority) => priority.outcomes)
    .filter((outcome) => outcome.outputs === 0);
  assert.equal(empty.length, 2);
  assert.equal(
    afghanistan.priorities.reduce(
      (sum, priority) => sum + priority.outcomes.length,
      0,
    ),
    afghanistan.outcomes,
  );
});

test("one framework look: the strip version is gone", () => {
  const preview = readFileSync(
    "src/components/country-teams/FrameworkPreview.tsx",
    "utf8",
  );
  assert.doesNotMatch(preview, /StripLook|look === |FrameworkLook/);
  const views = readFileSync(
    "src/components/country-teams/CountryTeamsSwitcher.tsx",
    "utf8",
  );
  assert.doesNotMatch(views, /entry-strip/);
});

test("Kyrgyzstan 863 has outputs at the top level: the preview does not draw it", () => {
  assert.equal(shapeOf(863).levelsOk, false);
});

test("the UN INFO links: results for the card, overview for the plan", async () => {
  const { reportingLinks } = await moduleAt(
    "src/components/country-teams/links.ts",
  );
  const links = reportingLinks("KEN", 135);
  assert.equal(
    links.uninfo,
    "https://uninfo.org/v2/location/135/programming/results",
  );
  assert.equal(
    links.uninfoOverview,
    "https://uninfo.org/v2/location/135/programming/overview",
  );
});

test("Honduras 876 (a latest plan with a priority without outcomes): stacked when a priority card is too narrow", () => {
  const honduras = shapeOf(876);
  assert.deepEqual(
    honduras.priorities.map((priority) => priority.outcomes.length),
    [3, 3, 3, 0],
  );
  assert.equal(chartLayout(honduras, 620).mode, "stacked");
  assert.equal(chartLayout(honduras, 944).mode, "stacked");
});

test("codes come from the data, trimmed, and only where unique in the plan", () => {
  // Chile 1522 repeats its outcome codes ("1 2 3 4 | 1 2 3 | …").
  const chile = shapeOf(1522);
  assert.equal(chile.outcomeCodes, false);
  assert.ok(
    chile.priorities.flatMap((p) => p.outcomes).some((o) => o.code === null),
  );
  // Without a code to show, the dense layout is not used.
  assert.notEqual(chartLayout(chile, 944).mode, "dense");
  const kenya = shapeOf(1488);
  assert.deepEqual(
    kenya.priorities.map((p) => [p.code, p.outcomes.map((o) => o.code)]),
    [
      ["1", ["1.1", "1.2"]],
      ["2", ["2.1", "2.2"]],
      ["3", ["3.1"]],
    ],
  );
  // 1515 has the code "1 " with a trailing space.
  assert.ok(
    shapeOf(1515).priorities.every(
      (p) => p.code === null || p.code === p.code.trim(),
    ),
  );
});

test("the side panel's outline shows squares, or counts when one outcome has more than 12 outputs", () => {
  assert.equal(outputsMode(shapeOf(1488)), "squares");
  assert.equal(outputsMode(shapeOf(1193)), "counts");
  // The chart uses the same rule.
  assert.equal(chartLayout(shapeOf(1193), 944).outputs, "counts");
});

test("period labels: two plans with the same years say which one is shared (Seychelles)", async () => {
  const { periodLabels } = await moduleAt(
    "src/components/country-teams/data.ts",
  );
  const manifest = JSON.parse(
    readFileSync("public/data/uninfo/plans/manifest.json", "utf8"),
  );
  const plans = manifest.countries.SYC.plan_ids.map(
    (id) => manifest.plans[String(id)],
  );
  const labels = periodLabels(plans);
  assert.equal(new Set(labels).size, labels.length);
  assert.deepEqual([...labels].sort(), [
    "2024–2028 · own plan",
    "2024–2028 · shared plan",
  ]);
  const kenya = manifest.countries.KEN.plan_ids.map(
    (id) => manifest.plans[String(id)],
  );
  assert.ok(periodLabels(kenya).every((label) => !label.includes("·")));
});
