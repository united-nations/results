// The scope of the Organizations page and the choice of its links
// (scripts/prepare-system-entities.mjs; docs/organization-scope.md).
//
// Scope (owner, 15 Dec 2026, option a): the organizations of the Mandates
// site (data/sources/mandates-un-system.json). CEB expenditure joins where
// CEB has a row for the organization.

/** CEB rows that are part of another card: their amounts are added to it. */
export const mergedInto = {
  UNODC: "UN Secretariat",
  "Peacekeeping Operations": "UN Secretariat",
};

/** Organizations without their own CEB row, and why. Every organization
 * of the scope without a CEB row must be here; the script throws else. */
export const noCebRow = {
  // Their expenditure is inside the CEB row "UN Secretariat". UNIDIR
  // and UNRISD report as UN sub-agencies (UN-UNIDIR, UN-UNRISD), which
  // Open UN adds to the UN Secretariat row.
  ECA: "secretariat",
  ECE: "secretariat",
  ECLAC: "secretariat",
  ESCAP: "secretariat",
  ESCWA: "secretariat",
  UNCTAD: "secretariat",
  UNIDIR: "secretariat",
  UNRISD: "secretariat",
  // Not in the CEB financial statistics.
  IMF: "not-reported",
  "World Bank": "not-reported",
};
// ITC has its own CEB row (agency code ITC) since the CEB release of
// 20/26 November 2026; before, its 2025 data was missing.

/** Types of organization chosen by hand: [type, reason]. The type must
 * be a key of Open UN's system_groupings. */
export const categoryOverrides = {
  UNAIDS: [
    "Other Bodies",
    "The UN System Chart lists UNAIDS under the Economic and Social Council, “Other Bodies and Committees” (Mandates: other-ecosoc-body); Open UN has “Other Entities”.",
  ],
};

/** The one sentence for each case (card, panel, downloads). */
export const cebNotes = {
  secretariat: "Spending is part of the UN Secretariat figure",
  "not-reported": "Not reported to CEB",
};

/* Link types. Results: data/systemchart-entity-documents.json (cleaned
 * links of an earlier System Chart snapshot), else the System Chart, else
 * Open UN metadata; annual reports: data/annual-reports-2025.json (checked
 * by hand). Mandates: its reviewed links of that type. */
export const linkTypes = {
  strategicPlan: { mandates: "strategic-plan", label: "Strategic plan" },
  resultsFramework: {
    mandates: "results-framework",
    label: "Results framework",
  },
  annualReport: { mandates: "annual-report", label: "Annual report" },
};

/** Choices made by hand, with the reason (docs/organization-scope.md).
 * "mandates", "results", "none", or "checked" with a third item: a link
 * found and checked by hand for this site (its source is "results"). */
