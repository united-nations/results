import fs from "node:fs";
import path from "node:path";
import { format } from "prettier";
import {
  categoryOverrides,
  cebNotes,
  chooseAnnualReport,
  choosePlanLink,
  linkTypes,
  mergedInto,
  noCebRow,
  sameUrl,
  scopeDocuments,
} from "./lib/organization-scope.mjs";

// Explicit, local snapshot preparation; never reads or writes a database.
// The organizations: the Mandates list (data/sources/mandates-un-system.json,
// scripts/sync-mandates-orgs.mjs). Expenditure: CEB via Open UN. Names,
// descriptions and logos: the UN System Chart, else Open UN. Types: the
// System Chart groups in Open UN's list of entities (entities.json), with
// the choices by hand of categoryOverrides. Writes
// data/system-entities.json and docs/organization-scope.{md,csv}.
// The Open UN and System Chart checkouts must be at the given commits.
const [openRoot, chartRoot, openRevision, chartRevision] =
  process.argv.slice(2);
if (!openRoot || !chartRoot || !openRevision || !chartRevision) {
  throw new Error(
    "Usage: node scripts/prepare-system-entities.mjs <open-repo> <system-chart-repo> <open-commit> <chart-commit>",
  );
}
const read = (root, file) =>
  JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const year = 2025;
