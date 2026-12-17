/* The UN country teams download set (minimal): one row per country with
 * its latest framework and its reporting links, plus (extended profile
 * only, SHOW_PREVIEW, as on the page) the framework evaluations. No
 * monetary amounts. The plan manifest gives the plans, the countries each
 * plan is for (data/uninfo/plan-scope.json) and the retrieval date; the
 * UN INFO annual file (annual-expenditure-2025.json) gives only the
 * workspaces without a plan and the year. */
import {
  countryRegion,
  planCountries,
  unName,
} from "@/components/country-teams/data";
import { reportingLinks } from "@/components/country-teams/links";
import { SHOW_PREVIEW } from "@/lib/site-variant";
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

/** "Ended 2025" when the plan ended before the date (the UN INFO
 * retrieval), "Starts 2027" when it starts after it, else "Current". */
export function planStatus(
  plan: { start: string | null; end: string | null },
  date: string,
) {
  if (plan.end && plan.end < date) return `Ended ${plan.end.slice(0, 4)}`;
  if (plan.start && plan.start > date)
    return `Starts ${plan.start.slice(0, 4)}`;
  return "Current";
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
  const retrieved = (manifest.retrieved_at ?? annual.retrieved_at).slice(0, 10);
  const workspaces = annual.workspaces as Record<
    string,
    { countries: string[] }
  >;
  const nameOf = (code: string) =>
    unName(manifest.countries[code]?.name ?? code);
  const records = annual.countries as Record<string, { workspace_id: number }>;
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
      if (record && record.workspace_id !== plan.workspace_id)
        throw new Error(
          `Country teams: ${code} reports under workspace ${record.workspace_id}, its plan under ${plan.workspace_id}`,
        );
      const evaluation = evaluations[code];
      return {
        countryCode: code,
        country: unName(country.name),
        region: countryRegion(code) ?? null,
        currentFramework: plan.name ?? null,
        frameworkPeriod: years(plan),
        frameworkStatus: planStatus(plan, retrieved),
        planId: plan.id,
        frameworkId: plan.workspace_id,
        countriesInFramework: planCountries(plan).length,
        uninfoLink: reportingLinks(code, plan.workspace_id).uninfo,
        unsdgPage: reportingLinks(code, plan.workspace_id).unsdg,
        website: reportingLinks(code, plan.workspace_id).website,
        ...(SHOW_PREVIEW && {
          evaluations: evaluation
            ? evaluation.current.length + evaluation.previous.length
            : 0,
        }),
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

  // The latest plans that are for several countries (one row each).
  const shared = [
    ...new Map(
      countries
        .filter((row) => Number(row.countriesInFramework) > 1)
        .map((row) => [row.planId, row]),
    ).values(),
  ];
  const sharedCountries = shared.reduce(
    (total, row) => total + Number(row.countriesInFramework),
    0,
  );
  const ended = countries.filter((row) =>
    String(row.frameworkStatus).startsWith("Ended"),
  );
  const covered = Object.entries(manifest.covered ?? {});
  const notInPlans = Object.keys(records).filter(
    (code) => !manifest.countries[code] && !manifest.covered?.[code],
  );
  const dates = [
    retrieved,
    ...(SHOW_PREVIEW ? [evaluationsFile.retrievedAt.slice(0, 10)] : []),
    linksFile.retrievedAt.slice(0, 10),
  ].sort();

  return {
    main: "countryTeams",
    about: {
      title: `UN country teams – ${annual.year}`,
      summary: `${countries.length} countries with a UN country team framework in UN INFO: the current framework, the reporting links${SHOW_PREVIEW ? `, and ${evaluationRows.length} framework evaluations` : ""}. Filters on the website do not change this file.`,
      source: `UN INFO (uninfo.org): frameworks, retrieved ${retrieved}.${SHOW_PREVIEW ? ` Evaluations: UNSDG key documents (unsdg.un.org), retrieved ${evaluationsFile.retrievedAt.slice(0, 10)}.` : ""} Links checked ${linksFile.retrievedAt.slice(0, 10)}.`,
      licence: "Licence: see the source (UN INFO and UNSDG).",
      dataVersion: `UN INFO ${annual.year}, retrieved ${retrieved}`,
      generated: dates.at(-1)!,
      notes: [
        `${shared.length} frameworks cover more than one country (${shared.map((row) => `Framework ID ${row.frameworkId}: ${row.countriesInFramework} countries`).join("; ")}); their ${sharedCountries} countries share one Framework ID.`,
        ...[
          ...Map.groupBy(covered, ([, place]) =>
            place.covered_by.map(nameOf).join(" and "),
          ),
        ].map(([team, places]) => {
          const one = places.length === 1;
          return `Not in the file: ${places.map(([code, place]) => `${code} (${unName(place.name)})`).join(", ")}. The UN country team in ${team} covers ${one ? "it" : "them"}, but its plan is for ${team} only; ${one ? "it has" : "they have"} no plan of ${one ? "its" : "their"} own on UN INFO.`;
        }),
        ...(notInPlans.length
          ? [
              `Not in the file: ${notInPlans.map((code) => `${code} (${unName(workspaces[String(records[code].workspace_id)]?.countries[0] ?? code)})`).join(", ")}. UN INFO lists them, but the framework list of UN INFO has no plan for them.`,
            ]
          : []),
        `Latest framework: the latest plan of the country in UN INFO. Status: whether it was current on ${retrieved} (retrieval date). ${ended.length} latest plans had ended (${ended.map((row) => `${row.countryCode} ${String(row.frameworkStatus).slice(6)}`).join(", ")}); UN INFO publishes no later plan for them. UN INFO link: the country team's page in UN INFO.`,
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
            "Latest framework",
            "text",
            "Name of the country's latest plan (Cooperation Framework or other) in UN INFO.",
          ),
          column(
            "frameworkPeriod",
            "Framework period",
            "text",
            "Start and end year of the plan.",
          ),
          column(
            "frameworkStatus",
            "Status",
            "text",
            `“Current” on the retrieval date (${retrieved}); “Ended YYYY”: the plan has ended and UN INFO publishes no later plan.`,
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
            "Number of countries and territories that the plan is for (1: the country only). A team can cover more countries than its plan: see the notes.",
          ),
          column(
            "uninfoLink",
            "UN INFO link",
            "url",
            "The country team's page in UN INFO.",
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
          ...(SHOW_PREVIEW
            ? [
                column(
                  "evaluations",
                  "Evaluations",
                  "number",
                  "Number of evaluations in the sheet “Evaluations”.",
                ),
              ]
            : []),
        ],
        rows: countries,
      },
      ...(SHOW_PREVIEW
        ? [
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
          ]
        : []),
    ],
  };
}
