"use client";

import { usePublicJson } from "@/hooks/usePublicJson";

export type Observation = {
  year: number;
  measure: "planned" | "actual" | string;
  value: number | null;
  raw: string;
  note: string;
};

export type Deliverable = {
  id: string;
  kind: "numeric" | "narrative";
  title: string;
  description: string;
  unit: string;
  entity: { id: string; name: string; code: string | null };
  priority: string;
  programme: string;
  budgetSection: {
    id: string;
    number: string;
    name: string;
    programme?: { number: number; title: string } | null;
  };
  subprogramme?: { id: string; name: string };
  component?: string | null;
  detailsAvailable?: boolean;
  category: string;
  categoryCode: string;
  standardizedSubcategory: string | null;
  hierarchy: string;
  table: string;
  symbol: string;
  observations: Observation[];
  source: string;
  attribution: string;
};

export type DeliverablesSnapshot = { edition: number; records: Deliverable[] };

/** The 2027 deliverables snapshot, loaded in the browser (about 4 MB). */
export function useDeliverables() {
  return usePublicJson<DeliverablesSnapshot>(
    "/data/secretariat-deliverables-2027.json",
  );
}

export const periods = [
  {
    key: "2025-planned",
    year: 2025,
    measure: "planned",
    label: "2025 planned",
  },
  { key: "2025-actual", year: 2025, measure: "actual", label: "2025 actual" },
  {
    key: "2026-planned",
    year: 2026,
    measure: "planned",
    label: "2026 planned",
  },
  {
    key: "2027-planned",
    year: 2027,
    measure: "planned",
    label: "2027 planned",
  },
] as const;

export function observed(
  item: Deliverable,
  year: number,
  measure: string,
): number | null {
  return (
    item.observations.find(
      (entry) => entry.year === year && entry.measure === measure,
    )?.value ?? null
  );
}

/** Sum of one period over lines that report it; `lines` is the coverage. */
export function sumPeriod(rows: Deliverable[], year: number, measure: string) {
  let total = 0;
  let lines = 0;
  for (const row of rows) {
    const value = observed(row, year, measure);
    if (value !== null) {
      total += value;
      lines++;
    }
  }
  return { total, lines, of: rows.length };
}

/** 2025 delivery: only lines that report BOTH the plan and the actual, so the
 * rate compares like with like. `rate` is null when no line qualifies or the
 * plan sums to zero. */
export function delivery2025(rows: Deliverable[]) {
  let planned = 0;
  let actual = 0;
  let lines = 0;
  for (const row of rows) {
    const plan = observed(row, 2025, "planned");
    const done = observed(row, 2025, "actual");
    if (plan === null || done === null) continue;
    planned += plan;
    actual += done;
    lines++;
  }
  return {
    planned,
    actual,
    lines,
    of: rows.length,
    rate: lines && planned > 0 ? actual / planned : null,
  };
}

/** Group key for adding up: the standardized subcategory AND its unit. Lines
 * without a standardized subcategory or without a unit are never summed. */
export function quantityKey(item: Deliverable) {
  if (item.kind !== "numeric" || !item.standardizedSubcategory || !item.unit)
    return null;
  return `${item.standardizedSubcategory}|${item.unit}`;
}

/** Plain names for the summable output types, for readers who do not know
 * the budget vocabulary. The official subcategory stays available. */
export const plainOutputNames: Record<string, string> = {
  "Substantive services for meetings (number of three-hour meetings)":
    "Meetings with substantive support (three-hour meetings)",
  "Parliamentary documentation (number of documents)":
    "Documents for Member State bodies",
  "Conference and secretariat services for meetings (number of three-hour meetings)":
    "Meetings with conference services (three-hour meetings)",
  "Documentation services for meetings (thousands of words)":
    "Documentation for meetings (thousands of words)",
  "Documentation services for judicial proceedings (thousands of words)":
    "Documentation for court proceedings (thousands of words)",
  "Seminars, workshops and training events (number of days)":
    "Training and workshop days",
  "Technical materials (number of materials)": "Technical materials",
  "Publications (number of publications)": "Publications",
  "Field and technical cooperation projects (number of projects)":
    "Field and technical cooperation projects",
  "Fact-finding, monitoring and investigation missions (number of missions)":
    "Fact-finding, monitoring and investigation missions",
};

