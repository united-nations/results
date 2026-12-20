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
  kind: "mission" | "support";
  symbol: string;
  url: string;
  implementation: string[];
  components: Component[];
  leads: Lead[];
};

export type Highlight = { mission: Mission; lead: Lead };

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
    .replace(/^not applicable$/i, "Not applicable")
    .replace(/^n\/a$/i, "Not applicable")
    .replace(/^(data )?not available$/i, "Not available");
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

/** The standard mission support indicators, matched by their printed
 * wording; each mission words them a little differently. */
export const supportMeasures = [
  {
    id: "women",
    label: "Women among international civilian staff",
    unit: "%",
    match: /percentage of (women|female) international civilian staff/i,
  },
  {
    id: "roster",
    label: "Days to select a candidate from a roster",
    unit: "days",
    match: /number of (calendar )?days for roster recruitments?/i,
  },
  {
    id: "post",
    label: "Days to select a candidate for a specific post",
    unit: "days",
    match: /number of (calendar )?days for post-specific recruitments?/i,
  },
  {
    id: "property",
    label: "Property management index (of 2,000)",
    unit: "",
    match: /property management index/i,
  },
  {
    id: "accommodation",
    label: "Contingent personnel in standard accommodation",
    unit: "%",
    match: /contingent personnel in standards?-compliant/i,
  },
  {
    id: "rations",
    label: "Vendors' compliance with rations standards",
    unit: "%",
    match: /rations standards/i,
  },
] as const;

export function supportMatrix(missions: Mission[]) {
  const rows = missions
    .filter((m) => m.components.some((c) => c.kind === "support"))
    .map((m) => {
      const support = m.components
        .filter((c) => c.kind === "support")
        .flatMap((c) => c.accomplishments.flatMap((a) => a.indicators));
      const cells = supportMeasures.map((measure) => {
        const indicator = support.find((i) => measure.match.test(i.text));
        return indicator
          ? { indicator, latest: latestActual(indicator) }
          : null;
      });
      return { mission: m, cells };
    });
  return rows;
}
