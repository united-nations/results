// The scope of the Organizations page (the Mandates list) and the choice
// of its links (scripts/lib/organization-scope.mjs, docs/organization-scope.md).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseCsv } from "../scripts/lib/csv.mjs";
import {
  cebNotes,
  chooseAnnualReport,
  choosePlanLink,
  latestYear,
  mergedInto,
  noCebRow,
  overrides,
} from "../scripts/lib/organization-scope.mjs";
import { moduleAt } from "./moduleAt.mjs";

const read = (file) =>
  JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
const snapshot = read("data/system-entities.json");
const mandates = read("data/sources/mandates-un-system.json");
const reports = read("data/annual-reports-2025.json");
const byCode = new Map(
  snapshot.entities.map((entity) => [entity.code, entity]),
);
const close = (actual, expected, message) =>
  assert.ok(
    Math.abs(actual - expected) < 1,
    `${message}: ${actual} vs ${expected}`,
  );

test("scope: the organizations of the Mandates list, with its source commit", () => {
  assert.deepEqual(
    [...byCode.keys()].sort(),
    mandates.organizations.map((org) => org.code).sort(),
  );
  assert.match(mandates.source.fileCommit, /^[0-9a-f]{40}$/);
  assert.ok(snapshot.mandatesSource.includes(mandates.source.fileCommit));
  assert.equal(snapshot.mandatesDate, mandates.source.fileDate);
  // Peacekeeping is part of the UN Secretariat card (as on Mandates).
  assert.equal(byCode.get("Peacekeeping Operations"), undefined);
  assert.deepEqual(snapshot.mergedInto, mergedInto);
  for (const code of ["UNFCCC", "UNCCD", "IARC", "PAHO", "UNITAID", "IRMCT"])
    assert.ok(
      snapshot.removed.some((row) => row.code === code),
      `${code} left the page`,
    );
});

test("scope: CEB expenditure joins where CEB has a row; else one sentence", () => {
  for (const entity of snapshot.entities) {
    if (entity.ceb === "own") {
      assert.equal(noCebRow[entity.code], undefined, entity.code);
      continue;
    }
    assert.equal(entity.ceb, noCebRow[entity.code], entity.code);
    assert.equal(entity.spending, 0, entity.code);
    assert.equal(entity.primarySdg, 0, entity.code);
    assert.ok(
      Object.values(entity.sdgSpending).every((amount) => amount === 0),
      entity.code,
    );
  }
  for (const code of [
    "ECA",
    "ECE",
    "ECLAC",
    "ESCAP",
    "ESCWA",
    "UNCTAD",
    "UNIDIR",
    "UNRISD",
  ])
    assert.equal(byCode.get(code).ceb, "secretariat", code);
  // ITC reports to CEB in its own row (agency code ITC), not in the UN
  // Secretariat row; its 2025 data came with the CEB release of November
  // 2026.
  assert.equal(byCode.get("ITC").ceb, "own");
  assert.ok(byCode.get("ITC").spending > 0);
  // Seven organizations report their amounts by Goal as budget (CEB BUD).
  assert.deepEqual(
    snapshot.entities
      .filter((entity) => entity.goalAmounts === "budget")
      .map((entity) => entity.code),
    ["ILO", "IOM", "ITU", "UNCDF", "WFP", "WIPO", "WMO"],
  );
  // A tie for the largest Goal amount: no main Goal (ICAO, eight Goals).
  assert.equal(byCode.get("ICAO").primarySdg, 0);
  for (const code of ["IMF", "World Bank"])
    assert.equal(byCode.get(code).ceb, "not-reported", code);
  // The directory and the rows that left the page add up to all of CEB.
  close(
    snapshot.entities.reduce((sum, entity) => sum + entity.spending, 0) +
      snapshot.removed.reduce((sum, row) => sum + row.spending, 0),
    snapshot.totalSpending,
    "CEB total",
  );
});

test("scope: the page says the CEB sentence of each case", async () => {
  const { cebNote } = await moduleAt("src/components/system-orgs/model.ts");
  for (const entity of snapshot.entities)
    assert.equal(
      cebNote(entity),
      entity.ceb === "own" ? null : cebNotes[entity.ceb],
      entity.code,
    );
});

