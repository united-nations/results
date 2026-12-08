/* The UN country teams download set (minimal): one row per country with
 * its current framework, the 2025 expenditure of its whole framework
 * (UN INFO) and its reporting links, plus the framework evaluations. */
import { countryRegion, unName } from "@/components/country-teams/data";
import { reportingLinks } from "@/components/country-teams/links";
import type { UninfoManifest } from "@/lib/uninfo";
import manifestFile from "../../../public/data/uninfo/plans/manifest.json";
import annual from "../../../public/data/uninfo/annual-expenditure-2025.json";
import evaluationsFile from "../../../public/data/uninfo/evaluations.json";
import linksFile from "../../components/country-teams/reporting-links.json";
import type { Column, DownloadSet, Row } from "./types";

const column = (
  key: string,
  header: string,
  type: Column["type"],
  description: string,
): Column => ({ key, header, type, description });

type Evaluation = {
  title: string;
  url: string;
  period: string | null;
  publicationDate?: string | null;
  language: string | null;
  reportKind: string;
};

const kinds: Record<string, string> = {
  evaluation: "Evaluation",
  mid_term_evaluation: "Mid-term evaluation",
  review: "Review",
  summary: "Summary",
};

const years = (plan: { start: string | null; end: string | null }) =>
  plan.start && plan.end
    ? `${plan.start.slice(0, 4)}–${plan.end.slice(0, 4)}`
    : null;

/** How many countries the framework covers: from the expenditure file,
 * else from the plan. */
function countriesIn(
  code: string,
  codes: string[] | undefined,
  plan: { workspace_countries?: string[] },
) {
  const count = codes?.length ?? plan.workspace_countries?.length;
  if (!count) throw new Error(`Country teams: ${code}: no framework countries`);
  return count;
}

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** "28 April 2022" → "2022-04-28" (sortable). Other forms stop the build. */
export function isoDate(text: string | null | undefined) {
  if (!text) return null;
  const match = /^(\d{1,2}) ([A-Z][a-z]+) (\d{4})$/.exec(text);
  const month = match ? months.indexOf(match[2]) + 1 : 0;
  if (!match || !month)
    throw new Error(
      `Evaluations: publication date "${text}" is not "D Month YYYY"`,
    );
  return `${match[3]}-${String(month).padStart(2, "0")}-${match[1].padStart(2, "0")}`;
}

