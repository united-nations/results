// The series of one printed figure in the result panel (owner, 21 Dec
// 2026): what they share is said once, and one scale only for series of
// a like size (or shares of one whole).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const { sharedSeriesLabel } = await moduleAt(
  "src/components/variants/shared/card/describe.ts",
);
const H = await moduleAt("src/lib/result-highlight.ts");
const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const records = ppb.entities.flatMap((entity) =>
  [
    ...entity.overview,
    ...entity.subprogrammes.flatMap((programme) => programme.sections),
  ].flatMap((block) =>
    ["performance", "planned"].flatMap((kind) =>
      block[kind].map((result) => ({ kind, result })),
    ),
  ),
);
const view = (label) => {
  const { kind, result } = records.find(({ result }) =>
    result.figures.some((figure) => figure.label === label),
  );
  const figure = result.figures.find((entry) => entry.label === label);
  return H.figureSeriesHighlights(
    result,
    figure,
    ppb.edition - 2,
    H.resultHighlight(result, kind, ppb.edition),
  );
};

test("the shared part of the labels once, each series by its own words", () => {
  assert.deepEqual(
    sharedSeriesLabel(["Conferences: New York", "Conferences: global"]),
    { shared: "Conferences", own: ["New York", "Global"] },
  );
  // With the key figure's label above: the same part, or nothing.
  assert.deepEqual(
    sharedSeriesLabel(["Partners: cities"], "Partners: countries"),
    {
      shared: "Partners",
      own: ["Cities"],
    },
  );
  assert.equal(sharedSeriesLabel(["Views", "Active users"]), null);
  assert.equal(sharedSeriesLabel(["A: x", "B: y"]), null);
  assert.equal(sharedSeriesLabel(["A: x"]), null);
});

test("one scale for like series only", () => {
  // 17 fellows and 370 news stories: a scale each.
  assert.equal(view("Figure 28.IX").domain, undefined);
  // Shares of one whole (Excellent, Good, Satisfactory): one scale.
  assert.ok(view("Figure 3.I.VII").domain > 0);
  // Countries and cities (52 and 16): one scale.
  assert.ok(view("Figure 15.II").domain > 0);
});
