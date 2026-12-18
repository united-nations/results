// The editorial ranking (data/featured-results-2027.json) orders result
// cards only where nothing else does (src/lib/editorial-order.ts):
// - no filter: ranked results first, in rank order, then the rest;
// - filters: the ranked results that pass them first, in rank order;
// - a search or a user-chosen sort: that order wins, the ranking is off;
// - home: ranks 1 to 3 only, one per area first, areas in a fixed order.
// Loading fails loudly when a key names no record or several.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  editorialLeads,
  homeLeads,
  homeRankLimit,
  rankedFirst,
  rankingApplies,
} from "../src/lib/editorial-order.ts";
import { moduleAt } from "./moduleAt.mjs";

const ranking = await moduleAt("src/lib/editorial-ranking.ts");
const featured = JSON.parse(
  readFileSync(
    new URL("../data/featured-results-2027.json", import.meta.url),
    "utf8",
  ),
);

// A chapter in its existing order: u1..u4 unranked, r1..r3 ranked.
const chapter = [
  { id: "u1" },
  { id: "r3", editorialRank: 3 },
  { id: "u2" },
  { id: "r1", editorialRank: 1 },
  { id: "u3" },
  { id: "r2", editorialRank: 2 },
  { id: "u4" },
];
const ids = (list) => list.map((entry) => entry.id);
// The existing rule for the rest, here: keep the order, take `count`.
const existing = (rest, count) => rest.slice(0, Math.max(0, count));

/** The order the Stories view shows (same branch as leadResults in
 * n6-stories/model.ts). */
function leads(results, count, query, userSort = false) {
  return rankingApplies({ query, userSort })
    ? editorialLeads(results, count, existing)
    : existing(results, count);
}

test("no filter: ranked results lead in rank order, the rest follow", () => {
  assert.deepEqual(ids(leads(chapter, 3, "")), ["r1", "r2", "r3"]);
  assert.deepEqual(ids(leads(chapter, 5, "")), ["r1", "r2", "r3", "u1", "u2"]);
  assert.deepEqual(ids(rankedFirst(chapter)), [
    "r1",
    "r2",
    "r3",
    "u1",
    "u2",
    "u3",
    "u4",
  ]);
});

test("filter: the ranked results that pass it lead, in rank order", () => {
  // A filter only narrows the set (who, where, office, kind).
  const filtered = chapter.filter((entry) =>
    ["u2", "r3", "u4", "r2"].includes(entry.id),
  );
  assert.ok(rankingApplies({ query: "" }));
  assert.deepEqual(ids(leads(filtered, filtered.length, "")), [
    "r2",
    "r3",
    "u2",
    "u4",
  ]);
  // No ranked result passes: the existing order alone.
  const none = chapter.filter((entry) => entry.editorialRank === undefined);
  assert.deepEqual(ids(leads(none, 3, "")), ["u1", "u2", "u3"]);
});

test("user sort or search: that order wins", () => {
  assert.equal(rankingApplies({ query: "", userSort: true }), false);
  assert.equal(rankingApplies({ query: "water" }), false);
  assert.equal(rankingApplies({ query: "   " }), true);
  assert.deepEqual(ids(leads(chapter, 3, "", true)), ["u1", "r3", "u2"]);
  assert.deepEqual(ids(leads(chapter, 3, "water")), ["u1", "r3", "u2"]);
});

test("every key resolves; a key with no or several records fails", async () => {
  assert.equal(
    ranking.editorialEntries.length,
    Object.values(featured.areas).flat().length,
  );
  const broken = structuredClone(featured);
  const [area] = Object.keys(broken.areas);
  broken.areas[area][0].key.title += " (no such result)";
  assert.throws(
    () => ranking.loadEditorialEntries(broken),
    /matches 0 budget results/,
  );
  // A key that names two records (here: the same record twice in the list).
  const index = await moduleAt("src/lib/budget-result-index.ts");
  const all = [...index.indexedBudgetResults.values()].flat();
  const key = featured.areas[area][0].key;
  const one = ranking.resolveEditorialKey(key, "test", all);
  assert.throws(
    () => ranking.resolveEditorialKey(key, "test", [...all, one]),
    /matches 2 budget results/,
  );
  const twice = structuredClone(featured);
  twice.areas[area][1].key = twice.areas[area][0].key;
  assert.throws(() => ranking.loadEditorialEntries(twice), /listed twice/);
});

test("home: ranks 1 to 3 only, one per area first, fixed order", () => {
  const order = Object.keys(featured.areas);
  const areas = order.map((area) => ({
    area,
    ranked: ranking.editorialEntries.filter((entry) => entry.area === area),
  }));
  const picked = homeLeads(areas, areas.length);
  assert.deepEqual(
    picked.map((entry) => entry.area),
    order,
  );
  assert.ok(picked.every((entry) => entry.rank === 1));
  // More places than areas: the second round takes rank 2, never past 3.
  const more = homeLeads(areas, 100);
  assert.equal(more.length, areas.length * homeRankLimit);
  assert.ok(more.every((entry) => entry.rank <= homeRankLimit));
  assert.deepEqual(
    more.slice(areas.length).map((entry) => entry.rank),
    areas.map(() => 2).concat(areas.map(() => 3)),
  );
  // Deterministic.
  assert.deepEqual(homeLeads(areas, 5), homeLeads(areas, 5));
  // The home page: three cards, rank 1 of the first three areas.
  const home = homeLeads(areas, 3);
  assert.deepEqual(
    home.map((entry) => [entry.area, entry.rank]),
    order.slice(0, 3).map((area) => [area, 1]),
  );
  const source = readFileSync(
    new URL("../src/components/home/home-data.ts", import.meta.url),
    "utf8",
  );
  assert.match(source, /export const homeLeadCount = 3;/);
  assert.match(source, /homeLeads\([\s\S]*homeLeadCount,\s*\)/);
});

test("the site calls the shared rules", () => {
  const read = (file) =>
    readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
  // One rule for the cards an area shows first (model.ts leadResults):
  // the chapters (browse) and the result list (filter or search) call it.
  const model = read("src/components/variants/n6-stories/model.ts");
  assert.match(model, /rankingApplies\(\{ query \}\)/);
  assert.match(model, /editorialLeads\(results, count/);
  const story = read("src/components/variants/n6-stories/Story.tsx");
  const list = read("src/components/variants/n6-stories/MatchList.tsx");
  assert.match(story, /leadResults\(results, featuredCount, year\)/);
  // The list orders by programme (ResultGrid: lead programmes first,
  // ranked results first in each); the place lists keep leadResults.
  assert.match(list, /units=\{placeOrder \? undefined : units\}/);
  assert.match(
    list,
    /leadResults\(results, results\.length, edition - 2, query\)/,
  );
  for (const text of [story, list]) {
    assert.doesNotMatch(text, /editorialLeads|rankingApplies/);
    assert.doesNotMatch(text, /Selected results/);
  }
  assert.match(
    read("src/components/variants/n6-stories/ResultGrid.tsx"),
    /rankedFirst\(ordered\)/,
  );
  assert.match(
    read("src/components/variants/n6-stories/ProgrammePanel.tsx"),
    /rankedFirst\(ordered\)/,
  );
  assert.match(
    read("src/components/SecretariatOverview.tsx"),
    /editorialRankOf\(reference\.id\)/,
  );
  const home = read("src/components/home/home-data.ts");
  assert.match(home, /homeLeads\(/);
  assert.match(home, /editorialEntries/);
});
