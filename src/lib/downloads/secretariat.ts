/* The two Secretariat download sets: results (A/81/6 results with their
 * measures and figure data) and deliverables. Both share the Offices and
 * Subprogrammes sheets (same keys as the site: office id, subprogramme
 * id) with the 2025 expenditure of the programme budget. */
import { indexedBudgetResults } from "@/lib/budget-result-index";
import { formatBudgetHeading } from "@/lib/budget-text";
import {
  budgetEdition,
  budgetEntities,
  budgetSections,
  type BudgetEntity,
} from "@/lib/programme-budget";
import { displayLocationCodes } from "@/lib/result-location-coverage";
import { taggedEntities } from "@/lib/tagged-budget-results";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import snapshot from "../../../data/ppb-2027.json";
import expenditureFile from "../../../data/secretariat-expenditure-2025.json";
import locationNames from "../../../data/result-locations.json";
import deliverablesFile from "../../../public/data/secretariat-deliverables-2027.json";
import deliverableSources from "../../../data/secretariat-deliverables-sources.json";
import type { Column, DownloadSet, Row, Table } from "./types";

const expenditure = expenditureFile as SecretariatBudget;
const names = locationNames as Record<string, { name: string }>;

const commit = snapshot.extraction.producerGitHead;
if (deliverableSources.sourceRevision !== commit)
  throw new Error(
    `Downloads: the results (${commit}) and the deliverables (${deliverableSources.sourceRevision}) come from different Programme Budget Data commits`,
  );
/** The day the Programme Budget Data export of this commit was read. */
const dataDate = deliverablesFile.retrievedAt.slice(0, 10);
const shortCommit = commit.slice(0, 7);
const repository = "https://github.com/united-nations/programme-budget-data";

const licence = `The extracted data is offered by Programme Budget Data under the MIT licence (${repository}). It is an unofficial automatic extraction, not an official United Nations figure; the budget documents are the authority. Expenditure: from the same Programme Budget Data release (licence: see the release).`;

/** Exact US dollars for the About notes (no rounding to "$12.2B"). */
const usd = (amount: number) =>
  `${amount.toLocaleString("en-US", { maximumFractionDigits: 0 })} USD`;

const column = (
  key: string,
  header: string,
  type: Column["type"],
  description: string,
): Column => ({ key, header, type, description });

/* ---------- Offices and Subprogrammes (both sets) ---------- */

/* Every office of the budget, and the two Section 23 budget units (their
 * results stand under the implementing offices; their deliverables stay
 * under the unit, as printed). */
const offices = budgetEntities;
const officeIds = new Set(offices.map(({ id }) => id));
const subprogrammeIds = new Set(
  offices.flatMap(({ subprogrammes }) => subprogrammes.map(({ id }) => id)),
);

const contents = (entity: BudgetEntity) => [
  ...entity.overview,
  ...entity.subprogrammes.flatMap(({ sections }) => sections),
];

type Money = { amount: number; values: Record<string, number | undefined> };
const sum = (entries: Money[]) =>
  entries.length
    ? {
        amount: entries.reduce((total, { amount }) => total + amount, 0),
        regular: entries.reduce(
          (t, { values }) => t + (values.regular_budget ?? 0),
          0,
        ),
        assessed: entries.reduce(
          (t, { values }) => t + (values.other_assessed ?? 0),
          0,
        ),
        extra: entries.reduce(
          (t, { values }) => t + (values.extrabudgetary ?? 0),
          0,
        ),
      }
    : null;

const officeMoney = (id: string) =>
  sum(
    Object.entries(expenditure.entities)
      .filter(([key]) => key.split("|")[0] === id)
      .map(([, value]) => value),
  );