const spending = read(openRoot, `public/data/sdg-expenses-${year}.json`);
const metadata = read(openRoot, "public/data/entities.json");
const chart = read(chartRoot, "public/un-entities.json");
const taxonomy = read(openRoot, "data/organization-taxonomies.json");
const prior = read(
  process.cwd(),
  "data/systemchart-entity-documents.json",
).categories.flatMap((group) => group.entities);
const financial = read(
  openRoot,
  `public/data/entity-spending-${year}.json`,
).filter((row) => row.source === "ceb");
const total = financial.reduce((sum, row) => sum + row.amount, 0);
const validUrl = (value) => {
  if (typeof value !== "string" || !/^https?:\/\//.test(value)) return null;
  // Some source fields contain several concatenated URLs. Keep the first.
  return value.split(/\s+https?:\/\/|(?<=.)(?=https?:\/\/)/)[0].trim();
};
const logoDir = "public/images/system-entities";
fs.mkdirSync(logoDir, { recursive: true });
/* Copy a System Chart logo. Two fix steps for SVG files, each logged:
 * - an XML declaration that names an encoding its bytes do not have
 *   (WHO.svg says utf-16, but the file is plain UTF-8) gets
 *   encoding="utf-8"; with the wrong declaration an XML parser can reject
 *   the file. Any other mismatch stops the script.
 * - a root <svg> without a viewBox but with numeric width and height, in
 *   px or without a unit (UNFPA.svg, WTO.svg, WB.svg), gets
 *   viewBox="0 0 W H", so the logo scales inside
 *   the card slot (without it, browsers crop it).
 * Every other byte is copied unchanged. */
const copyLogo = (from, to) => {
  const name = path.basename(from);
  const bytes = fs.readFileSync(from);
  if (path.extname(from) !== ".svg") {
    fs.copyFileSync(from, to);
    return;
  }
  const declared = bytes
    .toString("latin1", 0, 200)
    .match(/^<\?xml[^>]*\sencoding=["']([^"']+)["']/)?.[1];
  const isUtf16 =
    (bytes[0] === 0xff && bytes[1] === 0xfe) ||
    (bytes[0] === 0xfe && bytes[1] === 0xff) ||
    bytes.includes(0);
  if (declared && !/^utf-?8$/i.test(declared) && !/^utf-?16/i.test(declared))
    throw new Error(`${name}: unexpected declared encoding "${declared}".`);
  if (declared && /^utf-?8$/i.test(declared) && isUtf16)
    throw new Error(`${name}: declares utf-8 but the bytes look like UTF-16.`);
  if (isUtf16) {
    fs.copyFileSync(from, to);
    return;
  }
  let text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  let changed = false;
  if (declared && /^utf-?16/i.test(declared)) {
    text = text.replace(
      /^(<\?xml[^>]*\sencoding=["'])[^"']+(["'])/,
      "$1utf-8$2",
    );
    changed = true;
    console.log(
      `${name}: declared encoding "${declared}" but the bytes are UTF-8; wrote encoding="utf-8".`,
    );
  }
  const root = text.match(/<svg\b[^>]*>/);
  if (!root) throw new Error(`${name}: no <svg> root element.`);
  if (!/\sviewBox=/.test(root[0])) {
    const size = (attribute) =>
      root[0].match(
        new RegExp(`\\s${attribute}=["']([0-9]+(?:\\.[0-9]+)?)(?:px)?["']`),
      )?.[1];
    const width = size("width");
    const height = size("height");
    if (width && height) {
      text =
        text.slice(0, root.index) +
        root[0].replace(/^<svg/, `<svg viewBox="0 0 ${width} ${height}"`) +
        text.slice(root.index + root[0].length);
      changed = true;
      console.log(
        `${name}: no viewBox; added viewBox="0 0 ${width} ${height}" from its width and height.`,
      );
    }
  }
  if (changed) fs.writeFileSync(to, text, "utf8");
  else fs.copyFileSync(from, to);
};
const mandates = read(process.cwd(), "data/sources/mandates-un-system.json");
const annualReports = read(process.cwd(), "data/annual-reports-2025.json");

/* Codes of other sources where they differ from the Mandates code. */
const chartCodes = {
  "UN Secretariat": "UN",
  "UN Women": "UN-Women",
  "World Bank": "WORLD BANK GROUP",
};
const metadataCodes = { "World Bank": "WORLD BANK GROUP" };
const logoNames = { "World Bank": "WB" };
const reportAcronyms = {
  "UN Secretariat": "UN",
  "UN Women": "UN-Women",
  "World Bank": "WORLD BANK GROUP",
};
/* Type when neither Open UN nor the System Chart has one. */
const mandatesTypes = {
  secretariat: "UN Secretariat",
  "fund-programme": "Funds and Programmes",
  "specialized-agency": "Specialized Agencies",
  "related-organization": "Related Organizations",
  "other-entity": "Other Entities",
  "research-training": "Research and Training",
  "regional-commission": "Regional Commissions",
  "other-ecosoc-body": "Other Bodies",
};
/* Descriptions written or corrected by hand (review, 17 Dec 2026): a
 * typo, and copy in the first person ("we", "our") put in the third
 * person with the same content. FAO and WFP: the wording Open UN
 * reviewed. Every other description is the System Chart text unchanged. */
const descriptions = {
  "UN Secretariat":
    "The departments and offices of the UN Secretariat, including UN peacekeeping operations.",
  ECLAC:
    "The ECLAC coordinates policies for the promotion of sustainable Latin American and Caribbean economic development and to foster regional and international trade.",
  FAO: "The FAO aims to: raise levels of nutrition and standards of living; secure improvements in food production and distribution; better the conditions of rural people; and contribute toward an expanding world economy and ensure freedom from hunger.",
  WFP: "The World Food Programme is the world’s largest humanitarian organization saving lives in emergencies and using food assistance to build a pathway to peace, stability and prosperity, for people recovering from conflict, disasters and the impact of weather extremes.",
  UNFPA:
    "UNFPA is the United Nations sexual and reproductive health agency. Its mission is to deliver a world where every pregnancy is wanted, every childbirth is safe and every young person's potential is fulfilled.",
  "UN-Habitat":
    "UN-Habitat works for a better urban future. Based in over 90 countries, it promotes the development of socially and environmentally sustainable cities, towns and communities, and strives for adequate shelter with better living standards for all.",
  "UN Women":
    "UN Women works for gender equality: it develops and upholds standards and works for an environment in which every woman and girl can exercise her human rights and live up to her full potential. It works with advocates and decision-makers from all walks of life.",
  UNRISD:
    "UNRISD co-creates knowledge and insight on the social dimensions of contemporary development issues through interdisciplinary research and policy analysis with its global networks.",
};
/* Whether the CEB amounts by Goal of an organization are expenditure
 * (EXP) or budget (BUD): seven organizations report them as budget. */
const goalKeys = [
  ...Array.from({ length: 17 }, (_, i) => String(i + 1)),
  "non_sdg",
];
const reportedAs = (type) =>
  new Set(
    goalKeys.flatMap((key) =>
      Object.keys(
        spending[key]?.financialInformationTypes?.[type]?.entities ?? {},
      ),
    ),
  );
const asBudget = reportedAs("BUD");
const asExpenditure = reportedAs("EXP");
for (const code of asBudget)
  if (asExpenditure.has(code))
    throw new Error(
      `${code}: CEB Goal amounts are both budget and expenditure`,
    );

const cebCodes = new Set(financial.map((row) => row.entity));
for (const [member, target] of Object.entries(mergedInto)) {
  if (!cebCodes.has(member)) throw new Error(`No CEB row ${member}`);
  if (!cebCodes.has(target)) throw new Error(`No CEB row ${target}`);
}
const inScope = new Set(mandates.organizations.map((org) => org.code));
for (const code of Object.keys(noCebRow)) {
  if (!inScope.has(code))
    throw new Error(`noCebRow: ${code} is not on Mandates`);
  if (cebCodes.has(code)) throw new Error(`noCebRow: ${code} has a CEB row`);
}
const membersOf = (code) => [
  code,
  ...Object.keys(mergedInto).filter((member) => mergedInto[member] === code),
];
const sumOver = (code, amountOf) =>
  membersOf(code).reduce((sum, member) => sum + (amountOf(member) ?? 0), 0);
const amountOf = (code) =>
  financial.find((item) => item.entity === code)?.amount;

/** The hand-checked annual report row of an organization, by acronym. */
const reportRow = (code) => {
  const acronym = reportAcronyms[code] ?? code;
  const rows = annualReports.reports.filter((row) => row.acronym === acronym);
  if (rows.length > 1) throw new Error(`Two annual report rows ${acronym}`);
  return rows[0] ?? null;
};
/** Reviewed Mandates link of one type (the first, as Mandates lists it). */
const mandatesLink = (org, type) => {
  const resource = org.resources.find(
    (item) => item.types.includes(type) && item.review[type] === "approved",
  );
  return resource
    ? {
        url: resource.url,
        name: resource.name,
        text: `${resource.name} ${resource.url}`,
      }
    : null;
};

const scopeRows = [];
const entities = mandates.organizations
  .map((org) => {
    const code = org.code;
    const chartCode = chartCodes[code] ?? code;
    const meta = metadata.find(
      (item) => item.entity === (metadataCodes[code] ?? code),
    );
    const source = chart.find((item) => item.entity === chartCode);
    const old = prior.find((item) => item.code === chartCode);
    const own = cebCodes.has(code);
    if (!own && !noCebRow[code])
      throw new Error(
        `${code}: no CEB row; add it to noCebRow (scripts/lib/organization-scope.mjs)`,
      );
    const amounts = Object.fromEntries(
      Array.from({ length: 17 }, (_, i) => [
        String(i + 1),
        own
          ? sumOver(code, (member) => spending[String(i + 1)]?.entities[member])
          : 0,
      ]),
    );
    const ranked = Object.entries(amounts)
      .filter(([, amount]) => amount > 0)
      .sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]));
    /* No main Goal when the largest amount is shared by two or more Goals
     * (ICAO reports the same amount for eight Goals). */
    const tied =
      ranked.length > 1 && Math.abs(ranked[0][1] - ranked[1][1]) < 0.01;
    const logo = ["svg", "png"]
      .map((ext) =>
        path.join(
          chartRoot,
          "public/images/logos",
          `${logoNames[code] ?? chartCode}.${ext}`,
        ),
      )
      .find((file) => fs.existsSync(file));
    let logoPath = null;
    if (logo) {
      const filename = path.basename(logo);
      copyLogo(logo, path.join(logoDir, filename));
      logoPath = `/images/system-entities/${filename}`;
    }

    /* Links: what Results had (hand-checked, else System Chart, else Open
     * UN), Mandates, and the choice (scripts/lib/organization-scope.mjs). */
    const onResultsBefore = own && !mergedInto[code];
    /* Organizations new on the page: no System Chart or Open UN plan
     * links (nobody checked them for this site; some are wrong), only
     * Mandates and the hand-checked annual reports. */
    const oursPlan = (field, chartField) => {
      if (!onResultsBefore) return null;
      const candidates = [
        [old?.[field], "results"],
        [validUrl(source?.[chartField]), "results"],
        [validUrl(meta?.[chartField]), "results"],
      ].find(([url]) => url);
      return candidates
        ? { url: candidates[0], source: candidates[1], text: candidates[0] }
        : null;
    };
    const ours = {
      strategicPlan: oursPlan("strategicPlan", "strategic_plan_link"),
      resultsFramework: oursPlan("resultsFramework", "results_framework_link"),
    };
    const report = reportRow(code);
    const links = {
      strategicPlan: choosePlanLink(
        code,
        "strategicPlan",
        ours.strategicPlan,
        mandatesLink(org, linkTypes.strategicPlan.mandates),
      ),
      resultsFramework: choosePlanLink(
        code,
        "resultsFramework",
        ours.resultsFramework,
        mandatesLink(org, linkTypes.resultsFramework.mandates),
      ),
      annualReport: chooseAnnualReport(
        report,
        mandatesLink(org, linkTypes.annualReport.mandates),
      ),
    };
    const website = org.homepage
      ? { url: org.homepage, source: "mandates" }
      : validUrl(source?.entity_link)
        ? { url: validUrl(source.entity_link), source: "systemchart" }
        : null;
    const before = {
      strategicPlan: ours.strategicPlan?.url ?? null,
      resultsFramework: ours.resultsFramework?.url ?? null,
      annualReport: report?.url ?? null,
    };
    const changed = Object.keys(linkTypes).filter((type) => {
      const now = links[type].url;
      const was = before[type];
      return (now || was) && !(now && was && sameUrl(now, was));
    });
    const category =
      categoryOverrides[code]?.[0] ||
      meta?.system_grouping ||
      source?.category ||
      mandatesTypes[org.grouping] ||
      null;
    if (!category) throw new Error(`${code}: no type of organization`);
    if (!taxonomy.system_groupings.some((group) => group.key === category))
      throw new Error(`${code}: type ${category} is not in Open UN's list`);
    /* The System Chart has the official names (Open UN has "Food and
     * Agriculture Organization" without "of the United Nations"). */
    const name = source?.entity_long || meta?.entity_long || org.name;
    scopeRows.push({
      code,
      name,
      on_page: "yes",
      on_results_before: onResultsBefore ? "yes" : "no",
      on_mandates: "yes",
      system_chart_category: category,
      mandates_type: org.grouping,
      ceb_expenditure: own ? "own row" : cebNotes[noCebRow[code]],
      ...Object.fromEntries(
        Object.keys(linkTypes).flatMap((type) => [
          [`${type}_url`, links[type].url],
          [`${type}_source`, links[type].source],
          [`${type}_rule`, links[type].rule],
          [`${type}_before`, before[type]],
        ]),
      ),
      website_url: website?.url ?? null,
      website_source: website?.source ?? null,
      changed_links: onResultsBefore ? changed.join(" ") : "",
    });
    return {
      code,
      name,
      description:
        descriptions[code] ??
        (source?.entity_description || meta?.entity_description || null),
      category,
      logo: logoPath,
      website: website?.url ?? null,
      strategicPlan: links.strategicPlan.url,
      resultsFramework: links.resultsFramework.url,
      annualReport: links.annualReport.url
        ? {
            url: links.annualReport.url,
            title: links.annualReport.title,
            year: links.annualReport.year,
          }
        : null,
      /** Where each link comes from: "mandates" or "results" (the link
       * this page had before); the website: "mandates" or "systemchart". */
      linkSources: {
        strategicPlan: links.strategicPlan.source,
        resultsFramework: links.resultsFramework.source,
        annualReport: links.annualReport.source,
        website: website?.source ?? null,
      },
      /** "own": its own CEB row (with merged rows); "secretariat": inside
       * the UN Secretariat row; "not-reported": not in the CEB data. */
      ceb: own ? "own" : noCebRow[code],
      /** What the CEB amounts by Goal are: "expenditure", or "budget"
       * for the organizations that report them as budget (BUD). */
      goalAmounts: own ? (asBudget.has(code) ? "budget" : "expenditure") : null,
      primarySdg: ranked.length && !tied ? Number(ranked[0][0]) : 0,
      spending: own ? sumOver(code, amountOf) : 0,
      sdgSpending: {
        ...amounts,
        0: own
          ? sumOver(code, (member) => spending.non_sdg.entities[member])
          : 0,
      },
    };
  })
  .sort((a, b) => a.code.localeCompare(b.code, "en"));