export const overrides = {
  UNFPA: {
    strategicPlan: [
      "mandates",
      "Results linked the annex with the results framework (IRRF) as the strategic plan.",
    ],
    resultsFramework: [
      "checked",
      "Results linked the general page on results-based management; the results framework is Annex 1 of the Strategic Plan 2026–2029 (DP/FPA/2025/9, IRRF; checked 17 Dec 2026).",
      "https://www.unfpa.org/sites/default/files/board-documents/DP.FPA_.2025.9%20-%20Strategic%20Plan%202026-2029%20-%20Annex%201%20-%20IRRF%20-%20FINAL%20-%2018Jul25.pdf",
    ],
  },
  UNICEF: {
    strategicPlan: [
      "mandates",
      "Results linked the draft for the Executive Board; Mandates links the adopted plan.",
    ],
  },
  ICAO: {
    strategicPlan: [
      "mandates",
      "Results linked a page of the old www2023 site; Mandates links the plan itself.",
    ],
  },
  WMO: {
    strategicPlan: [
      "mandates",
      "Results linked the mandate page, which is not a plan.",
    ],
    resultsFramework: [
      "checked",
      "The Results link (community.wmo.int operational planning) is gone (HTTP 404). The Operating Plan 2024–2027 to Congress (Cg-19/INF. 3.1(1a)) sets the outputs and indicators of the Strategic Plan 2024–2027; the Operating Plan 2026–2027 on wmo.int needs a sign-in (checked 17 Dec 2026).",
      "https://meetings.wmo.int/Cg-19/InformationDocuments/Cg-19-INF03-1(1a)-OPERATING_PLAN_en.pdf",
    ],
  },
  WHO: {
    strategicPlan: [
      "checked",
      "Results linked the WHO strategy (2022–2026) for National Action Plans for Health Security, not WHO’s plan. WHO’s plan is the Fourteenth General Programme of Work 2025–2028 (“A Global Health Strategy for 2025–2028”, 19 May 2025; checked 17 Dec 2026). Mandates links the GPW overview page.",
      "https://www.who.int/publications/i/item/9789240101012",
    ],
  },
  UNCDF: {
    strategicPlan: [
      "mandates",
      "Results linked a news item of 25 January 2018 on the Strategic Framework 2018–2021; the Mandates page has the Strategic Framework 2026–2029 (checked 17 Dec 2026).",
    ],
  },
  UNRWA: {
    strategicPlan: [
      "checked",
      "The Mandates link now redirects to the general list of reports. The plan has a new page, “UNRWA Strategic Plan 2026-2029”, published 24 February 2026 (checked 17 Dec 2026).",
      "https://www.unrwa.org/news-reports/about-unrwa/unrwa-strategic-plan-2026-2029-0",
    ],
    resultsFramework: [
      "none",
      "Results linked the “Strategy & Policy” list, which has older strategies and no results framework (checked 17 Dec 2026).",
    ],
  },
  ISA: {
    strategicPlan: [
      "results",
      "The Mandates link is the consultation page of the plan.",
    ],
  },
  /* Old or wrong links that Results had, and no current document in the
   * Mandates or System Chart data (review, 15 Dec 2026). */
  IFAD: {
    strategicPlan: [
      "none",
      "Results linked the Strategic Framework 2016–2025 (cycle ended; the URL also had a stray character). Neither Mandates nor the System Chart has a current one.",
    ],
  },
  ICC: {
    strategicPlan: [
      "none",
      "Results linked the Strategic Plan 2023–2025 (cycle ended); the Mandates link is a general reports page.",
    ],
  },
  UNDP: {
    resultsFramework: [
      "none",
      "Results linked a page of a 2023 annual report, not the results framework.",
    ],
  },
  UNV: {
    resultsFramework: [
      "none",
      "Results linked the Strategic Framework 2022–2025 (cycle ended).",
    ],
  },
  ILO: {
    resultsFramework: [
      "none",
      "Results linked an evaluation of the framework, not the framework.",
    ],
  },
  UNAIDS: {
    strategicPlan: [
      "none",
      "The only Mandates link is the results and transparency portal, which is not a strategic plan.",
    ],
  },
};

/** The first year of the plan cycle is not enough: "2026–2029" and
 * "2022-2025" differ in the last year, so the latest year counts. Only
 * full four-digit years from 2000 to 2060. */
export function latestYear(text) {
  const years = [...String(text ?? "").matchAll(/(?<!\d)(20[0-6]\d)(?!\d)/g)]
    .map((match) => Number(match[1]))
    .filter((year) => year >= 2000 && year <= 2060);
  return years.length ? Math.max(...years) : null;
}

const plainUrl = (url) =>
  decodeURI(url)
    .replace(/^https?:\/\/(www\.)?/, "")
    .replace(/\/+$/, "")
    .toLowerCase();
export const sameUrl = (a, b) => plainUrl(a) === plainUrl(b);

/** A plan cycle that ended before this year is out of date. */
export const currentCycle = 2026;

/**
 * Strategic plan and results framework. `ours`: { url, source, text } or
 * null; `mandates`: { url, text } or null (text: name and URL, for the
 * year). Returns { url, source, rule }.
 * 1. One side only: that side.
 * 2. The same URL: ours.
 * 3. A choice by hand (overrides).
 * 4. Mandates names a later year: Mandates (the newer cycle).
 * 5. Ours names a cycle that ended before 2026 and the Mandates link has
 *    no year (a page with the current plan): Mandates.
 * 6. Else ours.
 */
export function choosePlanLink(code, type, ours, mandates) {
  const override = overrides[code]?.[type];
  if (override) {
    const [side, reason, url] = override;
    if ((side === "checked") !== Boolean(url))
      throw new Error(`${code} ${type}: only "checked" has its own link`);
    const chosen =
      side === "mandates"
        ? mandates
        : side === "results"
          ? ours
          : side === "checked"
            ? { url, source: "results" }
            : null;
    if (side !== "none" && !chosen)
      throw new Error(`${code} ${type}: override "${side}" has no link`);
    return {
      url: chosen?.url ?? null,
      source:
        side === "none"
          ? null
          : side === "mandates"
            ? "mandates"
            : chosen.source,
      rule: `By hand: ${reason}`,
    };
  }
  if (!ours && !mandates) return { url: null, source: null, rule: "" };
  if (!mandates)
    return { url: ours.url, source: ours.source, rule: "Only Results" };
  if (!ours)
    return { url: mandates.url, source: "mandates", rule: "Only Mandates" };
  if (sameUrl(ours.url, mandates.url))
    return { url: ours.url, source: ours.source, rule: "Same link" };
  const yearOurs = latestYear(ours.text);
  const yearMandates = latestYear(mandates.text);
  if (yearMandates !== null && yearMandates > (yearOurs ?? 0))
    return {
      url: mandates.url,
      source: "mandates",
      rule: `Mandates is newer (${yearMandates} vs ${yearOurs ?? "no year"})`,
    };
  if (yearMandates === null && yearOurs !== null && yearOurs < currentCycle)
    return {
      url: mandates.url,
      source: "mandates",
      rule: `Results is out of date (cycle to ${yearOurs})`,
    };
  return {
    url: ours.url,
    source: ours.source,
    rule: "Results is as new and more specific",
  };
}

