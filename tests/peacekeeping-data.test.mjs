// The peacekeeping results data (python/15-extract_peacekeeping_results.py):
// pinned sources, consistent periods, values that match the printed text,
// and curated files that point at real indicators.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const json = (file) =>
  JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), "utf8"));
const data = json("peacekeeping-2026-27.json");
const featured = json("peacekeeping-featured-2026-27.json");
const flags = json("peacekeeping-source-flags-2026-27.json");

const indicators = (mission) =>
  mission.components.flatMap((c) =>
    c.accomplishments.flatMap((a) => a.indicators),
  );
const byId = new Map(data.missions.map((m) => [m.id, m]));

// A new download of a report, or a new extraction, must be a deliberate
// change: update these with the reviewed output.
const PINNED = {
  "A/80/596": 10,
  "A/80/600": 12,
  "A/80/605": 38,
  "A/80/607": 16,
  "A/80/611": 75,
  "A/80/614": 14,
  "A/80/615": 12,
  "A/80/621": 41,
  "A/80/623": 83,
  "A/80/624": 37,
  "A/80/628": 10,
  "A/80/634": 23,
  "A/80/630": 10,
};

test("each report is pinned by checksum and indicator count", () => {
  for (const source of data.meta.sources) {
    assert.match(source.sha256Docx, /^[0-9a-f]{64}$/, source.symbol);
    assert.match(source.sha256Pdf, /^[0-9a-f]{64}$/, source.symbol);
  }
  const counts = Object.fromEntries(
    data.missions.map((m) => [m.symbol, indicators(m).length]),
  );
  assert.deepEqual(counts, PINNED);
});

// Printed so in the report (A/80/611, accomplishment 11.2 lists "11.1.2").
const NUMBERING_AS_PRINTED = new Set(["rsce 11.1.2"]);

test("indicator ids are unique and belong to their accomplishment", () => {
  for (const m of data.missions)
    for (const c of m.components)
      for (const a of c.accomplishments) {
        assert.match(a.id, /^\d+\.\d+$/, `${m.id} ${a.id}`);
        for (const i of a.indicators)
          assert.ok(
            i.id.startsWith(`${a.id}.`) ||
              NUMBERING_AS_PRINTED.has(`${m.id} ${i.id}`),
            `${m.id} ${i.id} under ${a.id}`,
          );
      }
  for (const m of data.missions) {
    const ids = indicators(m).map((i) => i.id);
    assert.equal(new Set(ids).size, ids.length, `${m.id} has duplicate ids`);
  }
});

test("past years are actual unless printed with a comparator; later years are planning figures", () => {
  for (const m of data.missions)
    for (const i of indicators(m))
      for (const e of i.series) {
        const start = Number(e.period.slice(0, 4));
        const fiscal = e.period.includes("/");
        // Calendar 2025 (UNSOS for UNTMIS) is "unclear": neither branch.
        const past = fiscal ? start <= 2024 : start <= 2024;
        const where = `${m.id} ${i.id} ${e.period}`;
        if (e.kind === "actual") {
          assert.ok(past, `${where}: actual in a future year`);
          assert.equal(
            e.comparator,
            undefined,
            `${where}: actual with ${e.comparator}`,
          );
        }
        if (e.kind === "planned")
          assert.ok(!past, `${where}: planned in a past year`);
      }
});

test("a parsed value is the number printed in the raw text", () => {
  for (const m of data.missions)
    for (const i of indicators(m))
      for (const e of i.series) {
        if (e.value === undefined) continue;
        const digits = e.raw
          .match(/\d[\d ,.]*/)?.[0]
          .replace(/[ ,]/g, "")
          .replace(/\.$/, "");
        const printed = Number(digits) * (/million/.test(e.raw) ? 1e6 : 1);
        assert.ok(
          Math.abs(printed - e.value) < 1e-6 * Math.max(1, printed),
          `${m.id} ${i.id} ${e.period}: ${e.value} vs "${e.raw}"`,
        );
      }
});

test("curated leads point at real indicators and agree with the wording", () => {
  for (const [mission, leads] of Object.entries(featured.missions)) {
    const m = byId.get(mission);
    assert.ok(m, `no mission ${mission}`);
    const ids = new Set(indicators(m).map((i) => i.id));
    for (const lead of leads) {
      assert.ok(ids.has(lead.indicator), `${mission} ${lead.indicator}`);
      const text = indicators(m).find((i) => i.id === lead.indicator).text;
      assert.ok(
        text.startsWith(lead.startsWith),
        `${mission} ${lead.indicator} was renumbered: "${text.slice(0, 50)}"`,
      );
      assert.ok(["result", "context"].includes(lead.role));
      // A curated aim never contradicts the report's own first word.
      const worded = /^(increase[ds]?|increased)\b/i.test(text)
        ? "up"
        : /^(decrease[ds]?|reduction|reduced)\b/i.test(text)
          ? "down"
          : undefined;
      if (worded && lead.direction)
        assert.equal(lead.direction, worded, `${mission} ${lead.indicator}`);
      if (lead.role === "context")
        assert.equal(
          lead.direction,
          undefined,
          `${mission} ${lead.indicator}: context has no direction`,
        );
    }
  }
  assert.equal(featured.highlights, undefined, "highlights were dropped");
});

