/* The peacekeeping data, loaded and checked at build time (server only:
 * the JSON is about 0.5 MB). */
import raw from "../../data/peacekeeping-2026-27.json";
import featured from "../../data/peacekeeping-featured-2026-27.json";
import flagFile from "../../data/peacekeeping-source-flags-2026-27.json";
import type {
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
          return flag ? { ...i, flag } : i;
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