/**
 * Annual report. `ours`: the hand-checked row (a URL only when it was
 * verified); `mandates`: { url, text }.
 * 1. Ours has a checked URL: ours, unless Mandates names a later year
 *    than our report, in its title and in its URL (a newer edition, not
 *    a landing page and not a later session about the same year).
 * 2. Ours has no checked URL: Mandates.
 */
export function chooseAnnualReport(ours, mandates) {
  if (ours?.url) {
    const yearOurs = latestYear(`${ours.title} ${ours.period}`);
    const yearMandates = mandates ? latestYear(mandates.name) : null;
    if (
      yearMandates !== null &&
      yearOurs !== null &&
      yearMandates > yearOurs &&
      mandates.url.includes(String(yearMandates))
    )
      return {
        url: mandates.url,
        title: mandates.name,
        year: yearMandates,
        source: "mandates",
        rule: `Mandates links a newer edition (${yearMandates})`,
      };
    return {
      url: ours.url,
      title: ours.title,
      year: ours.covers2025 ? 2025 : null,
      source: "results",
      rule:
        mandates && sameUrl(ours.url, mandates.url)
          ? "Same link"
          : mandates
            ? "Results is checked by hand and more specific"
            : "Only Results",
    };
  }
  if (mandates)
    return {
      url: mandates.url,
      title: mandates.name,
      year: latestYear(`${mandates.name} ${mandates.url}`),
      source: "mandates",
      rule: ours ? "Results has no checked link" : "Only Mandates",
    };
  return { url: null, title: null, year: null, source: null, rule: "" };
}

/** Labels of the sources in the scope document. */
export const sourceNames = {
  results: "Results",
  mandates: "Mandates",
  checked: "a link checked by hand",
};