test("links: a later year or an out-of-date cycle picks Mandates; else ours", () => {
  const ours = (url) => ({ url, source: "results", text: url });
  const theirs = (name, url) => ({ url, name, text: `${name} ${url}` });
  assert.equal(latestYear("Strategic plan 2026–2029"), 2029);
  assert.equal(latestYear("plan 2026-29"), 2026);
  assert.equal(latestYear("no year here"), null);
  const pick = (a, b) => choosePlanLink("TEST", "strategicPlan", a, b).source;
  assert.equal(
    pick(
      ours("https://x.org/sp-2022-2025.pdf"),
      theirs("SP 2026–2029", "https://x.org/sp"),
    ),
    "mandates",
  );
  assert.equal(
    pick(
      ours("https://x.org/mts_2022.pdf"),
      theirs("Strategy", "https://x.org/s"),
    ),
    "mandates",
  );
  assert.equal(
    pick(
      ours("https://x.org/sp-2026-2029.pdf"),
      theirs("Strategy", "https://x.org/s"),
    ),
    "results",
  );
  assert.equal(
    pick(ours("https://x.org/sp"), theirs("Strategy", "https://x.org/s")),
    "results",
  );
  assert.equal(
    pick(ours("https://www.x.org/sp/"), theirs("SP 2030", "http://x.org/sp")),
    "results",
  );
  assert.equal(pick(null, theirs("Strategy", "https://x.org/s")), "mandates");
  assert.equal(pick(null, null), null);
  // By hand, with a reason.
  const unfpa = choosePlanLink(
    "UNFPA",
    "strategicPlan",
    ours("https://x.org/annex"),
    theirs("Plan", "https://x.org/plan"),
  );
  assert.equal(unfpa.source, "mandates");
  assert.match(unfpa.rule, /^By hand: /);
});

test("links: the checked annual report stays, unless Mandates links a newer edition", () => {
  const ours = {
    url: "https://x.org/ar2025.pdf",
    title: "Annual Report 2025",
    period: "2025",
    covers2025: true,
  };
  const choose = (name, url) =>
    chooseAnnualReport(ours, { name, url, text: `${name} ${url}` }).source;
  assert.equal(
    choose("The 2026 Annual Report", "https://x.org/annual-report/2026/"),
    "mandates",
  );
  // A landing page, or a later session about the same year: ours.
  assert.equal(
    choose("Annual Report 2026", "https://x.org/annual-report"),
    "results",
  );
  assert.equal(
    choose("Report for 2025", "https://x.org/2026/session/report.pdf"),
    "results",
  );
  assert.equal(
    chooseAnnualReport(
      { ...ours, url: null },
      { name: "AR", url: "https://x.org/ar", text: "" },
    ).source,
    "mandates",
  );
  assert.equal(chooseAnnualReport(null, null).url, null);
});

test("links: every link has its source; checked annual reports keep their URL", () => {
  const acronyms = {
    "UN Secretariat": "UN",
    "UN Women": "UN-Women",
    "World Bank": "WORLD BANK GROUP",
  };
  for (const entity of snapshot.entities) {
    for (const field of ["strategicPlan", "resultsFramework", "website"])
      assert.equal(
        Boolean(entity[field]),
        Boolean(entity.linkSources[field]),
        `${entity.code} ${field}`,
      );
    assert.equal(
      Boolean(entity.annualReport),
      Boolean(entity.linkSources.annualReport),
      entity.code,
    );
    for (const url of [
      entity.strategicPlan,
      entity.resultsFramework,
      entity.website,
      entity.annualReport?.url,
    ])
      if (url) assert.match(url, /^https?:\/\//, entity.code);
    if (entity.linkSources.annualReport === "results") {
      const row = reports.reports.find(
        (report) => report.acronym === (acronyms[entity.code] ?? entity.code),
      );
      assert.equal(entity.annualReport.url, row.url, entity.code);
    }
  }
  // A choice "none" by hand: no link, also when Results had one.
  for (const [code, types] of Object.entries(overrides))
    for (const [type, [side]] of Object.entries(types))
      if (side === "none") assert.equal(byCode.get(code)[type], null, code);
  // Mislabelled before: UNFPA's strategic plan was the results annex.
  assert.doesNotMatch(byCode.get("UNFPA").strategicPlan, /IRRF/);
  assert.equal(
    byCode.get("IMF").annualReport.url,
    "https://www.imf.org/annual-report/2026/",
  );
});

test("docs: the scope table has every organization with the links of the page", () => {
  const rows = parseCsv(
    readFileSync(
      new URL("../docs/organization-scope.csv", import.meta.url),
      "utf8",
    ),
  );
  const onPage = rows.filter((row) => row.on_page === "yes");
  assert.deepEqual(
    onPage.map((row) => row.code).sort(),
    [...byCode.keys()].sort(),
  );
  for (const row of onPage) {
    const entity = byCode.get(row.code);
    assert.equal(row.strategicPlan_url, entity.strategicPlan ?? "", row.code);
    assert.equal(
      row.resultsFramework_url,
      entity.resultsFramework ?? "",
      row.code,
    );
    assert.equal(
      row.annualReport_url,
      entity.annualReport?.url ?? "",
      row.code,
    );
    assert.equal(row.website_url, entity.website ?? "", row.code);
  }
  for (const row of snapshot.removed)
    assert.ok(
      rows.some((item) => item.code === row.code && item.on_page === "no"),
      row.code,
    );
  const md = readFileSync(
    new URL("../docs/organization-scope.md", import.meta.url),
    "utf8",
  );
  assert.ok(md.includes(mandates.source.fileCommit));
});
