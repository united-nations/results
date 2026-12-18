/* The UN System organizations download sets. "system-organizations": the
 * organizations (the Mandate Registry list) with their reports and plans;
 * the only set of the Organizations page on the public profile.
 * "system-organization-results": the same, and their results from the 2025
 * annual reports with the figures of those results (extended profile
 * only). The files hold no monetary amounts. */
import { categoryLabel, plainName } from "@/components/system-orgs/model";
import { openOrganizationUrl } from "@/lib/sister-sites";
import {
  cardOf,
  resultCitation,
  withPdfSha256,
  type ExtractedResult,
  type ExtractedSource,
} from "@/lib/system-results";
import snapshot from "../../../data/system-entities.json";
import extractedFile from "../../../data/system-results-2025.json";
import type { Column, DownloadSet, Row } from "./types";

const column = (
  key: string,
  header: string,
  type: Column["type"],
  description: string,
): Column => ({ key, header, type, description });

type Metric = {
  value: number | null;
  valueText: string;
  unit: string;
  valueType: string;
  period: string;
  cumulative: boolean;
  qualifier: string;
};

const flagLabels: Record<string, string> = {
  cumulative_multi_year: "Figure adds up more than one year",
  sdg_inferred: "Goals inferred by the AI model, not printed",
  table_or_infographic: "From a table or infographic",
  no_metric: "No figure",
  double_counting_risk: "May overlap with other results",
  period_differs_from_2025: "Period is not 2025",
  attribution_unclear: "Attribution unclear",
  joint_or_collective: "Joint or collective result",
  self_assessed_rating: "Self-assessed rating",
  vague_quantity: "Quantity not exact",
};

const levelLabels: Record<string, string> = {
  activity: "Activity",
  output: "Output",
  outcome: "Outcome",
  impact: "Impact",
};

const attributionLabels: Record<string, string> = {
  direct: "Direct",
  supported: "Supported",
  joint: "Joint",
  collective: "Collective",
};

const label = (labels: Record<string, string>, value: string, what: string) => {
  const text = labels[value];
  if (!text) throw new Error(`System results: unknown ${what} "${value}"`);
  return text;
};

const valueTypes: Record<string, string> = {
  actual: "Actual",
  baseline: "Baseline",
};

/** Where a link comes from (entities[].linkSources). */
const linkSourceNames: Record<string, string> = {
  mandates: "Mandate Registry",
  results: "this website",
  systemchart: "UN System Chart",
};
const linkSources = (entity: (typeof snapshot.entities)[number]) =>
  (
    [
      ["strategicPlan", "Strategic plan"],
      ["resultsFramework", "Results framework"],
      ["annualReport", "Annual report"],
      ["website", "Website"],
    ] as const
  )
    .flatMap(([field, label]) => {
      const source = entity.linkSources[field];
      if (!source) return [];
      const name = linkSourceNames[source];
      if (!name)
        throw new Error(`${entity.code}: unknown link source ${source}`);
      return [`${label}: ${name}`];
    })
    .join("; ");

export const aiExtractionNote =
  "Extracted from the annual reports with an AI model and checked against the report text in a second AI pass; not checked by a person.";

const scales: Record<string, number> = {
  thousand: 1e3,
  million: 1e6,
  billion: 1e9,
};

/** The full number: "26.6 million" with value 26.6 gives 26 600 000. The
 * source keeps the number as written, without its scale word. */
export function fullValue(value: number | null, printed: string) {
  const words = [
    ...new Set(printed.toLowerCase().match(/\b(thousand|million|billion)\b/g)),
  ];
  if (words.length > 1)
    throw new Error(`Result figure "${printed}": more than one scale word`);
  if (value === null || !words.length) return value;
  return Math.round(value * scales[words[0]] * 1000) / 1000;
}

/** Source and version of the organization list (data/system-entities.json). */
const organizationsSource = `Organizations: the UN System organizations of the Mandate Registry (${snapshot.mandatesSource}), with their names from the UN System Chart (${snapshot.chartSource}), their type as Open UN lists the System Chart groups (${snapshot.metadataSource}; UNAIDS by hand, as in the System Chart) and their links from the Mandate Registry or this website (rule: docs/organization-scope.md).`;
const organizationsVersion = `Mandate Registry list of ${snapshot.mandatesDate}`;
const secretariatNote =
  "“UN Secretariat” includes peacekeeping operations and UNODC. The UN Secretariat downloads use the programme budget, which also counts UNHCR, UNRWA, UNEP, UN Women and UN-Habitat (own rows here) and leaves out peacekeeping.";