const moneyColumns = (what: string): Column[] => [
  column(
    "expenditure2025",
    "Expenditure 2025 (USD)",
    "usd",
    `Reported 2025 expenditure of the ${what}, all funding sources, as the proposed programme budget for 2027 prints it. Empty: the budget gives no amount for the ${what}.`,
  ),
  column(
    "regularBudget2025",
    "Regular budget 2025 (USD)",
    "usd",
    "Part of the 2025 expenditure from the regular budget.",
  ),
  column(
    "otherAssessed2025",
    "Other assessed 2025 (USD)",
    "usd",
    "Part of the 2025 expenditure from other assessed contributions.",
  ),
  column(
    "extrabudgetary2025",
    "Extrabudgetary 2025 (USD)",
    "usd",
    "Part of the 2025 expenditure from extrabudgetary (voluntary) contributions.",
  ),
];

const moneyCells = (money: ReturnType<typeof sum>) => ({
  expenditure2025: money?.amount ?? null,
  regularBudget2025: money ? money.regular : null,
  otherAssessed2025: money ? money.assessed : null,
  extrabudgetary2025: money ? money.extra : null,
});

function officesTable(count: {
  header: string;
  description: string;
  of: (id: string) => number;
}): Table {
  return {
    key: "offices",
    sheet: "Offices",
    description:
      "One row per office (department, office, commission or other entity) of the programme budget.",
    columns: [
      column(
        "officeId",
        "Office ID",
        "id",
        "Key of the office on this website and in the other sheets.",
      ),
      column(
        "officeCode",
        "Office code",
        "text",
        "Acronym of the office, as the budget prints it.",
      ),
      column("office", "Office", "text", "Name of the office."),
      column(
        "kind",
        "Kind",
        "text",
        "“Office”, or “Budget unit” (Section 23 units, whose results stand under the implementing office).",
      ),
      column(
        "priorityArea",
        "Priority area",
        "text",
        "The priority area under which this website shows the office's results.",
      ),
      column(
        "budgetSections",
        "Budget sections",
        "list",
        "Sections of the budget (A/81/6) with programme text of the office.",
      ),
      ...moneyColumns("office"),
      column("count", count.header, "number", count.description),
      column(
        "subprogrammes",
        "Subprogrammes",
        "number",
        "Number of subprogrammes of the office.",
      ),
    ],
    rows: offices.map((entity) => ({
      officeId: entity.id,
      officeCode: entity.code,
      office: entity.name,
      kind: entity.kind === "budget-unit" ? "Budget unit" : "Office",
      priorityArea: entity.mainPriority,
      budgetSections: [
        ...new Set(contents(entity).map(({ section }) => section)),
      ],
      ...moneyCells(officeMoney(entity.id)),
      count: count.of(entity.id),
      subprogrammes: entity.subprogrammes.length,
    })),
  };
}

function subprogrammesTable(count: {
  header: string;
  description: string;
  of: (id: string) => number;
}): Table {
  return {
    key: "subprogrammes",
    sheet: "Subprogrammes",
    description: "One row per subprogramme of an office.",
    columns: [
      column(
        "subprogrammeId",
        "Subprogramme ID",
        "id",
        "Key of the subprogramme on this website and in the other sheets.",
      ),
      column(
        "officeId",
        "Office ID",
        "id",
        "Key of the office (sheet “Offices”).",
      ),
      column("office", "Office", "text", "Name of the office."),
      column(
        "number",
        "Subprogramme number",
        "number",
        "Number of the subprogramme in the budget section.",
      ),
      column(
        "name",
        "Subprogramme",
        "text",
        "Name of the subprogramme, as printed.",
      ),
      column(
        "budgetSections",
        "Budget sections",
        "list",
        "Budget sections that print the subprogramme.",
      ),
      column(
        "documentSymbols",
        "Document symbols",
        "list",
        "Fascicles of A/81/6 that print the subprogramme.",
      ),
      column(
        "objective",
        "Objective",
        "longtext",
        "The objective of the subprogramme, as printed (paragraph number first).",
      ),
      ...moneyColumns("subprogramme"),
      column("count", count.header, "number", count.description),
      column(
        "sourceLink",
        "Source link",
        "url",
        "The budget fascicle (PDF) at the subprogramme's programme text.",
      ),
    ],
    rows: offices.flatMap((entity) =>
      entity.subprogrammes.map((programme) => ({
        subprogrammeId: programme.id,
        officeId: entity.id,
        office: entity.name,
        number: programme.number,
        name: programme.name,
        budgetSections: [
          ...new Set(programme.sections.map(({ section }) => section)),
        ],
        documentSymbols: [
          ...new Set(programme.sections.map(({ symbol }) => symbol)),
        ],
        objective:
          programme.sections
            .flatMap(({ objectives }) => objectives)
            .join("\n") || null,
        ...moneyCells(
          sum(
            [expenditure.subprogrammes[`${entity.id}:${programme.id}`]].filter(
              (entry) => entry !== undefined,
            ),
          ),
        ),
        count: count.of(programme.id),
        sourceLink: programme.sections[0]?.source ?? null,
      })),
    ),
  };
}

