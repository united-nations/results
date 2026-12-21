// The public profile, loaded in node (its own process: the profile is
// read once, when src/lib/site-variant.ts first loads).
process.env.NEXT_PUBLIC_SITE_VARIANT = "public";
import assert from "node:assert/strict";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const variant = await moduleAt("src/lib/site-variant.ts");
const attrs = await moduleAt("src/lib/sources/attrs.ts");
const { buildSearchIndex } = await moduleAt("src/lib/search/build-index.ts");
const { downloadSet } = await moduleAt("src/lib/downloads/build.ts");

test("public: pages, no versions, no Sources, no organization results", () => {
  assert.equal(variant.SITE_VARIANT, "public");
  assert.equal(variant.SHOW_PORTAL, true);
  assert.equal(variant.SHOW_VERSIONS, false);
  assert.equal(variant.SHOW_SOURCES, false);
  assert.equal(variant.SHOW_ORG_RESULTS, false);
});

test("public: no Sources notes, and ?sources=1 does nothing", () => {
  assert.deepEqual(attrs.srcAttrs("data", "data/x.json → y"), {});
  assert.throws(() => attrs.srcAttrs("data", " "), /empty "from"/);
  assert.equal(attrs.sourcesOn("?sources=1"), false);
});

// The organizations page shows only "coming soon" outside the extended
// profile (owner, 18 Dec 2026), so search does not lead there.
test("public: the search index has no organizations and no results of them", () => {
  const { records } = buildSearchIndex();
  assert.equal(records.filter(({ type }) => type === "organization").length, 0);
  assert.equal(records.filter(({ type }) => type === "orgResult").length, 0);
});

// Peacekeeping is in the extended profile only (owner, 21 Dec 2026): no
// search record leads to it in public.
test("public: the search index has no peacekeeping missions", () => {
  assert.equal(variant.SHOW_PEACEKEEPING, false);
  const { records } = buildSearchIndex();
  assert.equal(records.filter(({ type }) => type === "mission").length, 0);
});

test("public: the organizations download has no results", () => {
  const set = downloadSet("system-organizations");
  assert.equal(set.main, "organizations");
  assert.deepEqual(
    set.tables.map(({ key }) => key),
    ["organizations"],
  );
  const [table] = set.tables;
  assert.ok(!table.columns.some(({ key }) => key === "results"));
  assert.ok(table.rows.every((row) => !("results" in row)));
  // "results frameworks" (a plan document) is fine; no extracted results.
  assert.doesNotMatch(JSON.stringify(set.about), /AI model|quote|figures/i);
});