/* CEB rows without a card: merged into one, or not on Mandates. */
const removed = financial
  .filter((row) => !inScope.has(row.entity) && !mergedInto[row.entity])
  .map((row) => ({
    code: row.entity,
    reason: "Not on the Mandates list",
    // Kept, so the Goal and function totals still reconcile.
    spending: row.amount,
    sdgSpending: {
      ...Object.fromEntries(
        Array.from({ length: 17 }, (_, i) => [
          String(i + 1),
          spending[String(i + 1)]?.entities[row.entity] ?? 0,
        ]),
      ),
      0: spending.non_sdg.entities[row.entity] ?? 0,
    },
  }))
  .sort((a, b) => a.code.localeCompare(b.code, "en"));
for (const row of removed)
  scopeRows.push({
    code: row.code,
    name:
      metadata.find((item) => item.entity === row.code)?.entity_long ??
      row.code,
    on_page: "no",
    on_results_before: "yes",
    on_mandates: "no",
    system_chart_category:
      metadata.find((item) => item.entity === row.code)?.system_grouping ?? "",
    mandates_type: "",
    ceb_expenditure: "own row (not on the page)",
  });
for (const [member, target] of Object.entries(mergedInto))
  scopeRows.push({
    code: member,
    name:
      metadata.find((item) => item.entity === member)?.entity_long ?? member,
    on_page: "no",
    on_results_before: member === "UNODC" ? "no" : "yes",
    on_mandates: "no",
    system_chart_category:
      metadata.find((item) => item.entity === member)?.system_grouping ?? "",
    mandates_type: "",
    ceb_expenditure: `added to ${target}`,
  });
