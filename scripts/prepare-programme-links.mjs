// The programme links of the proposed programme budget 2027: for each budget
// section, office and subprogramme, its mandates (Mandate Registry), its
// 2025 expenditure (Open UN) and its results (this site), each with a count
// or amount and a link. Mandates and Open UN copy the file into their own
// repositories and show the links in their tables and panels, so the three
// sites show the same numbers.
//
// It reads only the files this site's panels already show:
//   data/secretariat-mandates-2027.json   (scripts/prepare-secretariat-mandates.mjs)
//   data/secretariat-expenditure-2025.json (scripts/prepare-secretariat-budget.mjs)
//   the results of data/ppb-2027.json, counted as the download counts them
//   (src/lib/downloads/secretariat.ts).
// Writes public/data/programme-links-2027.json (served at
// https://results.un.org/data/programme-links-2027.json).
//
// Usage (from the repository root): node scripts/prepare-programme-links.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { moduleAt } from "./lib/moduleAt.mjs";

const output = "public/data/programme-links-2027.json";
const resultsHost = "https://results.un.org";
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const readJson = (path) => {
  const bytes = readFileSync(path);
  return { json: JSON.parse(bytes), sha256: sha(bytes) };
};

const mandates = readJson("data/secretariat-mandates-2027.json");
const expenditure = readJson("data/secretariat-expenditure-2025.json");
const ppb = readJson("data/ppb-2027.json");
assert.equal(mandates.json.budgetVersion, "ppb2027");
assert.equal(expenditure.json.year, 2025);
assert.equal(ppb.json.edition, 2027);

const { secretariatResultsSet } = await moduleAt(
  "src/lib/downloads/secretariat.ts",
);
const { openBudgetLink, formatExpenditure } = await moduleAt(
  "src/lib/secretariat-budget.ts",
);
const tables = Object.fromEntries(
  secretariatResultsSet().tables.map((table) => [table.key, table.rows]),
);
const results = tables.results;
const offices = tables.offices;
const subprogrammes = tables.subprogrammes;
assert.ok(results.length > 900, `only ${results.length} results`);

const resultsHref = (params) =>
  `${resultsHost}/secretariat/results/?${new URLSearchParams(params)}`;
const mandateScopes = (scopes) =>
  (scopes ?? []).map(({ count, href, label }) => ({ count, href, label }));
const money = (allocation) => {
  if (!allocation) return null;
  const link = openBudgetLink(expenditure.json, allocation.nodeIds);
  return {
    amount: allocation.amount,
    text: formatExpenditure(allocation.amount, allocation.chf),
    href: link.href,
    nodeIds: allocation.nodeIds,
  };
};

const rows = {};
const byMandatesRow = {};
const byOpenNode = {};
const add = (key, row, scopes, allocation) => {
  assert.ok(!rows[key], `duplicate key ${key}`);
  rows[key] = row;
  for (const scope of scopes ?? []) {
    if (!scope.rowId) continue;
    (byMandatesRow[scope.rowId] ??= []).push(key);
  }
  for (const id of allocation?.nodeIds ?? []) (byOpenNode[id] ??= []).push(key);
};

// Sections: results printed in the section (Section 23 results keep their
// printed section, as in the download).
const sections = [...new Set(results.map((result) => result.budgetSection))];
for (const section of sections.sort((a, b) =>
  a.localeCompare(b, "en", { numeric: true }),
)) {
  const scopes = mandates.json.sections[section];
  const allocation = expenditure.json.sections[`section:${section}`];
  const printed = results.filter((result) => result.budgetSection === section);
  add(
    `section:${section}`,
    {
      level: "section",
      section,
      label: printed[0].sectionTitle,
      results: {
        count: printed.length,
        href: resultsHref({ section }),
      },
      mandates: mandateScopes(scopes),
      expenditure: money(allocation),
    },
    scopes,
    allocation,
  );
}

// Offices: all results of the office (the count of the results page). The
// office's own section is its first printed section that is not Section 23
// (regular programme of technical cooperation), where its office panel is.
const skipped = [];
for (const office of offices) {
  // Section 23 budget units with no results and no printed programme text
  // ("Sectoral advisory services"): no page on this site to link to.
  if (!office.budgetSections.length && office.count === 0) {
    skipped.push({
      office: office.officeId,
      reason: "no results and no printed section",
    });
    continue;
  }
  const own =
    office.budgetSections.find((section) => section !== "23") ??
    office.budgetSections[0];
  assert.ok(own, `office ${office.officeId} has no section`);
  const scopes = mandates.json.entities[`${own}:${office.officeId}`];
  const allocation =
    expenditure.json.entities[`${office.officeId}|section:${own}`];
  add(
    `office:${office.officeId}`,
    {
      level: "office",
      section: own,
      sections: office.budgetSections,
      office: office.officeId,
      officeCode: office.officeCode,
      label: office.office,
      results: {
        count: office.count,
        href:
          office.subprogrammes > 0
            ? resultsHref({ office: `${own}:${office.officeId}` })
            : resultsHref({ programme: `${office.officeId}:entity` }),
      },
      mandates: mandateScopes(scopes),
      expenditure: money(allocation),
    },
    scopes,
    allocation,
  );
}

// Subprogrammes.
for (const programme of subprogrammes) {
  const key = `${programme.officeId}:${programme.subprogrammeId}`;
  const scopes = mandates.json.subprogrammes[key];
  const allocation = expenditure.json.subprogrammes[key];
  const office = offices.find((entry) => entry.officeId === programme.officeId);
  add(
    key,
    {
      level: "subprogramme",
      section: programme.budgetSections[0],
      office: programme.officeId,
      officeCode: office.officeCode,
      number: programme.number,
      label: programme.name,
      results: {
        count: programme.count,
        href: resultsHref({ programme: key }),
      },
      mandates: mandateScopes(scopes),
      expenditure: money(allocation),
    },
    scopes,
    allocation,
  );
}

const document = {
  edition: 2027,
  about:
    "Links between the mandates, the 2025 expenditure and the results of each section, office and subprogramme of the proposed programme budget for 2027 (A/81/6). Mandate counts can overlap between levels and must not be added up; result counts and amounts can be added up within one level.",
  sources: {
    mandates: {
      url: mandates.json.sourceUrl,
      retrievedAt: mandates.json.retrievedAt,
      sha256: mandates.sha256,
    },
    expenditure: {
      ...expenditure.json.source,
      year: expenditure.json.year,
      dataSha256: expenditure.sha256,
    },
    results: { file: "data/ppb-2027.json", sha256: ppb.sha256 },
  },
  rows,
  skipped,
  byMandatesRow,
  byOpenNode,
};
writeFileSync(output, `${JSON.stringify(document, null, 2)}\n`);

const levels = Object.values(rows).reduce((count, row) => {
  count[row.level] = (count[row.level] ?? 0) + 1;
  return count;
}, {});
const missing = (facet) =>
  Object.values(rows).filter((row) =>
    facet === "mandates" ? !row.mandates.length : !row[facet],
  ).length;
console.log(
  `Wrote ${output}: ${JSON.stringify(levels)}; without mandates ${missing("mandates")}, without expenditure ${missing("expenditure")}; ${Object.keys(byMandatesRow).length} registry rows and ${Object.keys(byOpenNode).length} Open UN nodes indexed.`,
);
