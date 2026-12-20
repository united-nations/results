/* The peacekeeping data, loaded and checked at build time (server only:
 * the JSON is about 0.5 MB). */
import raw from "../../data/peacekeeping-2026-27.json";
import featured from "../../data/peacekeeping-featured-2026-27.json";
import flagFile from "../../data/peacekeeping-source-flags-2026-27.json";
import priorFile from "../../data/peacekeeping-prior-plans-2024-25.json";
import type {
  PriorPlan,
  Component,
  FeaturedEntry,
  Highlight,
  Mission,
} from "./peacekeeping";

const flags = new Map(
  flagFile.flags.map((f) => [
    `${f.mission} ${f.indicator}`,
    { periods: f.periods, printed: f.printed, note: f.note },
  ]),
);

type PriorMission = {
  symbol: string;
  url: string;
  indicators: Record<
    string,
    { priorId: string; page?: number | null; plan: { raw: string } }
  >;
};
const prior = priorFile.missions as unknown as Record<string, PriorMission>;
const clean = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase();

function priorPlanOf(
  mission: string,
  indicator: {
    id: string;
    series: { period: string; raw: string; state?: string }[];
  },
): PriorPlan | undefined {
  const p = prior[mission];
  const match = p?.indicators[indicator.id];
  if (!p || !match) return undefined;
  const actual = indicator.series.find((e) => e.period === "2024/25");
  return {
    raw: match.plan.raw,
    symbol: p.symbol,
    url: p.url,
    ...(match.page ? { page: match.page } : {}),
    same:
      !!actual && !actual.state && clean(actual.raw) === clean(match.plan.raw),
  };
}

function indicatorsOf(mission: { components: Component[] }) {
  return mission.components.flatMap((c) =>
    c.accomplishments.flatMap((a) => a.indicators),
  );
}

export const peacekeepingCycle = raw.meta.cycle;
export const actualPeriods = raw.meta.actualPeriods;

export const missions: Mission[] = (raw.missions as unknown as Mission[]).map(
  (m) => {
    const components = m.components.map((c) => ({
      ...c,
      accomplishments: c.accomplishments.map((a) => ({
        ...a,
        indicators: a.indicators.map((i) => {
          const flag = flags.get(`${m.id} ${i.id}`);
          const priorPlan = priorPlanOf(m.id, i);
          return {
            ...i,
            ...(flag ? { flag } : {}),
            ...(priorPlan ? { priorPlan } : {}),
          };
        }),
      })),
    }));
    const byId = new Map(indicatorsOf({ components }).map((i) => [i.id, i]));
    const entries =
      (featured.missions as Record<string, FeaturedEntry[]>)[m.id] ?? [];
    const leads = entries.map((entry) => {
      const indicator = byId.get(entry.indicator);
      if (!indicator)
        throw new Error(
          `peacekeeping-featured: ${m.id} has no indicator ${entry.indicator}`,
        );
      // A guard against renumbering: the entry names the first words of
      // the indicator it was chosen for.
      if (!indicator.text.startsWith(entry.startsWith))
        throw new Error(
          `peacekeeping-featured: ${m.id} ${entry.indicator} now reads "${indicator.text.slice(0, 60)}", not "${entry.startsWith}…"`,
        );
      return { ...entry, indicator };
    });
    return { ...m, components, leads };
  },
);

for (const key of flags.keys()) {
  const [mission, indicator] = key.split(" ");
  const m = missions.find((x) => x.id === mission);
  if (!m || !indicatorsOf(m).some((i) => i.id === indicator))
    throw new Error(`peacekeeping-source-flags: no indicator ${key}`);
}

export const highlights: Highlight[] = featured.highlights.map((h) => {
  const mission = missions.find((m) => m.id === h.mission);
  const lead = mission?.leads.find((l) => l.indicator.id === h.indicator);
  if (!mission || !lead)
    throw new Error(
      `peacekeeping-featured: highlight ${h.mission} ${h.indicator} is not a lead`,
    );
  return { mission, lead };
});
