import { missions } from "@/lib/peacekeeping-data";
import { SHOW_PREVIEW } from "@/lib/site-variant";

export const dynamic = "force-static";

const cell = (value: string | number | undefined | null) => {
  const text = value === undefined || value === null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** One row per indicator and period, as printed in the 2026/27 budget
 * reports of the peacekeeping missions (data/peacekeeping-2026-27.json). */
export function GET() {
  if (!SHOW_PREVIEW) return new Response("Not found", { status: 404 });
  const head = [
    "mission",
    "report",
    "page",
    "component",
    "accomplishment",
    "indicator",
    "indicator_text",
    "period",
    "kind",
    "printed",
    "value",
    "unit",
    "comparator",
    "state",
    "prior_plan_2024_25",
    "prior_plan_report",
    "source_flag",
  ];
  const rows = [head.join(",")];
  for (const m of missions) {
    for (const c of m.components) {
      for (const a of c.accomplishments) {
        for (const i of a.indicators) {
          for (const e of i.series) {
            rows.push(
              [
                m.acronym,
                m.symbol,
                i.page,
                c.name,
                a.text,
                i.id,
                i.text,
                e.period,
                e.kind,
                e.raw,
                e.value,
                e.unit,
                e.comparator,
                e.state,
                i.priorPlan?.raw,
                i.priorPlan?.symbol,
                i.flag?.note,
              ]
                .map(cell)
                .join(","),
            );
          }
        }
      }
    }
  }
  return new Response(rows.join("\n") + "\n", {
    headers: { "content-type": "text/csv; charset=utf-8" },
  });
}