test("each source flag names cells that print what the flag quotes", () => {
  for (const flag of flags.flags) {
    const m = byId.get(flag.mission);
    const indicator = indicators(m).find((i) => i.id === flag.indicator);
    assert.ok(indicator, `${flag.mission} ${flag.indicator}`);
    for (const period of flag.periods) {
      const entry = indicator.series.find((e) => e.period === period);
      assert.ok(entry, `${flag.mission} ${flag.indicator} ${period}`);
      assert.ok(
        flag.printed.split(" / ").some((p) => entry.raw === p),
        `${flag.mission} ${flag.indicator} ${period}: "${entry.raw}" not in "${flag.printed}"`,
      );
    }
  }
});

test("prior plans match indicators of the same wording in the same mission", () => {
  const prior = json("peacekeeping-prior-plans-2024-25.json");
  for (const [mission, entry] of Object.entries(prior.missions)) {
    const m = byId.get(mission);
    assert.ok(m, `no mission ${mission}`);
    const ids = new Set(indicators(m).map((i) => i.id));
    assert.match(entry.symbol, /^A\/79\/\d+$/);
    for (const [id, match] of Object.entries(entry.indicators)) {
      assert.ok(ids.has(id), `${mission} ${id}`);
      assert.equal(typeof match.plan.raw, "string", `${mission} ${id}`);
    }
  }
});

test("mission kinds are Open UN's: mission, support office, service centre", () => {
  const places = JSON.parse(
    readFileSync(new URL("../data/peacekeeping-places.json", import.meta.url)),
  ).places;
  // Open UN's peacekeepingAccountKind, in its order (the same as kindOf in
  // src/lib/peacekeeping-map.ts).
  const openKind = (code, p) =>
    p.budgetCategory === "field_mission"
      ? "mission"
      : p.budgetCategory === "support_center"
        ? "service-centre"
        : p.budgetCategory === "support_office" || code === "UNSOS"
          ? "support-office"
          : p.kind === "support" || ["RSCE", "UNGSC", "UNLB"].includes(code)
            ? "service-centre"
            : "mission";
  for (const m of data.missions)
    assert.equal(m.kind, openKind(places[m.id].code, places[m.id]), m.id);
  const kindOf = readFileSync(
    new URL("../src/lib/peacekeeping-map.ts", import.meta.url),
    "utf8",
  );
  assert.match(kindOf, /budgetCategory === "field_mission"/);
  assert.deepEqual(
    data.missions.filter((m) => m.kind === "support-office").map((m) => m.id),
    ["unsos", "unsoh"],
  );
});

// The tags of the peacekeeping results on the Results page (version "With
// peacekeeping"): every expected accomplishment of a mission's substantive
// components (all components of a support office) has one reviewed row,
// and the rows name real indicators. src/lib/peacekeeping-results.ts
// checks the same at build time; this test says it without a build.
test("result tags cover every accomplishment in scope", () => {
  const tags = json("peacekeeping-result-tags-2026-27.json").accomplishments;
  const places = json("peacekeeping-result-places.json").places;
  const locations = json("result-locations.json");
  const keys = new Set();
  for (const mission of data.missions) {
    if (mission.kind === "service-centre") continue;
    for (const component of mission.components) {
      if (component.kind !== "substantive" && mission.kind !== "support-office")
        continue;
      for (const accomplishment of component.accomplishments) {
        // Plans only (no reported year): not a result.
        if (
          !accomplishment.indicators.some((i) =>
            i.series.some((e) => e.kind === "actual"),
          )
        )
          continue;
        const key = `${mission.id} ${accomplishment.id}`;
        keys.add(key);
        const tag = tags.find(
          (t) => `${t.mission} ${t.accomplishment}` === key,
        );
        assert.ok(tag, `no tag row for ${key}`);
        assert.ok(accomplishment.text.startsWith(tag.startsWith), key);
        const ids = new Set(accomplishment.indicators.map((i) => i.id));
        for (const id of tag.context) assert.ok(ids.has(id), `${key} ${id}`);
      }
    }
    if (keys.size && mission.components.length)
      for (const code of places[mission.id]?.locations ?? [])
        assert.ok(code in locations, `${mission.id}: ${code}`);
  }
  assert.equal(tags.length, keys.size, "a tag row for an EA out of scope");
  // A curated "context" lead is context in the tags too.
  for (const [mission, leads] of Object.entries(featured.missions))
    for (const lead of leads)
      if (lead.role === "context") {
        const ea = lead.indicator.split(".").slice(0, 2).join(".");
        const tag = tags.find(
          (t) => t.mission === mission && t.accomplishment === ea,
        );
        if (tag)
          assert.ok(tag.context.includes(lead.indicator), lead.indicator);
      }
});

test("every mission on the Results page has a noun for its sentences", async () => {
  const { peacekeepingResultData } = await moduleAt(
    "src/lib/peacekeeping-results.ts",
  );
  const { entityNoun } = await moduleAt("src/lib/entity-noun.ts");
  const nouns = Object.fromEntries(
    peacekeepingResultData().results.map(({ reference }) => [
      reference.context.entity.code,
      entityNoun(reference.context.entity),
    ]),
  );
  assert.equal(nouns.UNSOS, "office");
  assert.equal(nouns.UNFICYP, "force");
  assert.equal(nouns.MINUSCA, "mission");
});