/** "Publications (number of publications)" → "Publications". */
export function subcategoryName(value: string | null) {
  if (!value) return "Other";
  return value.replace(/\s*\((?:number of|thousands of)[^)]*\)\s*$/i, "");
}

export function outputName(item: Pick<Deliverable, "standardizedSubcategory">) {
  const value = item.standardizedSubcategory;
  return (value && plainOutputNames[value]) ?? subcategoryName(value);
}

/** "number of three-hour meetings" → "three-hour meetings". */
export function unitLabel(unit: string) {
  return unit.replace(/^number of /i, "");
}

export const formatQuantity = new Intl.NumberFormat("en", {
  maximumFractionDigits: 1,
}).format;

/** Narrative text often starts with the subcategory ("Consultation, advice
 * and advocacy: …"); drop that prefix. */
export function narrativeBody(item: Deliverable) {
  const text = item.title.trim() || item.description.trim();
  const separator = text.indexOf(":");
  return separator > 0 && separator < 90
    ? text.slice(separator + 1).trim()
    : text;
}

/** 2025 volume: the sum over ALL lines that report a 2025 actual. Use this
 * for "how much"; use `delivery2025` only for "share of the plan". */
export function volume2025(rows: Deliverable[]) {
  return sumPeriod(rows, 2025, "actual");
}

/** Budget units in the data that are not offices: the regular programme of
 * technical cooperation (Section 23) and unnamed source units. */
export function isOffice(entity: Deliverable["entity"]) {
  return (
    !entity.id.startsWith("source-") &&
    entity.id !== "sectoral-advisory-services" &&
    entity.id !== "regional-and-subregional-advisory-services"
  );
}

/** Special political missions by budget addendum (the clusters used by this
 * site since 16 Nov), so the three Section 3 source units are distinct. */
const politicalMissionClusters: Record<string, string> = {
  "A/81/6 (Sect. 3)/Add.2": "Envoys, advisers and representatives",
  "A/81/6 (Sect. 3)/Add.3": "Sanctions monitoring and other mechanisms",
  "A/81/6 (Sect. 3)/Add.4": "Regional offices and political missions",
};

/** Display name of a reporting unit: offices by their own name; budget units
 * with their budget section, so they do not read as offices. */
export function reportingUnitName(
  item: Pick<Deliverable, "entity" | "budgetSection"> & { symbol?: string },
) {
  if (isOffice(item.entity)) return item.entity.name;
  const section = `Section ${item.budgetSection.number}`;
  const cluster = item.symbol && politicalMissionClusters[item.symbol];
  if (cluster) return `Special political missions: ${cluster} · ${section}`;
  return item.budgetSection.number === "23"
    ? `Technical cooperation: ${item.entity.name.toLowerCase()} · ${section}`
    : `${item.entity.name} · ${section}`;
}

/** THE 2025 aggregate for every view, so the same total never differs:
 * - `actual`: sum over all lines that report a 2025 actual (`actualLines`);
 * - `rate`, `ratePlanned`, `rateActual`: only over lines that report BOTH a
 *   2025 plan and a 2025 actual (`rateLines`), so the share compares like
 *   with like; `coverage` = rateLines ÷ lines;
 * - `planned2026`, `planned2027`: sums over lines that report them.
 * Only call it with lines of one output type and unit (see quantityKey). */
export function aggregate2025(rows: Deliverable[]) {
  const actual = sumPeriod(rows, 2025, "actual");
  const both = delivery2025(rows);
  const plan2026 = sumPeriod(rows, 2026, "planned");
  const plan2027 = sumPeriod(rows, 2027, "planned");
  return {
    lines: rows.length,
    actual: actual.total,
    actualLines: actual.lines,
    rate: both.rate,
    ratePlanned: both.planned,
    rateActual: both.actual,
    rateLines: both.lines,
    coverage: rows.length ? both.lines / rows.length : 0,
    planned2026: plan2026.total,
    planned2026Lines: plan2026.lines,
    planned2027: plan2027.total,
    planned2027Lines: plan2027.lines,
  };
}
