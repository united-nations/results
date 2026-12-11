// /secretariat/results has one view (owner, 10 Dec 2026): Priority areas
// (n6-stories). The earlier versions (v1–v3, "All sections open") and the
// other current views (Results finder, Zoom map) are gone; an old
// ?view= value is not read, so it shows the Priority areas.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(path, "utf8");

test("the Results page renders the Priority areas view directly", () => {
  const overview = read("src/components/SecretariatOverview.tsx");
  assert.match(
    overview,
    /import PriorityAreasView from "@\/components\/variants\/n6-stories\/View";/,
  );
  assert.match(overview, /<PriorityAreasView\b/);
  assert.doesNotMatch(overview, /<VariantSwitcher\b|loadVariantData/);
});

test("no view switch: the bar has no view group and no ?view= reader", () => {
  const bar = read("src/components/variants/ResultsPrototypeBar.tsx");
  assert.match(bar, /options=\{\[\]\} groups=\{\[\]\}/);
  assert.doesNotMatch(bar, /useVariantSelection|registry/);
  assert.doesNotMatch(
    read("src/components/variants/n6-stories/View.tsx"),
    /get\("view"\)/,
  );
});

test("the removed views and their only users are deleted", () => {
  for (const path of [
    "src/components/variants/registry.tsx",
    "src/components/variants/server-data.ts",
    "src/components/variants/v1-directory",
    "src/components/variants/v2-tabs",
    "src/components/variants/v3-zoom",
    "src/components/variants/current",
    "src/components/variants/n5-finder",
    "src/components/variants/n7-zoom",
    "src/components/ResultsOverview.tsx",
    "src/components/SecretariatDisplay.tsx",
  ])
    assert.equal(existsSync(path), false, path);
});
