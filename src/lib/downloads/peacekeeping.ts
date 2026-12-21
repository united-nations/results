/* The peacekeeping download set: the results-based budgeting frameworks
 * of the 2026/27 budget reports of the peacekeeping missions, support offices,
 * offices (data/peacekeeping-2026-27.json, python/15-…). Preview profiles
 * only: scripts/prune-site-variant.mjs removes the files elsewhere. */
import { missions } from "@/lib/peacekeeping-data";
import raw from "../../../data/peacekeeping-2026-27.json";
import type { Column, DownloadSet, Row } from "./types";

const column = (
  key: string,
  header: string,
  type: Column["type"],
  description: string,
): Column => ({ key, header, type, description });

const pdf = (url: string, page?: number) =>
  page ? `${url}#page=${page}` : url;

export function peacekeepingSet(): DownloadSet {
  const missionRows: Row[] = [];
  const indicatorRows: Row[] = [];
  const valueRows: Row[] = [];
  const seen = new Set<string>();
  for (const m of missions) {
    let count = 0;
    for (const c of m.components)
      for (const a of c.accomplishments)
        for (const i of a.indicators) {
          count++;
          // One report prints a number twice (RSCE 11.1.2): the second
          // gets "(2)" in the key, the number stays as printed.
          let key = `${m.acronym} ${i.id}`;
          for (let n = 2; seen.has(key); n++)
            key = `${m.acronym} ${i.id} (${n})`;
          seen.add(key);
          indicatorRows.push({
            indicator: key,
            mission: m.acronym,
            number: i.id,
            component: c.name,
            componentKind: c.kind,
            expectedAccomplishment: a.text,
            text: i.text,
            report: m.symbol,
            page: i.page ?? null,
            link: pdf(m.url, i.page),
            priorPlan202425: i.priorPlan?.raw ?? null,
            priorPlanReport: i.priorPlan?.symbol ?? null,
            sameAsPriorPlan: i.priorPlan ? i.priorPlan.same : null,
            sourceFlag: i.flag?.note ?? null,
          });
          for (const e of i.series)
            valueRows.push({
              indicator: key,
              mission: m.acronym,
              number: i.id,
              text: i.text,
              period: e.period,
              kind: e.kind,
              printed: e.raw,
              value: e.value ?? null,
              unit: e.unit ?? null,
              comparator: e.comparator ?? null,
              state: e.state ?? null,
              page: i.page ?? null,
              link: pdf(m.url, i.page),
            });
        }
    missionRows.push({
      mission: m.acronym,
      name: m.name,
      place: m.place,
      kind: m.kind,
      report: m.symbol,
      link: m.url,
      indicators: count,
    });
  }
  return {
    about: {
      title:
        "UN peacekeeping missions: indicators of the 2026/27 budget reports",
      summary:
        "The indicators of the results-based budgeting frameworks of the peacekeeping missions, support offices and service centres, with the figures for 2022/23 to 2024/25 and the planning figures for 2025/26 and 2026/27, as printed in each budget report.",
      source:
        "Reports of the Secretary-General on the budget of each peacekeeping operation for 1 July 2026 to 30 June 2027 (A/80/567–634), section I.G; the planning figures for 2024/25 from the reports for 2025/26 (A/79/7xx).",
      licence: "UN documents; the data may be reused with attribution.",
      dataVersion: `peacekeeping ${raw.meta.cycle}`,
      generated: "2026-12-20",
      notes: [
        "The missions report these figures themselves; they are not audited.",
        "Kind: actual for 2022/23 to 2024/25, planned for 2025/26 and 2026/27, unclear where a past year prints ≥ or ≤ or a calendar year falls in two cycles.",
        "Printed is the text of the report; value is filled only where the printed text is one number.",
        "Prior plan: the planning figure for 2024/25 in last year's report, for indicators with the same words. Where the 2024/25 figure is the same, it may be a plan, not a measured result.",
        "Figures of different missions measure different things; do not add them.",
      ],
    },
    main: "values",
    tables: [
      {
        key: "values",
        sheet: "Values",
        description: "One indicator in one year, as printed.",
        columns: [
          column(
            "indicator",
            "Indicator",
            "id",
            "Mission acronym and indicator number; (2) where the report prints a number twice",
          ),
          column("mission", "Mission", "text", "Acronym"),
          column("number", "Number", "text", "Indicator number in the report"),
          column("text", "Indicator text", "longtext", "As printed"),
          column(
            "period",
            "Period",
            "text",
            "Fiscal year (1 July–30 June) or calendar year as printed",
          ),
          column("kind", "Kind", "text", "actual, planned or unclear"),
          column("printed", "Printed", "text", "The figure as printed"),
          column(
            "value",
            "Value",
            "number",
            "The number, where the printed text is one number",
          ),
          column("unit", "Unit", "text", "count, percent, hours or days"),
          column(
            "comparator",
            "Comparator",
            "text",
            "≥, ≤, < or > where printed",
          ),
          column(
            "state",
            "State",
            "text",
            "not-applicable, not-available, yes or no",
          ),
          column("page", "Page", "number", "Page of the PDF"),
          column("link", "Link", "url", "The page in the report"),
        ],
        rows: valueRows,
      },
      {
        key: "indicators",
        sheet: "Indicators",
        description: "One indicator of a mission's framework.",
        columns: [
          column(
            "indicator",
            "Indicator",
            "id",
            "Mission acronym and indicator number; (2) where the report prints a number twice",
          ),
          column("mission", "Mission", "text", "Acronym"),
          column("number", "Number", "text", "Indicator number in the report"),
          column(
            "component",
            "Component",
            "text",
            "Component of the framework",
          ),
          column(
            "componentKind",
            "Component kind",
            "text",
            "substantive or support",
          ),
          column(
            "expectedAccomplishment",
            "Expected accomplishment",
            "longtext",
            "As printed",
          ),
          column("text", "Indicator text", "longtext", "As printed"),
          column("report", "Report", "text", "Document symbol"),
          column("page", "Page", "number", "Page of the PDF"),
          column("link", "Link", "url", "The page in the report"),
          column(
            "priorPlan202425",
            "Planning figure 2024/25 in last year's report",
            "text",
            "Same indicator words only",
          ),
          column(
            "priorPlanReport",
            "Last year's report",
            "text",
            "Document symbol",
          ),
          column(
            "sameAsPriorPlan",
            "2024/25 same as last year's plan",
            "text",
            "Yes where the printed 2024/25 figure equals last year's planning figure",
          ),
          column(
            "sourceFlag",
            "Note on the source",
            "longtext",
            "A printed value that may be wrong; the value is not changed",
          ),
        ],
        rows: indicatorRows,
      },
      {
        key: "missions",
        sheet: "Missions",
        description: "One mission, support office or service centre.",
        columns: [
          column("mission", "Mission", "id", "Acronym"),
          column("name", "Name", "text", "Full name"),
          column("place", "Place", "text", "Country or area"),
          column(
            "kind",
            "Kind",
            "text",
            "mission, support-office or service-centre (as Open UN groups them)",
          ),
          column(
            "report",
            "Report",
            "text",
            "Document symbol of the budget report",
          ),
          column("link", "Link", "url", "The report"),
          column("indicators", "Indicators", "number", "Number of indicators"),
        ],
        rows: missionRows,
      },
    ],
  };
}