export function systemOrganizationResultsSet(): DownloadSet {
  const sources = extractedFile.sources as unknown as (ExtractedSource & {
    report: { title: string };
    extraction: { verifiedOn: string };
  })[];
  // Only reviewed results of organizations on the page, as the
  // Organizations page (joinSystemResults; cardOf throws on unknown codes).
  const scope = {
    cards: snapshot.entities.map(({ code }) => code),
    mergedInto: snapshot.mergedInto,
    removed: snapshot.removed,
  };
  const results = withPdfSha256(
    (extractedFile.results as unknown as ExtractedResult[]).filter(
      (result) =>
        result.reviewed &&
        cardOf(scope, result.code, `System result ${result.id}`) !== null,
    ),
    sources,
  );
  const sourceByCode = new Map(sources.map((source) => [source.code, source]));
  const codes = new Set(scope.cards);
  const names = new Map(
    snapshot.entities.map(({ code, name }) => [code, name]),
  );

  const organizations: Row[] = snapshot.entities.map((entity) => ({
    organizationCode: entity.code,
    name: entity.name,
    shortName: plainName(entity),
    category: categoryLabel(entity.category),
    website: entity.website,
    strategicPlan: entity.strategicPlan,
    resultsFramework: entity.resultsFramework,
    annualReport: entity.annualReport?.title ?? null,
    annualReportLink: entity.annualReport?.url ?? null,
    linkSources: linkSources(entity),
    results: results.filter(({ code }) => code === entity.code).length,
    // Open UN has a page only for organizations with their own CEB row.
    openUn:
      entity.ceb === "own"
        ? openOrganizationUrl(entity.code, snapshot.year)
        : null,
  }));

  const resultRows: Row[] = results.map((result) => {
    if (!codes.has(result.code))
      throw new Error(
        `System result ${result.id}: no organization ${result.code}`,
      );
    const citation = resultCitation(result);
    const source = sourceByCode.get(result.code);
    if (!source)
      throw new Error(`System result ${result.id}: no source report`);
    return {
      resultId: result.id,
      organizationCode: result.code,
      organization: names.get(result.code)!,
      rank: result.rank,
      statement: result.statement,
      quote: result.quote,
      level: label(levelLabels, result.level, "level"),
      period: result.periodLabel,
      goals: result.sdgs.map(String),
      partners: result.partners ?? [],
      attribution: label(attributionLabels, result.attribution, "attribution"),
      confidence: result.confidence,
      flags: result.flags.map((flag) => label(flagLabels, flag, "flag")),
      reportTitle: source.report.title,
      reportLink: result.reportUrl,
      page: result.page ?? null,
      quoteLink: citation.href,
      verifiedOn: source.extraction.verifiedOn,
    };
  });

  const figures: Row[] = results.flatMap((result) =>
    (result.metrics as Metric[]).map((metric) => ({
      resultId: result.id,
      value: fullValue(metric.value, metric.valueText),
      valueAsPrinted: metric.valueText,
      unit: metric.unit,
      type: label(valueTypes, metric.valueType, "figure type"),
      period: metric.period,
      cumulative: metric.cumulative ? "Yes" : "No",
      qualifier: metric.qualifier,
    })),
  );

  const verifiedOn = [
    ...new Set(sources.map(({ extraction }) => extraction.verifiedOn)),
  ].sort();
  if (!codes.has("UN Secretariat"))
    throw new Error("system-entities.json: no UN Secretariat row");
  if (snapshot.mergedInto["Peacekeeping Operations"] !== "UN Secretariat")
    throw new Error(
      "system-entities.json: Peacekeeping Operations is not part of the UN Secretariat",
    );

  return {
    main: "results",
    about: {
      title: `UN System organizations – ${snapshot.year}`,
      summary: `${organizations.length} UN System organizations with their annual reports, and ${resultRows.length} results from the ${snapshot.year} annual reports of ${new Set(results.map(({ code }) => code)).size} organizations, with their figures. Filters on the website do not change this file.`,
      source: `${organizationsSource} Results: the ${snapshot.year} annual report of each organization (title and link in each row).`,
      licence:
        "Licence: see the source (Mandate Registry, UN System Chart and each organization's annual report).",
      dataVersion: `${organizationsVersion} · results checked ${verifiedOn.join(", ")}`,
      generated: verifiedOn.at(-1)!,
      notes: [
        secretariatNote,
        `Results: ${aiExtractionNote} Each result has the verbatim quote and the page (or web page) of the report. The statement is a short summary of this website; the quote is the report's text.`,
        "Rank 1 is the result that this website shows first for the organization (an editorial choice).",
        "Flags are notes of the AI extraction on how to read a result. Goals are Sustainable Development Goal numbers.",
        "The file has no computed achievement status and no comparison with targets.",
      ],
    },
    tables: [
      {
        key: "organizations",
        sheet: "Organizations",
        description:
          "One row per UN System organization of the Mandate Registry.",
        columns: [
          column(
            "organizationCode",
            "Organization code",
            "id",
            "Key of the organization (its code on the Mandate Registry); the ?org= value on this website.",
          ),
          column("name", "Name", "text", "Official name."),
          column(
            "shortName",
            "Short name",
            "text",
            "Plain name that this website shows.",
          ),
          column(
            "category",
            "Category",
            "text",
            "Type of organization in the UN System (the UN System Chart groups, as Open UN lists them).",
          ),
          column("website", "Website", "url", "The organization's website."),
          column(
            "strategicPlan",
            "Strategic plan",
            "url",
            "Link to the organization's strategic plan.",
          ),
          column(
            "resultsFramework",
            "Results framework",
            "url",
            "Link to the organization's results framework.",
          ),
          column(
            "annualReport",
            "Annual report",
            "text",
            "Title of the organization's latest annual report (most cover 2025).",
          ),
          column(
            "annualReportLink",
            "Annual report link",
            "url",
            "Link to the report. Empty: no link is known.",
          ),
          column(
            "linkSources",
            "Link sources",
            "text",
            "Where each link comes from: the Mandate Registry, or this website (links it had before, links and annual reports checked by hand). The rule: docs/organization-scope.md in the website's repository.",
          ),
          column(
            "results",
            "Results",
            "number",
            "Number of results of the organization in the sheet “Results”.",
          ),
          column(
            "openUn",
            "Open UN link",
            "url",
            "The organization on Open UN. Empty: Open UN has no page for it.",
          ),
        ],
        rows: organizations,
      },
      {
        key: "results",
        sheet: "Results",
        description:
          "One row per result from an organization's 2025 annual report.",
        columns: [
          column(
            "resultId",
            "Result ID",
            "id",
            "Key of the result, e.g. “CTBTO-2025-01”.",
          ),
          column(
            "organizationCode",
            "Organization code",
            "id",
            "Key of the organization (sheet “Organizations”).",
          ),
          column(
            "organization",
            "Organization",
            "text",
            "Official name of the organization.",
          ),
          column(
            "rank",
            "Rank",
            "number",
            "Order on this website (1 is shown first).",
          ),
          column(
            "statement",
            "Statement",
            "longtext",
            "Short plain statement of the result (this website's summary).",
          ),
          column(
            "quote",
            "Quote from the report",
            "longtext",
            "The report's text, verbatim.",
          ),
          column(
            "level",
            "Level",
            "text",
            "Activity, output, outcome or impact.",
          ),
          column(
            "period",
            "Period",
            "text",
            "Period of the figure when it is not 2025.",
          ),
          column(
            "goals",
            "Goals",
            "list",
            "Sustainable Development Goal numbers.",
          ),
          column(
            "partners",
            "Partners",
            "list",
            "Partners that the report names for the result.",
          ),
          column(
            "attribution",
            "Attribution",
            "text",
            "Direct, supported, joint or collective.",
          ),
          column(
            "confidence",
            "Confidence",
            "text",
            "Confidence of the AI extraction: high, medium or low.",
          ),
          column("flags", "Flags", "list", "Notes on how to read the result."),
          column(
            "reportTitle",
            "Report",
            "text",
            "Title of the annual report.",
          ),
          column(
            "reportLink",
            "Report link",
            "url",
            "The report (PDF or web page).",
          ),
          column(
            "page",
            "Page",
            "number",
            "PDF page of the quote. Empty: a web report.",
          ),
          column(
            "quoteLink",
            "Link to the quote",
            "url",
            "The report at the page of the quote, or the web page at the quote. Empty: the report cannot open at a page.",
          ),
          column(
            "verifiedOn",
            "Checked on",
            "text",
            "Date of the second AI pass (not a check by a person).",
          ),
        ],
        rows: resultRows,
      },
      {
        key: "resultFigures",
        sheet: "Result figures",
        description: "One row per figure (number) of a result.",
        columns: [
          column(
            "resultId",
            "Result ID",
            "id",
            "Key of the result (sheet “Results”).",
          ),
          column(
            "value",
            "Value",
            "number",
            "The full number: a scale word in the printed text is applied (“26.6 million” gives 26600000). Empty: the report gives no exact number.",
          ),
          column(
            "valueAsPrinted",
            "Value as printed",
            "text",
            "The figure as the report words it, with its scale word (text).",
          ),
          column("unit", "Unit", "text", "What the figure counts."),
          column("type", "Type", "text", "Actual or baseline."),
          column("period", "Period", "text", "Period of the figure."),
          column(
            "cumulative",
            "Cumulative",
            "text",
            "Yes: the figure adds up more than one year.",
          ),
          column(
            "qualifier",
            "Qualifier",
            "text",
            "exact, about, over or under: how the report words the number.",
          ),
        ],
        rows: figures,
      },
    ],
  };
}

/** The organizations with their reports and plans, without results: the
 * "Organizations" table of the results set without its "Results" count. */
export function systemOrganizationsSet(): DownloadSet {
  const full = systemOrganizationResultsSet();
  const table = full.tables.find(({ key }) => key === "organizations");
  if (!table) throw new Error("system-organization-results: no organizations");
  const columns = table.columns.filter(({ key }) => key !== "results");
  if (columns.length !== table.columns.length - 1)
    throw new Error("system-organization-results: no results column");
  const rows = table.rows.map((row) => {
    const { results: _count, ...rest } = row;
    void _count;
    return rest;
  });
  return {
    main: "organizations",
    about: {
      title: full.about.title,
      summary: `${rows.length} UN System organizations with their annual reports, strategic plans and results frameworks. Filters on the website do not change this file.`,
      source: organizationsSource,
      licence: full.about.licence,
      dataVersion: organizationsVersion,
      generated: full.about.generated,
      notes: [full.about.notes[0]],
    },
    tables: [{ ...table, columns, rows }],
  };
}