/** What the office rows add up to, against the budget total: money that
 * stands only at section level is in no office row. */
function moneyNotes() {
  const officeTotal = offices.reduce(
    (total, { id }) => total + (officeMoney(id)?.amount ?? 0),
    0,
  );
  const officeSections = new Set(
    Object.keys(expenditure.entities).map((key) => key.split("|")[1]),
  );
  const sectionOnly = Object.keys(expenditure.sections)
    .filter((key) => !officeSections.has(key))
    .map((key) => key.replace("section:", ""))
    .sort((a, b) => Number(a) - Number(b));
  const francs = Object.entries(expenditure.entities).flatMap(([key, entry]) =>
    entry.chf
      ? [
          {
            office:
              offices.find(({ id }) => id === key.split("|")[0])?.code ?? key,
            chf: entry.chf,
          },
        ]
      : [],
  );
  return [
    `Expenditure: the reported 2025 expenditure that the proposed programme budget for 2027 prints (“${expenditure.label}”), read by Programme Budget Data (${expenditure.source.release}). The budget total is ${usd(expenditure.total)}. The office rows add up to ${usd(officeTotal)}: the rest stands at budget-section level, not under one office (all of sections ${sectionOnly.join(", ")}, and parts of others). Subprogramme amounts are parts of their office amount: do not add the two sheets together.`,
    ...francs.map(
      ({ office, chf }) =>
        `Swiss francs (${office}): the budget prints CHF ${chf.amount.toLocaleString("en-US")} of extrabudgetary expenditure. The file gives the US dollar equivalent, ${usd(chf.usdEquivalent)}, at the UN budget rate of ${chf.rateYear} (${chf.chfPerUsd} CHF per USD), as the website does.`,
    ),
    "Do not add these amounts to the UN System organizations file: that file uses the CEB financial statistics, another basis.",
  ];
}

/* ---------- Results ---------- */

const resultEntries = [...indexedBudgetResults.values()].flat();
const tags = new Map(
  taggedEntities.flatMap(({ results }) =>
    results.map((result) => [result.id, result] as const),
  ),
);
const sections = new Map(
  budgetSections.map((section) => [section.section, section]),
);

const resultType = (kind: "performance" | "planned", heading?: string) =>
  heading ??
  (kind === "performance" ? "Programme performance" : "Planned result");

