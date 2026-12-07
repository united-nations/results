import type { ExplorerResult } from "@/lib/result-explorer";
import {
  programmeUnitKey,
  type SecretariatContext,
} from "@/lib/secretariat-context";
import { entityLabel, shortEntityName } from "../units";

/** Section 23 (Regular programme of technical cooperation) has no office
 * of its own: its two budget lines report results by component, and each
 * component has the name of the budget section of the office that does the
 * work (A/81/6 (Sect. 23); the component narratives name the same office).
 * Component → entity id. */
const technicalCooperationOffices: Record<string, string> = {
  "Economic and social affairs": "desa",
  "Trade and development": "unctad",
  "Human settlements": "un-habitat",
  "International drug control, crime and terrorism prevention and criminal justice":
    "unodc",
  "Human rights": "ohchr",
  "Humanitarian assistance": "ocha",
  "Economic and social development in Africa": "eca",
  "Economic and social development in Asia and the Pacific": "escap",
  "Economic development in Europe": "ece",
  "Economic and social development in Latin America and the Caribbean": "eclac",
  "Economic and social development in Western Asia": "escwa",
};

/** The office that does the work: the result's entity, or for Section 23
 * the office of its component (throws when a component is unknown, so a
 * new one shows instead of a result without office). */
function resultOffice(
  result: Pick<ExplorerResult, "budgetSection" | "component" | "reference">,
  context: SecretariatContext,
) {
  const entity = result.reference.context.entity;
  if (result.budgetSection?.number !== "23" || !result.component) return entity;
  const id = technicalCooperationOffices[result.component];
  const office = id ? context.entities[id] : undefined;
  if (!office)
    throw new Error(
      `No office for Section 23 component "${result.component}" (result ${result.reference.id})`,
    );
  return office;
}

/** Programme name for readers (subprogramme name, or the short office name
 * of entities without subprogrammes) and the acronym of the office that
 * does the work. */
export function resultProgramme(
  result: ExplorerResult,
  context: SecretariatContext,
) {
  const unit = context.units[programmeUnitKey(result)];
  const entity = result.reference.context.entity;
  const office = resultOffice(result, context);
  const name = unit?.subprogrammeId ? unit.name : shortEntityName(entity.name);
  const acronym = entityLabel(office);
  return {
    name,
    /** Null when the acronym would only repeat the name. */
    acronym: acronym === name || acronym === office.name ? null : acronym,
    entityName: office.name,
    unit,
  };
}

/** The result's title, and the other result titles the budget joins to it
 * with " – " in one record. Only Section 23 does so (five records, one
 * narrative for several results); a card shows one title (S9). */
export function resultTitles(
  result: Pick<ExplorerResult, "title" | "budgetSection">,
) {
  const parts =
    result.budgetSection?.number === "23"
      ? result.title.split(" – ").map((part) => part.trim())
      : [result.title];
  return { title: parts[0], also: parts.slice(1) };
}

type Ranked = Pick<ExplorerResult, "kind" | "achievement">;

/** One model for all results (D3): did the result achieve something in the
 * reported year (2025)? True for the highlighted "programme performance"
 * results and for planned results with a 2025 actual value (figure or
 * measure table) or a narrative that names 2025. */
export function has2025Achievement(result: Ranked) {
  return !!result.achievement || result.kind === "performance";
}

/** 0: highlighted 2025 result (the budget's "programme performance");
 * 1: other result with a 2025 achievement; 2: new for the budget year. */
export type AchievementTier = 0 | 1 | 2;

export function achievementTier(result: Ranked): AchievementTier {
  if (result.kind === "performance") return 0;
  return has2025Achievement(result) ? 1 : 2;
}

/** Highlighted 2025 results first, then other results with a 2025
 * achievement, then the ones new for the budget year; otherwise the order
 * is kept (stable). */
export function achievementOrder<T extends Ranked>(results: readonly T[]): T[] {
  return results
    .map((result, index) => ({ result, index, tier: achievementTier(result) }))
    .sort((a, b) => a.tier - b.tier || a.index - b.index)
    .map(({ result }) => result);
}

/** Number of results with a 2025 achievement. */
export function achievementCount(results: readonly Ranked[]) {
  return results.filter(has2025Achievement).length;
}

/** Status of a result (F2). No pills: the figure or statement line
 * carries the year ("2025: 54 · target 2027: 60"). Only a result with no
 * 2025 value gets a `note`, "New for 2027", shown as quiet small text.
 * `label` is a neutral word for lists ("2025 result" / "New for 2027");
 * `tone` is kept for older callers. */
export function resultStatus(result: Ranked, edition: number) {
  const tier = achievementTier(result);
  const year = result.achievement?.year ?? edition - 2;
  return tier < 2
    ? {
        tier,
        achieved: true,
        tone: tier === 0 ? ("solid" as const) : ("tint" as const),
        label: `${year} result`,
        note: null,
      }
    : {
        tier,
        achieved: false,
        tone: "outline" as const,
        label: `New for ${edition}`,
        note: `New for ${edition}`,
      };
}

/** The place tags of a card: the OICT classification, not the budget
 * (C3, R8). Places by name, then the source. */
export function oictWhereText(where: {
  kind: string;
  names?: readonly string[];
}) {
  return [
    where.kind === "places" && where.names?.length
      ? where.names.join("; ")
      : null,
    "Tags: OICT classification, not in the budget",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The status note ("New for 2027") is the site's (R8): the budget does
 * not print it. */
export function statusSiteMadeText(note: string) {
  return `“${note}” is a status set by this site from the result text and figures; the budget does not print it.`;
}

/** The site chose a statement (a row of a table) to lead a card (C3).
 * `card`: the card shows only the first row (R8), the panel all rows. */
export function statementSiteMadeText(
  highlight: {
    source: string;
    row?: number;
    otherRows?: readonly { row: number }[];
  },
  card = false,
) {
  const rows =
    !card && highlight.otherRows?.length
      ? ` (rows ${[highlight.row, ...highlight.otherRows.map((other) => other.row)].join(" and ")} shown)`
      : "";
  return `Chosen by this site from ${highlight.source}${highlight.row !== undefined ? `, row ${highlight.row}${rows}` : ""}.`;
}

/** Lead-in of a statement: "2025" for an actual, "Target 2027" for a
 * plan; callers add ": ". */
export function statementLead(highlight: { year: number; type: string }) {
  return highlight.type === "planned"
    ? `Target ${highlight.year}`
    : `${highlight.year}`;
}

/** Number of highlighted 2025 results (kind "performance"). */
export function achievedCount(results: readonly ExplorerResult[]) {
  return results.filter((result) => result.kind === "performance").length;
}

/** Same as achievementOrder (kept for older callers). */
export const achievedFirst = achievementOrder;

/** Groups with more achieved results first (then more results); otherwise
 * the order is kept. Makes "achieved first" true for grouped lists. */
export function groupsByAchieved<G>(
  groups: readonly G[],
  resultsOf: (group: G) => readonly ExplorerResult[],
): G[] {
  return groups
    .map((group, index) => ({
      group,
      index,
      achieved: achievedCount(resultsOf(group)),
      total: resultsOf(group).length,
    }))
    .sort(
      (a, b) =>
        b.achieved - a.achieved || b.total - a.total || a.index - b.index,
    )
    .map(({ group }) => group);
}
