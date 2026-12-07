import type { ExplorerResult } from "@/lib/result-explorer";
import { isAchieved } from "@/lib/result-counts";
import {
  programmeUnitKey,
  type SecretariatContext,
} from "@/lib/secretariat-context";
import { entityLabel, shortEntityName } from "../units";

/** The office that does the work: the result's entity, or the
 * implementing entity the budget prints for it (Section 23 components:
 * the caption of the component's deliverables table, e.g. "Department of
 * Economic and Social Affairs"). Throws when that office is not a known
 * office, so a new one shows instead of a result without office. */
function resultOffice(
  result: Pick<ExplorerResult, "implementingEntity" | "reference">,
  context: SecretariatContext,
) {
  const entity = result.reference.context.entity;
  if (!result.implementingEntity || result.implementingEntity === entity.name)
    return entity;
  const office = Object.values(context.entities).find(
    (candidate) => candidate.name === result.implementingEntity,
  );
  if (!office)
    throw new Error(
      `No office named "${result.implementingEntity}" (result ${result.reference.id})`,
    );
  return office;
}

/** Section 23 (regular programme of technical cooperation): the short
 * line of a card and panel, "Technical cooperation (Sect. 23) ·
 * contributes to: <title>", and the results it names (each one a site
 * result). The citation keeps the full symbol. Null for other results. */
export function technicalCooperation(
  result: Pick<ExplorerResult, "contributesTo" | "budgetSection" | "id">,
) {
  const targets = result.contributesTo ?? [];
  if (!targets.length) return null;
  const section = result.budgetSection?.number;
  if (!section)
    throw new Error(
      `A result that contributes to other results has no budget section: ${result.id}`,
    );
  const lead = `Technical cooperation (Sect. ${section})`;
  const named =
    targets.length === 1
      ? targets[0].resultTitle
      : `${targets.length} results of ${[...new Set(targets.map((target) => `Sect. ${target.section}`))].join(", ")}`;
  return { lead, targets, text: `${lead} · contributes to: ${named}` };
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

/** One rule for all results (D1): the budget prints a 2025 actual for the
 * result (a chart point, a table row, or the "Programme performance in
 * 2025" narrative). The same rule as the home figures and the results
 * filter (src/lib/result-counts.ts). */
export function has2025Achievement(result: Ranked) {
  return isAchieved(result);
}

/** 0: achieved and printed as "Programme performance in 2025";
 * 1: other result with a 2025 actual; 2: new for the budget year. */
export type AchievementTier = 0 | 1 | 2;

export function achievementTier(result: Ranked): AchievementTier {
  if (!isAchieved(result)) return 2;
  return result.achievement?.format === "performance" ? 0 : 1;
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

/** Printed formats whose text is the plan for the budget year, not a
 * report on the reported year: "Proposed programme plan for 2027",
 * "Planned results for 2027", and in Section 23 "Expected responses to
 * anticipated requests for support in 2027". */
const planFormats: ReadonlySet<string> = new Set([
  "proposed_plan",
  "planned_results",
  "response_expected",
]);

/** What the 2025 value of a plan-format result is (D1): "2025 actual
 * (performance measure)". The budget prints it as the baseline of a
 * performance measure of the plan; the text of the result is the plan.
 * Null for other results. */
export function achievementLabel(result: Pick<ExplorerResult, "achievement">) {
  const achievement = result.achievement;
  if (!achievement || !planFormats.has(achievement.format)) return null;
  return `${achievement.year} actual (performance measure)`;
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

/** The place tags of a card: a separate classification, not the budget
 * (C3, R8). Places by name, then the source. The name keeps its old
 * "oict" prefix (a name only, not the source of the tags). */
export function oictWhereText(where: {
  kind: string;
  names?: readonly string[];
}) {
  return [
    where.kind === "places" && where.names?.length
      ? where.names.join("; ")
      : null,
    "Tags: separate classification, not in the budget",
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

/** Number of results achieved in 2025 (the shared rule, D1). */
export function achievedCount(results: readonly ExplorerResult[]) {
  return results.filter(isAchieved).length;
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