export function secretariatResultsSet(): DownloadSet {
  const results: Row[] = resultEntries.map(
    ({ reference, result, location, kind, symbol }) => {
      const tag = tags.get(reference.id);
      const section = sections.get(location.section);
      const codes =
        tag?.locations === "global"
          ? "global"
          : tag
            ? displayLocationCodes(tag.locations)
            : null;
      return {
        resultId: reference.id,
        resultType: resultType(kind, result.part?.heading),
        label: result.label || null,
        title: formatBudgetHeading(reference.title),
        officeId: reference.entity,
        officeCode: reference.context.entity.code,
        office: reference.context.entity.name,
        subprogrammeId: reference.context.subprogramme?.id ?? null,
        subprogrammeNumber: reference.context.subprogramme?.number ?? null,
        subprogramme: reference.context.subprogramme?.name ?? null,
        component: location.component
          ? formatBudgetHeading(location.component)
          : null,
        budgetSection: location.section,
        sectionTitle: section ? formatBudgetHeading(section.title) : null,
        budgetPart: section
          ? `Part ${section.part.number}: ${formatBudgetHeading(section.part.title)}`
          : null,
        implementingOffice: result.implementingEntity?.name ?? null,
        contributesTo:
          result.contributesTo?.map(({ printed }) => printed) ?? [],
        narrative: result.narrative || null,
        performanceYear: result.performanceYear ?? null,
        beneficiaries: tag?.beneficiaries.map(formatBudgetHeading) ?? [],
        locations:
          codes === "global"
            ? ["Global"]
            : (codes ?? []).map((code) => names[code]?.name ?? code),
        locationCodes: codes === "global" || !codes ? [] : codes,
        measures: result.measures.length,
        figures: result.figures.length,
        documentSymbol: symbol,
        page: result.page ?? null,
        sourceLink: reference.source,
      };
    },
  );

  const measures: Row[] = resultEntries.flatMap(({ reference, result }) =>
    result.measures.map((measure) => ({
      resultId: reference.id,
      resultTitle: formatBudgetHeading(reference.title),
      table: measure.table,
      row: measure.row ?? null,
      year: measure.year,
      type:
        measure.type === "actual"
          ? "Actual"
          : measure.type === "planned"
            ? "Planned"
            : measure.type,
      value: measure.value,
    })),
  );

  const figureData: Row[] = resultEntries.flatMap(({ reference, result }) =>
    result.figures.flatMap((figure) =>
      figure.series.flatMap((series) =>
        series.points.map((point) => ({
          resultId: reference.id,
          resultTitle: formatBudgetHeading(reference.title),
          figure: figure.label,
          figureTitle: figure.title,
          subtitle: figure.subtitle || null,
          unit: figure.unit ?? null,
          series: series.name || null,
          axisTitle: series.axisTitle ?? null,
          chartType: series.chartType,
          category: point.category,
          value: point.value,
          valueAsPrinted: point.printed ?? null,
          notes: figure.notes ?? null,
          page: figure.page,
          sourceLink: figure.source ?? reference.source,
        })),
      ),
    ),
  );

  const resultCount = (key: "office" | "subprogramme") => (id: string) =>
    resultEntries.filter(({ reference }) =>
      key === "office"
        ? reference.entity === id
        : reference.context.subprogramme?.id === id,
    ).length;

  return {
    main: "results",
    about: {
      title: `UN Secretariat results – proposed programme budget for ${budgetEdition}`,
      summary: `All ${results.length} results of the proposed programme budget for ${budgetEdition} (A/81/6): programme performance in 2025 and planned results for ${budgetEdition}, with their performance measures, the data of their figures, and the offices and subprogrammes. Filters on the website do not change this file.`,
      source: `United Nations, proposed programme budget for ${budgetEdition} (A/81/6), extracted by Programme Budget Data (${repository}, commit ${commit}).`,
      licence,
      dataVersion: `A/81/6 · Programme Budget Data commit ${shortCommit}`,
      generated: dataDate,
      notes: [
        "Result ID is the ID of the result on this website (the ?result= value of a result link).",
        "Section 23 (regular programme of technical cooperation): its results stand under their implementing office, as on the website. The budget section, symbol and component stay as printed.",
        "Beneficiaries and locations are classifications of this website, not printed in the budget. Empty: the result has no classification.",
        "Measures and figure values are as printed. The file has no computed achievement status and no comparison with targets.",
        ...moneyNotes(),
      ],
    },
    tables: [
      {
        key: "results",
        sheet: "Results",
        description: "One row per result of the budget.",
        columns: [
          column(
            "resultId",
            "Result ID",
            "id",
            "ID of the result on this website.",
          ),
          column(
            "resultType",
            "Result type",
            "text",
            "The part of the budget that prints the result, as printed.",
          ),
          column(
            "label",
            "Label",
            "text",
            "Printed label, e.g. “Result 1”. Empty for programme performance.",
          ),
          column(
            "title",
            "Title",
            "text",
            "Title of the result, as printed (first letter capitalized).",
          ),
          column(
            "officeId",
            "Office ID",
            "id",
            "Key of the office (sheet “Offices”).",
          ),
          column("officeCode", "Office code", "text", "Acronym of the office."),
          column("office", "Office", "text", "Name of the office."),
          column(
            "subprogrammeId",
            "Subprogramme ID",
            "id",
            "Key of the subprogramme (sheet “Subprogrammes”). Empty: office-level result.",
          ),
          column(
            "subprogrammeNumber",
            "Subprogramme number",
            "number",
            "Number of the subprogramme.",
          ),
          column(
            "subprogramme",
            "Subprogramme",
            "text",
            "Name of the subprogramme.",
          ),
          column(
            "component",
            "Component",
            "text",
            "Component of the budget section, when the budget prints one.",
          ),
          column(
            "budgetSection",
            "Budget section",
            "text",
            "Number of the budget section, e.g. “9”.",
          ),
          column(
            "sectionTitle",
            "Section title",
            "text",
            "Title of the budget section.",
          ),
          column(
            "budgetPart",
            "Budget part",
            "text",
            "Part of the budget that holds the section.",
          ),
          column(
            "implementingOffice",
            "Implementing office",
            "text",
            "Section 23 and some annexes: the office that does the work, as printed.",
          ),
          column(
            "contributesTo",
            "Contributes to",
            "list",
            "Section 23: the printed references to the results of the implementing office that this result contributes to.",
          ),
          column(
            "narrative",
            "Narrative",
            "longtext",
            "The text of the result, as printed.",
          ),
          column(
            "performanceYear",
            "Performance year",
            "year",
            "The year of programme performance, when the budget gives one.",
          ),
          column(
            "beneficiaries",
            "Beneficiaries (website classification)",
            "list",
            "For whom: a classification of this website, not printed in the budget.",
          ),
          column(
            "locations",
            "Locations (website classification)",
            "list",
            "Where: “Global” or ISO 3166 short names of the places, as this website shows them; a classification of this website.",
          ),
          column(
            "locationCodes",
            "Location codes",
            "list",
            "ISO 3166 alpha-2 codes of the locations.",
          ),
          column(
            "measures",
            "Measures",
            "number",
            "Number of rows of this result in the sheet “Measures”.",
          ),
          column(
            "figures",
            "Figures",
            "number",
            "Number of printed figures of this result (data in the sheet “Figure data”).",
          ),
          column(
            "documentSymbol",
            "Document symbol",
            "text",
            "The budget fascicle, e.g. “A/81/6 (Sect. 9)”.",
          ),
          column(
            "page",
            "Page",
            "number",
            "PDF page of the fascicle that holds the start of the result.",
          ),
          column(
            "sourceLink",
            "Source link",
            "url",
            "The fascicle (PDF) at that page.",
          ),
        ],
        rows: results,
      },
      {
        key: "measures",
        sheet: "Measures",
        description:
          "One row per value of a performance measure table, as printed.",
        columns: [
          column(
            "resultId",
            "Result ID",
            "id",
            "Key of the result (sheet “Results”).",
          ),
          column("resultTitle", "Result title", "text", "Title of the result."),
          column(
            "table",
            "Table",
            "text",
            "The printed table, e.g. “Table 17.4”.",
          ),
          column(
            "row",
            "Row",
            "number",
            "Data row of a table with more than one row (from 1).",
          ),
          column("year", "Year", "year", "Year of the value."),
          column("type", "Type", "text", "“Actual” or “Planned”."),
          column(
            "value",
            "Value as printed",
            "text",
            "The value as the table prints it (text, not a number).",
          ),
        ],
        rows: measures,
      },
      {
        key: "figureData",
        sheet: "Figure data",
        description: "One row per data point of a printed figure (chart).",
        columns: [
          column(
            "resultId",
            "Result ID",
            "id",
            "Key of the result (sheet “Results”).",
          ),
          column("resultTitle", "Result title", "text", "Title of the result."),
          column(
            "figure",
            "Figure",
            "text",
            "The printed figure, e.g. “Figure 9.I”.",
          ),
          column("figureTitle", "Figure title", "text", "Title of the figure."),
          column("subtitle", "Subtitle", "text", "Subtitle of the figure."),
          column(
            "unit",
            "Unit",
            "text",
            "The printed unit line, e.g. “(Millions)”.",
          ),
          column(
            "series",
            "Series",
            "text",
            "Name of the series (legend entry or axis title).",
          ),
          column(
            "axisTitle",
            "Axis title",
            "text",
            "Printed title of the value axis of the series.",
          ),
          column(
            "chartType",
            "Chart type",
            "text",
            "bar, line, area or scatter.",
          ),
          column(
            "category",
            "Category",
            "text",
            "The category of the point (often a year).",
          ),
          column(
            "value",
            "Value",
            "number",
            "The value. Empty: the figure prints no value.",
          ),
          column(
            "valueAsPrinted",
            "Value as printed",
            "text",
            "The value as the figure prints it, when it prints a label.",
          ),
          column("notes", "Notes", "text", "Notes printed under the figure."),
          column("page", "Page", "number", "PDF page of the figure."),
          column(
            "sourceLink",
            "Source link",
            "url",
            "The fascicle (PDF) at the figure.",
          ),
        ],
        rows: figureData,
      },
      officesTable({
        header: "Results",
        description: "Number of results of the office (sheet “Results”).",
        of: resultCount("office"),
      }),
      subprogrammesTable({
        header: "Results",
        description: "Number of results of the subprogramme (sheet “Results”).",
        of: resultCount("subprogramme"),
      }),
    ],
  };
}

