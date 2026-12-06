import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  describeReport,
  hasReport2025,
  highlightLabel,
  highlightsLabel,
  highlightsNote,
  joinSystemResults,
} from "../src/lib/system-results.ts";

const read = (path) =>
  JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const impacts = read("data/un-impacts-2024.json");
const reports = read("data/annual-reports-2025.json");
const extracted = read("data/system-results-2025.json");
const cards = read("data/system-entities.json").entities.map((e) => e.code);
const joined = joinSystemResults({ cards, impacts, reports, extracted });
const card = (code) => joined.entities.find((item) => item.code === code);

test("join: every card has its report; every highlight shows once", () => {
  assert.equal(joined.entities.length, 46);
  for (const item of joined.entities) assert.equal(item.report.code, item.code);
  const shown =
    joined.entities.reduce((sum, item) => sum + item.highlights2024.length, 0) +
    joined.otherBodies.reduce(
      (sum, body) => sum + body.highlights2024.length,
      0,
    );
  assert.equal(shown, impacts.records.length);
  assert.equal(joined.otherBodies.length, reports.reports.length - 46);
});

test("join: Secretariat departments under their cards, with their reports", () => {
  const secretariat = card("UN Secretariat");
  assert.equal(secretariat.highlights2024.length, 27);
  assert.ok(secretariat.highlights2024.every((record) => record.department));
  assert.deepEqual(
    secretariat.departmentReports.map((report) => report.acronym).sort(),
    ["DCO", "DPPA", "OCHA", "ODA", "OHCHR", "SRSG-CAAC", "UNCTAD", "UNODC"],
  );
  const peacekeeping = card("Peacekeeping Operations");
  assert.equal(peacekeeping.highlights2024.length, 5);
  // The DPO row is the card's own report (it holds the UNMAS report).
  assert.equal(peacekeeping.report.acronym, "DPO");
  assert.deepEqual(peacekeeping.departmentReports, []);
  const ocha = joined.otherBodies.find(
    (body) => body.report.acronym === "OCHA",
  );
  assert.equal(ocha.shownUnder, "UN Secretariat");
  assert.equal(ocha.highlights2024.length, 0);
  const itc = joined.otherBodies.find((body) => body.report.acronym === "ITC");
  assert.equal(itc.highlights2024.length, 1);
});

test("labels: 2024 highlights are never labelled 2025", () => {
  for (const label of [highlightsLabel, highlightLabel, highlightsNote])
    assert.doesNotMatch(label, /2025/);
  assert.match(highlightLabel, /^2024 highlight$/);
});

test("strip and cards never show the same sentence", () => {
  assert.equal(joined.strip.length, impacts.strip.length);
  const strip = new Set(joined.strip.map((record) => record.id));
  for (const item of joined.entities) {
    if (item.lead) assert.ok(!strip.has(item.lead.id), item.code);
    if (item.highlights2024.some((record) => !strip.has(record.id)))
      assert.ok(item.lead, `${item.code} has no lead sentence`);
  }
  assert.ok(card("UNICEF").lead);
  assert.doesNotMatch(card("UNICEF").lead.text, /millions of/);
});

test("reports: a link only where a URL was verified, plain notes otherwise", () => {
  for (const report of reports.reports) {
    const view = describeReport(report);
    assert.equal(view.document?.url ?? null, report.url);
    if (report.status === "not_found") assert.equal(view.document, null);
    if (report.status === "not_yet_2025")
      assert.match(view.note, /No report for 2025 yet/);
    if (report.status === "no_own_report")
      assert.match(view.note, /^No own annual report/);
    if (!report.url && report.status === "pdf_2025")
      assert.match(view.note, /not yet verified/);
    if (view.heading === "Report for 2025")
      assert.equal(report.covers2025, true);
  }
  assert.equal(describeReport(card("WHO").report).heading, "Latest report");
  assert.deepEqual(describeReport(card("Peacekeeping Operations").report), {
    heading: "No verified report",
    document: null,
    note: "No own annual report and no verified report (checked 6 Dec 2026).",
  });
  assert.equal(hasReport2025(card("UNICEF").report), true);
  assert.equal(hasReport2025(card("IOM").report), false); // no verified URL
  assert.equal(hasReport2025(card("UNESCO").report), false); // not yet
  assert.equal(hasReport2025(card("WHO").report), false); // 2024-25
});

test("2025 extraction slot: results attach to their card; unknown cards throw", () => {
  assert.deepEqual(extracted.results, []);
  const result = {
    id: "unicef-1",
    code: "UNICEF",
    reportUrl: "https://example.org/report.pdf",
    page: 14,
    quote: "quote",
    text: "text",
    period: "2025",
    level: "output",
    reviewed: true,
  };
  const withTwo = joinSystemResults({
    cards,
    impacts,
    reports,
    extracted: { results: [result, { ...result, id: "x", reviewed: false }] },
  });
  // Only reviewed results reach the page.
  assert.deepEqual(
    withTwo.entities.find((item) => item.code === "UNICEF").results2025,
    [result],
  );
  assert.throws(() =>
    joinSystemResults({
      cards,
      impacts,
      reports,
      extracted: { results: [{ ...result, code: "NOPE" }] },
    }),
  );
  assert.throws(() =>
    joinSystemResults({
      cards: [...cards, "NOPE"],
      impacts,
      reports,
      extracted,
    }),
  );
});
