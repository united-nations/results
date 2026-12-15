import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  attributionLabels,
  cardOf,
  cardResults,
  highlightLabel,
  joinSystemResults,
} from "../src/lib/system-results.ts";

const read = (path) =>
  JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const impacts = read("data/un-impacts-2024.json");
const reports = read("data/annual-reports-2025.json");
const extracted = read("data/system-results-2025.json");
const snapshot = read("data/system-entities.json");
const cards = snapshot.entities.map((e) => e.code);
const scope = {
  cards,
  mergedInto: snapshot.mergedInto,
  removed: snapshot.removed,
};
const joined = joinSystemResults({ scope, impacts, reports, extracted });
const card = (code) => joined.find((item) => item.code === code);
const removed = new Set(snapshot.removed.map((row) => row.code));

test("scope: merged rows go to their card, removed ones to none, others throw", () => {
  assert.equal(cardOf(scope, "UNDP", "x"), "UNDP");
  assert.equal(cardOf(scope, "Peacekeeping Operations", "x"), "UN Secretariat");
  assert.equal(cardOf(scope, "UNODC", "x"), "UN Secretariat");
  assert.equal(cardOf(scope, "UNFCCC", "x"), null);
  assert.throws(() => cardOf(scope, "NOPE", "x"), /unknown card NOPE/);
});

test("join: one entry per Organizations card, no other bodies", () => {
  assert.deepEqual(
    joined.map((item) => item.code),
    cards,
  );
  const shown = joined.reduce(
    (sum, item) => sum + item.highlights2024.length,
    0,
  );
  // Highlights without a card (code null in the data: ITC, Spotlight
  // Initiative) and of organizations that left the page are not shown.
  assert.equal(
    shown,
    impacts.records.filter(
      (record) => record.code !== null && !removed.has(record.code),
    ).length,
  );
  for (const item of joined)
    for (const result of item.results2025)
      assert.ok(!removed.has(result.code), result.id);
});

test("join: the lead is hand-picked or by rule, always one of its own", () => {
  for (const item of joined) {
    if (!item.highlights2024.length) assert.equal(item.lead, null);
    else assert.ok(item.highlights2024.includes(item.lead), item.code);
  }
  assert.equal(card("UNICEF").lead.id, 85);
  assert.doesNotMatch(card("UNICEF").lead.text, /millions of/);
});

test("join: Secretariat departments with their verified report links", () => {
  const secretariat = card("UN Secretariat");
  // 27 of the UN Secretariat and 5 of Peacekeeping (part of it).
  assert.equal(secretariat.highlights2024.length, 32);
  assert.ok(
    secretariat.highlights2024.every(
      (record) => record.code === "UN Secretariat",
    ),
  );
  assert.ok(secretariat.highlights2024.every((record) => record.department));
  const departments = secretariat.departmentReports.map(
    (item) => item.department,
  );
  // OCHA's report has no verified URL.
  assert.ok(!departments.includes("OCHA"));
  assert.ok(departments.includes("UNODC"));
  for (const item of secretariat.departmentReports) {
    assert.match(item.url, /^https:\/\//);
    // The report's own title (not every link is a department annual report).
    assert.ok(item.title.length > 0, item.department);
  }
  assert.equal(card("Peacekeeping Operations"), undefined);
});

test("labels: 2024 highlights are never labelled 2025", () => {
  assert.equal(highlightLabel, "2024 highlight");
});

test("2025 results: only reviewed ones attach, best first on cards", () => {
  const unicef = card("UNICEF");
  assert.ok(unicef.results2025.length > 0);
  assert.ok(unicef.results2025.every((result) => result.reviewed));
  const ranks = unicef.results2025.map((result) => result.rank);
  assert.deepEqual(
    ranks,
    [...ranks].sort((a, b) => a - b),
  );
  const [result] = extracted.results;
  const withUnreviewed = joinSystemResults({
    scope,
    impacts,
    reports,
    extracted: { results: [{ ...result, id: "x", reviewed: false }] },
  });
  assert.equal(
    withUnreviewed.reduce((sum, item) => sum + item.results2025.length, 0),
    0,
  );
  // Card choice: direct, outcome or impact, 2025-only first.
  const shown = cardResults([
    {
      ...result,
      id: "a",
      rank: 1,
      attribution: "supported",
      level: "outcome",
      periodLabel: null,
    },
    {
      ...result,
      id: "b",
      rank: 2,
      attribution: "direct",
      level: "output",
      periodLabel: null,
    },
    {
      ...result,
      id: "c",
      rank: 3,
      attribution: "direct",
      level: "outcome",
      periodLabel: "2024–25",
    },
    {
      ...result,
      id: "d",
      rank: 4,
      attribution: "direct",
      level: "impact",
      periodLabel: null,
    },
  ]);
  assert.deepEqual(
    shown.map((item) => item.id),
    ["d", "c"],
  );
  assert.equal(attributionLabels.direct, null);
  assert.equal(attributionLabels.supported, "With partners");
  assert.equal(attributionLabels.collective, "Collective");
  assert.throws(() =>
    joinSystemResults({
      scope,
      impacts,
      reports,
      extracted: { results: [{ ...result, code: "NOPE" }] },
    }),
  );
});