/* ---------- Deliverables ---------- */

type Observation = {
  year: number;
  measure: string;
  value: number | null;
  raw: string;
  note: string;
};

const attributionText: Record<string, string> = {
  "matched-entity": "Office",
  "source-unit": "Budget unit (no single office)",
};

const wideColumns = new Set([
  "2025 planned",
  "2025 actual",
  "2026 planned",
  "2027 planned",
]);

export function secretariatDeliverablesSet(): DownloadSet {
  const records = deliverablesFile.records;
  const value = (
    observations: Observation[],
    year: number,
    measure: string,
  ) => {
    const found = observations.filter(
      (o) => o.year === year && o.measure === measure,
    );
    if (found.length > 1)
      throw new Error(`Deliverables: two ${measure} values for ${year}`);
    return found[0]?.value ?? null;
  };
  let unknownSubprogrammes = 0;
  const deliverables: Row[] = records.map((record) => {
    const observations = record.observations as Observation[];
    for (const { year, measure } of observations)
      if (!wideColumns.has(`${year} ${measure}`))
        throw new Error(
          `Deliverable ${record.id}: no column for ${year} ${measure}`,
        );
    const attribution = attributionText[record.attribution];
    if (!attribution)
      throw new Error(
        `Deliverable ${record.id}: attribution "${record.attribution}"`,
      );
    const isOffice = record.attribution === "matched-entity";
    if (isOffice && !officeIds.has(record.entity.id))
      throw new Error(
        `Deliverable ${record.id}: no office "${record.entity.id}"`,
      );
    const subprogrammeKnown = record.subprogramme
      ? subprogrammeIds.has(record.subprogramme.id)
      : false;
    if (record.subprogramme && !subprogrammeKnown) unknownSubprogrammes++;
    const printed = observations
      .filter(
        ({ raw, value, note }) =>
          note ||
          (raw !== "" && raw !== String(value) && Number(raw) !== value),
      )
      .map(({ year, measure, raw }) => `${year} ${measure}: ${raw}`);
    return {
      deliverableId: record.id,
      kind: record.kind === "numeric" ? "Quantified" : "Narrative",
      title: record.title,
      description:
        record.description && record.description !== record.title
          ? record.description
          : null,
      unit: record.unit || null,
      categoryCode: record.categoryCode,
      category: record.category,
      subcategory: record.standardizedSubcategory || null,
      officeId: isOffice ? record.entity.id : null,
      office: record.entity.name,
      attribution,
      subprogrammeId: subprogrammeKnown ? record.subprogramme!.id : null,
      subprogramme: record.subprogramme?.name ?? null,
      component: record.component ?? null,
      budgetSection: record.budgetSection.number,
      programme: record.programme || null,
      levelInBudget: record.sourceLevel,
      planned2025: value(observations, 2025, "planned"),
      actual2025: value(observations, 2025, "actual"),
      planned2026: value(observations, 2026, "planned"),
      planned2027: value(observations, 2027, "planned"),
      printedValues: printed,
      table: record.table || null,
      documentSymbol: record.symbol,
      sourceLink: record.source,
    };
  });

  const deliverableCount = (key: "office" | "subprogramme") => (id: string) =>
    records.filter((record) =>
      key === "office"
        ? record.attribution === "matched-entity" && record.entity.id === id
        : record.subprogramme?.id === id,
    ).length;

  return {
    main: "deliverables",
    about: {
      title: `UN Secretariat deliverables – proposed programme budget for ${budgetEdition}`,
      summary: `All ${deliverables.length} deliverables of the proposed programme budget for ${budgetEdition} (A/81/6): planned and actual 2025, planned 2026 and planned ${budgetEdition}, as the deliverables tables print them, with the offices and subprogrammes. Filters on the website do not change this file.`,
      source: `United Nations, proposed programme budget for ${budgetEdition} (A/81/6), deliverables tables, extracted by Programme Budget Data (${repository}, commit ${commit}).`,
      licence,
      dataVersion: `A/81/6 · Programme Budget Data commit ${shortCommit}`,
      generated: dataDate,
      notes: [
        "Values are as printed. The file has no computed achievement status and no comparison of actual with planned values.",
        "Narrative deliverables have no values.",
        "The JSON file also holds each printed value with its year, measure (planned or actual), printed text and note (table “observations”).",
        `Attribution “Budget unit (no single office)”: the budget prints these deliverables under a unit that is not one office (for example special political missions). Their Office ID is empty; “Office” gives the unit as printed.`,
        ...(unknownSubprogrammes
          ? [
              `${unknownSubprogrammes} deliverables name a subprogramme that the results export does not have under that ID. Their Subprogramme ID is empty; “Subprogramme” gives the name as printed.`,
            ]
          : []),
        ...moneyNotes(),
      ],
    },
    tables: [
      {
        key: "deliverables",
        sheet: "Deliverables",
        description: "One row per deliverable of the budget.",
        columns: [
          column(
            "deliverableId",
            "Deliverable ID",
            "id",
            "Key of the deliverable (Programme Budget Data record id).",
          ),
          column(
            "kind",
            "Kind",
            "text",
            "“Quantified” (with values) or “Narrative”.",
          ),
          column("title", "Title", "longtext", "The deliverable, as printed."),
          column(
            "description",
            "Description",
            "longtext",
            "Longer printed text, only when it differs from the title.",
          ),
          column(
            "unit",
            "Unit",
            "text",
            "Unit of the values, e.g. “number of documents”.",
          ),
          column(
            "categoryCode",
            "Category code",
            "text",
            "Letter of the deliverable category.",
          ),
          column(
            "category",
            "Category",
            "text",
            "Deliverable category, as printed.",
          ),
          column(
            "subcategory",
            "Subcategory",
            "text",
            "Standard subcategory of the deliverable.",
          ),
          column(
            "officeId",
            "Office ID",
            "id",
            "Key of the office (sheet “Offices”). Empty: a budget unit, not one office.",
          ),
          column(
            "office",
            "Office",
            "text",
            "Name of the office, or the budget unit as printed.",
          ),
          column(
            "attribution",
            "Attribution",
            "text",
            "“Office”, or “Budget unit (no single office)”.",
          ),
          column(
            "subprogrammeId",
            "Subprogramme ID",
            "id",
            "Key of the subprogramme (sheet “Subprogrammes”).",
          ),
          column(
            "subprogramme",
            "Subprogramme",
            "text",
            "Name of the subprogramme.",
          ),
          column(
            "component",
            "Component",
            "text",
            "Component of the budget section.",
          ),
          column(
            "budgetSection",
            "Budget section",
            "text",
            "Number of the budget section.",
          ),
          column(
            "programme",
            "Programme",
            "text",
            "The programme heading of the deliverables table.",
          ),
          column(
            "levelInBudget",
            "Level in budget",
            "text",
            "The level of the budget that prints the table: programme, entity, component or subprogramme.",
          ),
          column(
            "planned2025",
            "Planned 2025",
            "number",
            "Planned value for 2025.",
          ),
          column(
            "actual2025",
            "Actual 2025",
            "number",
            "Actual value for 2025.",
          ),
          column(
            "planned2026",
            "Planned 2026",
            "number",
            "Planned value for 2026.",
          ),
          column(
            "planned2027",
            `Planned ${budgetEdition}`,
            "number",
            `Planned value for ${budgetEdition}.`,
          ),
          column(
            "printedValues",
            "Values as printed",
            "list",
            "Values whose printed text says more than the number (e.g. a note in brackets).",
          ),
          column(
            "table",
            "Table",
            "text",
            "Number of the printed deliverables table.",
          ),
          column(
            "documentSymbol",
            "Document symbol",
            "text",
            "The budget fascicle.",
          ),
          column(
            "sourceLink",
            "Source link",
            "url",
            "The budget fascicle (PDF).",
          ),
        ],
        rows: deliverables,
      },
      officesTable({
        header: "Deliverables",
        description:
          "Number of deliverables of the office (sheet “Deliverables”).",
        of: deliverableCount("office"),
      }),
      subprogrammesTable({
        header: "Deliverables",
        description:
          "Number of deliverables of the subprogramme (sheet “Deliverables”).",
        of: deliverableCount("subprogramme"),
      }),
      {
        key: "observations",
        sheet: "Observations",
        description: "One entry per printed value of a quantified deliverable.",
        jsonOnly: true,
        columns: [
          column(
            "deliverableId",
            "Deliverable ID",
            "id",
            "Key of the deliverable.",
          ),
          column("year", "Year", "year", "Year of the value."),
          column("measure", "Measure", "text", "“planned” or “actual”."),
          column(
            "value",
            "Value",
            "number",
            "The value. Null: the table prints no number.",
          ),
          column(
            "printed",
            "Value as printed",
            "text",
            "The value as the table prints it.",
          ),
          column(
            "note",
            "Note",
            "text",
            "Printed note of the value, e.g. a revised figure in brackets.",
          ),
        ],
        rows: records.flatMap((record) =>
          (record.observations as Observation[]).map((o) => ({
            deliverableId: record.id,
            year: o.year,
            measure: o.measure,
            value: o.value,
            printed: o.raw,
            note: o.note || null,
          })),
        ),
      },
    ],
  };
}