scopeRows.sort(
  (a, b) =>
    (a.on_page === "yes" ? 0 : 1) - (b.on_page === "yes" ? 0 : 1) ||
    a.code.localeCompare(b.code, "en"),
);
const cardTotal = entities.reduce((sum, entity) => sum + entity.spending, 0);
const removedTotal = removed.reduce((sum, row) => sum + row.spending, 0);
if (Math.abs(cardTotal + removedTotal - total) > 1)
  throw new Error(
    `CEB total ${total} is not the cards (${cardTotal}) and the removed rows (${removedTotal})`,
  );

const goals = read(openRoot, "data/sdgs.json").goals.map((goal) => ({
  number: goal.number,
  name: goal.short_title,
  description: goal.title,
  icon: `/images/sdgs/${String(goal.number).padStart(2, "0")}.jpg`,
  spending: spending[String(goal.number)]?.total ?? 0,
  share: (spending[String(goal.number)]?.total ?? 0) / total,
}));
goals.push({
  number: 0,
  name: "Non-SDG",
  description:
    "Expenditure explicitly reported under CEB’s Non-SDG code (X00).",
  icon: null,
  spending: spending.non_sdg.total,
  share: spending.non_sdg.total / total,
});
const snapshot = {
  year,
  source: `https://github.com/united-nations/transparency/blob/${openRevision}/public/data/sdg-expenses-${year}.json`,
  metadataSource: `https://github.com/united-nations/transparency/blob/${openRevision}/public/data/entities.json`,
  chartSource: `https://github.com/UN-EOSG-Analytics/un-system-chart-navigator/blob/${chartRevision}/public/un-entities.json`,
  mandatesSource: mandates.source.url,
  mandatesDate: mandates.source.fileDate,
  iconsSource: "https://sdgs.un.org/goals",
  /** All CEB expenditure (also of the rows in `removed`): the Goal
   * totals and shares are for the whole UN system. */
  totalSpending: total,
  nonSdgSpending: spending.non_sdg.total,
  unspecifiedSpending: spending.sdg_not_specified.total,
  /** CEB rows that are part of another card. */
  mergedInto,
  /** CEB rows without a card (not on the Mandates list). */
  removed,
  categories: taxonomy.system_groupings
    .filter((group) => entities.some((entity) => entity.category === group.key))
    .map((group) => ({
      ...group,
      spending: entities
        .filter((entity) => entity.category === group.key)
        .reduce((sum, entity) => sum + entity.spending, 0),
    })),
  goals,
  entities,
};
fs.writeFileSync(
  "data/system-entities.json",
  `${JSON.stringify(snapshot, null, 2)}\n`,
);
const docs = scopeDocuments(scopeRows, {
  mandates: mandates.source,
  ceb: snapshot.source,
  metadata: snapshot.metadataSource,
  chart: snapshot.chartSource,
  budgetByGoal: entities
    .filter((entity) => entity.goalAmounts === "budget")
    .map((entity) => entity.code),
});
fs.writeFileSync("docs/organization-scope.csv", docs.csv);
fs.writeFileSync(
  "docs/organization-scope.md",
  await format(docs.md, { parser: "markdown" }),
);
console.log(
  `Prepared ${entities.length} organizations for ${year} (${entities.filter((e) => e.ceb === "own").length} with CEB expenditure); ${removed.length} CEB rows left the page.`,
);