export function countryTeamsSet(): DownloadSet {
  const manifest = manifestFile as unknown as UninfoManifest;
  const workspaces = annual.workspaces as Record<
    string,
    {
      id: number;
      expenditure: number | null;
      countries: string[];
      codes: string[];
    }
  >;
  const records = annual.countries as Record<
    string,
    { workspace_id: number; expenditure: number | null }
  >;
  const evaluations = evaluationsFile.countries as Record<
    string,
    { current: Evaluation[]; previous: Evaluation[] }
  >;

  const countries: Row[] = Object.entries(manifest.countries)
    .map(([code, country]) => {
      const plan = manifest.plans[String(country.latest_plan_id)];
      if (!plan)
        throw new Error(
          `Country teams: ${code} has no plan ${country.latest_plan_id}`,
        );
      const record = records[code];
      const workspace = record
        ? workspaces[String(record.workspace_id)]
        : undefined;
      if (record && record.workspace_id !== plan.workspace_id)
        throw new Error(
          `Country teams: ${code} reports under workspace ${record.workspace_id}, its plan under ${plan.workspace_id}`,
        );
      const amount = workspace?.expenditure;
      const evaluation = evaluations[code];
      return {
        countryCode: code,
        country: unName(country.name),
        region: countryRegion(code) ?? null,
        currentFramework: plan.name ?? null,
        frameworkPeriod: years(plan),
        planId: plan.id,
        frameworkId: plan.workspace_id,
        countriesInFramework: countriesIn(code, workspace?.codes, plan),
        // As the website: no amount when the framework reports none (≤ 0).
        frameworkExpenditure2025: amount != null && amount > 0 ? amount : null,
        uninfoLink: reportingLinks(code, plan.workspace_id).uninfo,
        unsdgPage: reportingLinks(code, plan.workspace_id).unsdg,
        website: reportingLinks(code, plan.workspace_id).website,
        evaluations: evaluation
          ? evaluation.current.length + evaluation.previous.length
          : 0,
      };
    })
    .sort((a, b) => String(a.country).localeCompare(String(b.country)));

  const evaluationRows: Row[] = Object.entries(evaluations).flatMap(
    ([code, entry]) => {
      const country = manifest.countries[code];
      if (!country)
        throw new Error(`Evaluations: no country ${code} in the plans`);
      return (["current", "previous"] as const).flatMap((when) =>
        entry[when].map((evaluation) => {
          const kind = kinds[evaluation.reportKind];
          if (!kind)
            throw new Error(
              `Evaluations: unknown kind "${evaluation.reportKind}"`,
            );
          return {
            countryCode: code,
            country: unName(country.name),
            plan: when === "current" ? "Current" : "Earlier",
            title: evaluation.title,
            period: evaluation.period ?? null,
            kind,
            published: isoDate(evaluation.publicationDate),
            language: evaluation.language ?? null,
            link: evaluation.url,
          };
        }),
      );
    },
  );

  const shared = Object.values(workspaces).filter(
    ({ codes }) => codes.length > 1,
  );
  const sharedCountries = shared.reduce(
    (total, { codes }) => total + codes.length,
    0,
  );
  const notInPlans = Object.keys(records)
    .filter((code) => !manifest.countries[code])
    .map((code) => {
      if (records[code].expenditure)
        throw new Error(`Country teams: ${code} has expenditure but no plan`);
      return code;
    });
  const retrieved = annual.retrieved_at.slice(0, 10);
  const dates = [
    retrieved,
    evaluationsFile.retrievedAt.slice(0, 10),
    linksFile.retrievedAt.slice(0, 10),
  ].sort();

  return {
    main: "countryTeams",
    about: {
      title: `UN country teams – ${annual.year}`,
      summary: `${countries.length} countries with a UN country team framework in UN INFO: the current framework, the ${annual.year} expenditure of the whole framework, the reporting links, and ${evaluationRows.length} framework evaluations. Filters on the website do not change this file.`,
      source: `UN INFO (uninfo.org): frameworks and ${annual.year} reported expenditure, retrieved ${retrieved}. Evaluations: UNSDG key documents (unsdg.un.org), retrieved ${evaluationsFile.retrievedAt.slice(0, 10)}. Links checked ${linksFile.retrievedAt.slice(0, 10)}.`,
      licence: "Licence: see the source (UN INFO and UNSDG).",
      dataVersion: `UN INFO ${annual.year}, retrieved ${retrieved}`,
      generated: dates.at(-1)!,
      notes: [
        `Framework expenditure is the ${annual.year} expenditure of the whole framework, not of one country. ${shared.length} frameworks cover more than one country (${shared.map(({ id, codes }) => `Framework ID ${id}: ${codes.length} countries`).join("; ")}); their ${sharedCountries} countries each show the shared total. Do not add the column across countries: add one row per Framework ID.`,
        `Expenditure: the sum of all reported SDG groups of the framework in UN INFO, including unclassified. Empty: the framework reports no ${annual.year} expenditure.`,
        ...(notInPlans.length
          ? [
              `Not in the file: ${notInPlans.map((code) => `${code} (${unName((annual.workspaces as Record<string, { countries: string[]; codes: string[] }>)[String(records[code].workspace_id)]?.countries[0] ?? code)})`).join(", ")}. The UN INFO expenditure file lists them with no amount, and the framework list of UN INFO has no plan for them.`,
            ]
          : []),
        "Current framework: the latest plan of the country in UN INFO. UN INFO link: the framework's results in UN INFO.",
      ],
    },
    tables: [
      {
        key: "countryTeams",
        sheet: "Country teams",
        description: "One row per country.",
        columns: [
          column(
            "countryCode",
            "Country code",
            "id",
            "ISO 3166 alpha-3 code; key of the country.",
          ),
          column("country", "Country", "text", "UN M49 name."),
          column("region", "Region", "text", "UN M49 region."),
          column(
            "currentFramework",
            "Current framework",
            "text",
            "Name of the country's latest plan (Cooperation Framework or other) in UN INFO.",
          ),
          column(
            "frameworkPeriod",
            "Framework period",
            "text",
            "Start and end year of the plan.",
          ),
          column("planId", "Plan ID", "id", "ID of the plan in UN INFO."),
          column(
            "frameworkId",
            "Framework ID",
            "id",
            "UN INFO workspace of the framework. Countries with the same ID share one framework.",
          ),
          column(
            "countriesInFramework",
            "Countries in this framework",
            "number",
            "Number of countries that the framework covers (1: the country only).",
          ),
          column(
            "frameworkExpenditure2025",
            `Framework expenditure ${annual.year} (USD, whole framework)`,
            "usd",
            `Reported ${annual.year} expenditure of the whole framework in UN INFO. A framework of more than one country gives its total on each of its countries: do not add this column across countries.`,
          ),
          column(
            "uninfoLink",
            "UN INFO link",
            "url",
            "The framework's results in UN INFO.",
          ),
          column(
            "unsdgPage",
            "UNSDG page",
            "url",
            "The country team's page on unsdg.un.org (only links that answered when checked).",
          ),
          column(
            "website",
            "UN country team website",
            "url",
            "The country team's website (only links that answered when checked).",
          ),
          column(
            "evaluations",
            "Evaluations",
            "number",
            "Number of evaluations in the sheet “Evaluations”.",
          ),
        ],
        rows: countries,
      },
      {
        key: "evaluations",
        sheet: "Evaluations",
        description: "One row per framework evaluation of a country.",
        columns: [
          column(
            "countryCode",
            "Country code",
            "id",
            "Key of the country (sheet “Country teams”).",
          ),
          column("country", "Country", "text", "UN M49 name."),
          column(
            "plan",
            "Plan",
            "text",
            "“Current”: of the current framework; “Earlier”: of an earlier one.",
          ),
          column("title", "Title", "text", "Title of the evaluation."),
          column(
            "period",
            "Period",
            "text",
            "Period that the evaluated framework covers.",
          ),
          column(
            "kind",
            "Kind",
            "text",
            "Evaluation, mid-term evaluation, review or summary.",
          ),
          column(
            "published",
            "Published",
            "text",
            "Publication date (YYYY-MM-DD), when given.",
          ),
          column(
            "language",
            "Language",
            "text",
            "Language code of the document.",
          ),
          column("link", "Link", "url", "The document."),
        ],
        rows: evaluationRows,
      },
    ],
  };
}