const csvCell = (value) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** docs/organization-scope.csv and .md from the rows of the script. */
export function scopeDocuments(rows, source) {
  const columns = [
    "code",
    "name",
    "on_page",
    "on_results_before",
    "on_mandates",
    "system_chart_category",
    "mandates_type",
    "ceb_expenditure",
    ...Object.keys(linkTypes).flatMap((type) => [
      `${type}_url`,
      `${type}_source`,
      `${type}_rule`,
      `${type}_before`,
    ]),
    "website_url",
    "website_source",
    "changed_links",
  ];
  const csv = [
    columns.join(","),
    ...rows.map((row) => columns.map((key) => csvCell(row[key])).join(",")),
  ].join("\n");

  const yes = (value) => (value ? "yes" : "–");
  const link = (url, source) =>
    url ? `[${sourceNames[source] ?? source}](${url})` : "–";
  const onPage = rows.filter((row) => row.on_page === "yes");
  const count = (rule) => onPage.filter(rule).length;
  const changed = onPage.filter((row) => row.changed_links);
  const stats = Object.keys(linkTypes).map((type) => {
    const by = (source) => count((row) => row[`${type}_source`] === source);
    return `| ${linkTypes[type].label} | ${by("mandates")} | ${by("results")} | ${count((row) => !row[`${type}_url`])} |`;
  });
  const md = `<!-- Generated by scripts/prepare-system-entities.mjs. Do not edit by hand: change the rules in scripts/lib/organization-scope.mjs and run the script again. -->

# Organizations: scope and links

The Organizations page (\`/system/organizations/\`) lists the
${onPage.length} organizations of the Mandates site (owner decision, 15 Dec
2026). The list and the Mandates links come from
[${source.mandates.file}](${source.mandates.url})
(copy: \`data/sources/mandates-un-system.json\`, made by
\`scripts/sync-mandates-orgs.mjs\`). Names, descriptions and logos come
from the UN System Chart (${source.chart}), else from Open UN; a few
descriptions were corrected by hand (\`scripts/prepare-system-entities.mjs\`).
Types of organization are the System Chart groups in Open UN's list of
entities (${source.metadata}); ${Object.entries(categoryOverrides)
    .map(([code, [type, reason]]) => `${code} is “${type}” by hand: ${reason}`)
    .join(" ")} Expenditure comes from CEB via Open UN (${source.ceb}).

The table in [organization-scope.csv](organization-scope.csv) has one row
for each organization, also for those that left the page.

## Expenditure

- ${count((row) => row.ceb_expenditure === "own row")} organizations have their own CEB row.
- The UN Secretariat card adds the CEB rows of UNODC and Peacekeeping
  Operations. Peacekeeping has no card of its own (as on Mandates).
- ${count((row) => row.ceb_expenditure === cebNotes.secretariat)} organizations have no CEB row of their own: “${cebNotes.secretariat}”.
- ${count((row) => row.ceb_expenditure === cebNotes["not-reported"])} organizations are not in the CEB statistics: “${cebNotes["not-reported"]}”.
- Left the page (CEB rows without a Mandates entry): ${rows
    .filter((row) => row.ceb_expenditure === "own row (not on the page)")
    .map((row) => row.code)
    .join(", ")}. Their expenditure stays in the CEB totals by Goal.
- By Goal, CEB has expenditure for most organizations, but budget for
  ${source.budgetByGoal.join(", ")}: they report their amounts by Goal as
  budget (CEB type BUD). For them the page says “expenditure or budget”.
- An organization with the same largest amount on two or more Goals
  (ICAO) has no main Goal: its dot is grey.

## How the links are chosen

Strategic plan and results framework, in this order:

1. Only one site has a link: that link.
2. Both have the same link: it stays.
3. A choice by hand, with its reason (below).
4. The Mandates link names a later year (for example a 2026–2029 plan):
   Mandates.
5. The Results link is for a cycle that ended before ${currentCycle}, and
   the Mandates link is a page without a year: Mandates.
6. Else the Results link stays (as new, and more specific).

Annual report: the hand-checked report of Results stays (most are the
2025 PDF), unless the Mandates link names a newer edition in its title and
in its URL. When
Results has no checked link, the Mandates link is used.

Website: the Mandates homepage, else the System Chart link.

Results here means the links the page had before: the cleaned links of
\`data/systemchart-entity-documents.json\` (an earlier System Chart
snapshot), else the System Chart, else Open UN metadata; and the
hand-checked annual reports of \`data/annual-reports-2025.json\`. For the
organizations that are new on the page, Results has only the annual
report: their System Chart plan links were never checked for this site
(some point to other documents), so they are not used.

### Choices by hand

On 15 Dec 2026, the links that Results had and whose name or URL
names a cycle that ended before ${currentCycle} were checked by hand. Links
without a year in their URL stayed by rule 6 without a new check. A data
review on 17 Dec 2026 opened all links of the page; it found such links
that were out of date or not the document of their type (WHO, UNCDF), a
link that was gone (WMO) and one that now redirects to a general list
(UNRWA). They are corrected below. Where no current document could be
found, the page shows no link.

${Object.entries(overrides)
  .flatMap(([code, types]) =>
    Object.entries(types).map(
      ([type, [side, reason, url]]) =>
        `- ${code}, ${linkTypes[type].label.toLowerCase()}: ${side === "none" ? "no link" : side === "checked" ? `[${sourceNames.checked}](${url})` : sourceNames[side]}. ${reason}`,
    ),
  )
  .join("\n")}

## Sources of the links on the page

| Link | Mandates | Results | None |
|---|---|---|---|
${stats.join("\n")}

${changed.length} organizations on the page have at least one link that
differs from the link Results had before.

## Organizations

| Organization | Results before | Mandates | System Chart type | Strategic plan | Results framework | Annual report | Changed |
|---|---|---|---|---|---|---|---|
${rows
  .map(
    (row) =>
      `| ${row.code}${row.on_page === "yes" ? "" : row.ceb_expenditure.startsWith("added to") ? ` (in ${row.ceb_expenditure.slice(9)})` : " (left)"} | ${yes(row.on_results_before === "yes")} | ${yes(row.on_mandates === "yes")} | ${row.system_chart_category || "–"} | ${link(row.strategicPlan_url, row.strategicPlan_source)} | ${link(row.resultsFramework_url, row.resultsFramework_source)} | ${link(row.annualReport_url, row.annualReport_source)} | ${
        row.changed_links
          ? row.changed_links
              .split(" ")
              .map((type) => linkTypes[type].label.toLowerCase())
              .join(", ")
          : "–"
      } |`,
  )
  .join("\n")}
`;
  return { csv: `${csv}\n`, md };
}
