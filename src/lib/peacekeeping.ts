/* Peacekeeping results (cycle 2026/27): the results-based budgeting
 * frameworks of the mission reports (python/15-extract_peacekeeping_results.py),
 * the curated lead indicators and the source flags. Types and helpers,
 * client safe; the data loads in peacekeeping-data.ts (server only). */

export type PeriodKind = "actual" | "planned" | "unclear";

export type SeriesEntry = {
  period: string;
  kind: PeriodKind;
  /** As printed in the report. */
  raw: string;
  /** Only where the printed text is one number. */
  value?: number;
  unit?: "count" | "percent" | "hours" | "days";
  comparator?: string;
  state?: "not-applicable" | "not-available" | "yes" | "no";
  /** Charts (Brindisi, Entebbe): the planned value of an actual year. */
  planned?: { raw: string; value?: number };
};

export type SourceFlag = { periods: string[]; printed: string; note: string };

/** The planning figure for 2024/25 in last year's report (same wording). */
export type PriorPlan = {
  raw: string;
  symbol: string;
  url: string;
  page?: number;
  /** The 2024/25 "actual" prints exactly this planning figure. */
  same: boolean;
};

export type Indicator = {
  id: string;
  text: string;
  page?: number;
  chart: boolean;
  series: SeriesEntry[];
  flag?: SourceFlag;
  priorPlan?: PriorPlan;
};

export type Accomplishment = {
  id: string;
  text: string;
  indicators: Indicator[];
};

export type Component = {
  number: number | null;
  name: string;
  kind: "substantive" | "support";
  accomplishments: Accomplishment[];
};

export type Lead = {
  indicator: Indicator;
  role: "result" | "context";
  direction?: "up" | "down";
  short: string;
  reason: string;
};

export type Mission = {
  id: string;
  acronym: string;
  name: string;
  place: string;
  kind: MissionKind;
  symbol: string;
  url: string;
  implementation: string[];
  components: Component[];
  leads: Lead[];
};

/** The kinds of Open UN (peacekeepingAccountKind): a peacekeeping
 * mission, a support office (UNSOS, UNSOH: logistics for a force in one
 * country) or a service centre (RSCE, UNGSC: back office for many). */
export type MissionKind = "mission" | "support-office" | "service-centre";

export const missionKinds: {
  kind: MissionKind;
  title: string;
  /** In the map key. */
  single: string;
  lead: string;
}[] = [
  {
    kind: "mission",
    title: "Peacekeeping missions",
    single: "Mission",
    lead: "Troops, police and civilians that the Security Council sends to a country or area, for example to protect civilians and support a peace process.",
  },
  {
    kind: "support-office",
    title: "Support offices",
    single: "Support office",
    lead: "They run no mission of their own. They supply forces that are not UN missions, and the UN offices in the same country: in Somalia, the African Union mission (AUSSOM) and the Somali security forces; in Haiti, the Gang Suppression Force.",
  },
  {
    kind: "service-centre",
    title: "Service centres",
    single: "Service centre",
    lead: "They do no field work. From one place, they serve many missions: recruitment, pay, travel, supplies and IT. Their results show how fast and how well they serve.",
  },
];

/** The aim as the report words it. A lead's curated direction wins;
 * else the indicator's first word ("Increase…", "Decrease…"). No aim
 * where the report does not say: a rise can also mean better monitoring. */
export function aimOf(indicator: Indicator, lead?: Pick<Lead, "direction">) {
  if (lead?.direction) return lead.direction;
  return aimFromWording(indicator.text);
}

export function aimFromWording(text: string): "up" | "down" | undefined {
  if (/^(increase[ds]?|increased)\b/i.test(text)) return "up";
  if (/^(decrease[ds]?|reduction|reduced)\b/i.test(text)) return "down";
  return undefined;
}

export type FeaturedEntry = {
  indicator: string;
  /** The first words of the indicator text (a guard against renumbering). */
  startsWith: string;
  role: "result" | "context";
  direction?: "up" | "down";
  short: string;
  reason: string;
};

export function indicatorCount(mission: Mission, kind?: Component["kind"]) {
  return mission.components
    .filter((c) => !kind || c.kind === kind)
    .reduce(
      (n, c) =>
        n + c.accomplishments.reduce((k, a) => k + a.indicators.length, 0),
      0,
    );
}

/** The value as the site prints it: the report's text with "%" for
 * "per cent". */
export function printed(entry: Pick<SeriesEntry, "raw">) {
  return entry.raw
    .replace(/\s?per ?cent/gi, "%")
    .replace(/\bm2\b/g, "m²")
    .replace(/^not applicable$/i, "N/A")
    .replace(/^n\/a$/i, "N/A")
    .replace(/^(data )?not available$/i, "No data");
}

/** Actual years with a number: what the small charts draw. */
export function actualNumbers(indicator: Indicator) {
  return indicator.series.filter(
    (e) => e.kind === "actual" && typeof e.value === "number",
  ) as (SeriesEntry & { value: number })[];
}

export function latestActual(indicator: Indicator) {
  const actual = indicator.series.filter((e) => e.kind === "actual");
  return actual[actual.length - 1];
}

/** The report link with the indicator's page. */
export function reportHref(mission: Mission, page?: number) {
  return page ? `${mission.url}#page=${page}` : mission.url;
}

/** A peacekeeping result on the Secretariat results page: one expected
 * accomplishment of a mission, with its indicators (the version "With
 * peacekeeping", src/lib/peacekeeping-results.ts). Client safe. */
export type PeacekeepingResultInfo = {
  mission: {
    id: string;
    acronym: string;
    name: string;
    kind: MissionKind;
    place: string;
    symbol: string;
    url: string;
  };
  /** "Component 1: Protection of civilians". */
  component: string;
  accomplishment: { id: string; text: string };
  indicators: Indicator[];
  /** Ids of the indicators that describe the situation, not the mission's
   * work (reviewed, data/peacekeeping-result-tags-2026-27.json). */
  context: string[];
  /** The indicator of the card figure. */
  headline?: string;
  /** Curated aims of lead indicators (id → direction). */
  aims: Record<string, "up" | "down">;
};
