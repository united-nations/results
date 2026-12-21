import type { ExplorerResult } from "@/lib/result-explorer";
import type { ResultHighlight } from "@/lib/result-highlight";
import type { TargetProgress } from "@/lib/target-progress";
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

type Ranked = Pick<ExplorerResult, "kind" | "achievement"> & {
  /** A peacekeeping result (2024/25 actuals; version "With
   * peacekeeping"): its own status, never "Achieved in 2025". */
  peacekeeping?: unknown;
};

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
  if (result.peacekeeping) return 1;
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

/** Whether a printed part holds the plan for the budget year (D1). */
export const isPlanFormat = (kind?: string | null) =>
  !!kind && planFormats.has(kind);

/** The mark above the result text of a plan-format result: "Plan for
 * 2027". Null for performance formats (their text reports the year). */
export function planMark(kind: string | null | undefined, edition: number) {
  return isPlanFormat(kind) ? `Plan for ${edition}` : null;
}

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
  if (result.peacekeeping)
    return {
      tier,
      achieved: true,
      tone: "tint" as const,
      label: "2024/25 result",
      note: null,
    };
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

/** The places of a card's place tag, by name, for its tooltip and
 * screen-reader text; null for a global tag. r11 (owner): no note that
 * the tags are not budget data.
 * The name keeps its old "oict" prefix (a name only). */
export function oictWhereText(where: {
  kind: string;
  names?: readonly string[];
}) {
  return where.kind === "places" && where.names?.length
    ? where.names.join("; ")
    : null;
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

/** Printed formats whose text reports the reported year (2025):
 * "Programme performance in 2025", "… and target for 2027", and in
 * Section 23 "Responses provided in 2025". */
const reportFormats: ReadonlySet<string> = new Set([
  "performance",
  "performance_and_target",
  "response_provided",
]);

/** The printed format of a result (part.kind). Null: not known yet (the
 * panel before the record loads, for a result without a 2025
 * achievement): every result of a report format has one (D1), so it is a
 * plan format. Throws on a format the panel does not know ("unknown"
 * included), so a new one shows instead of a wrong heading. */
function knownFormat(kind: string | null) {
  if (kind === null) return "proposed_plan";
  if (!(reportFormats.has(kind) || planFormats.has(kind)))
    throw new Error(`Unknown result format: ${kind}`);
  return kind;
}

/** The year the key value stands for, as the budget prints it: a school
 * year stays "2024/25" (Figure 26.IX), never the 2024.5 of the series. */
export function highlightPeriod(highlight: ResultHighlight) {
  if (highlight.kind !== "figure") return String(highlight.year);
  const point = [...highlight.actual, ...highlight.planned].find(
    (entry) => entry.year === highlight.year,
  );
  return point?.period ?? String(highlight.year);
}

/** The heading of the key value of the result panel (D1), by format and
 * value: an actual of a report format is the result of its year ("Result
 * in 2025"); a value that is only planned is a target ("Target for
 * 2027"); the 2025 value of a plan format is its baseline ("2025
 * baseline", "2025 baseline and 2027 target" when the budget also plans a
 * value), never an achievement. */
export function keyHeading(kind: string | null, highlight: ResultHighlight) {
  const format = knownFormat(kind);
  const period = highlightPeriod(highlight);
  const actual =
    highlight.kind === "figure"
      ? highlight.valueType === "actual"
      : highlight.type === "actual";
  if (!actual) return `Target for ${period}`;
  if (reportFormats.has(format)) return `Result in ${period}`;
  const target =
    highlight.kind === "figure"
      ? highlight.target?.period
      : highlight.target && String(highlight.target.year);
  return target
    ? `${period} baseline and ${target} target`
    : `${period} baseline`;
}

/** The heading of the result text (D3), by format: a report format tells
 * what the subprogramme (or the entity without subprogrammes, `unit`:
 * "department", "mission")
 * did in the reported year; a plan format, what it plans for the budget
 * year. */
export function narrativeHeading(
  kind: string | null,
  edition: number,
  /** "subprogramme", or the entity's own noun (entityNoun). */
  unit = "subprogramme",
) {
  return reportFormats.has(knownFormat(kind))
    ? `What the ${unit} did in ${edition - 2}`
    : `What the ${unit} plans for ${edition}`;
}

/** The budget's verdict on the planned target shows only for results of
 * "Programme performance in 2025 and target for 2027" (D2): the other
 * formats print no target for the reported year in their structure. */
export function showsVerdict(kind: string | null) {
  return knownFormat(kind) === "performance_and_target";
}

/** True when the result text, shown in full (`shownInFull`: the length up
 * to which the panel shows a text without "Read more"), already says the
 * verdict: the printed phrase and, where set, the planned and actual
 * values as the verdict line prints them. Then the verdict line is not
 * shown as well (D3); the budget text always stays. */
export function verdictRepeated(
  progress: Pick<TargetProgress, "printed" | "planned" | "actual">,
  narrative: string,
  shownInFull: number,
) {
  const text = narrative.replace(/\s+/g, " ");
  return (
    text.length <= shownInFull &&
    [progress.printed, progress.planned, progress.actual].every(
      (part) => !part || text.includes(part.replace(/\s+/g, " ")),
    )
  );
}

/** What a figure shown as a table measures, without its printed number
 * ("Figure 9.I – Performance measure: number of …" → "Number of …"),
 * with its unit line ("(Millions)") once. */
export function figureMeasure(figure: {
  caption: string;
  unit?: string | null;
}) {
  const title = figure.caption
    .replace(/^Figure\s+[\w.]+\s*[–—-]\s*/i, "")
    .replace(/^Performance measure:\s*/i, "");
  const text = title.charAt(0).toUpperCase() + title.slice(1);
  if (!figure.unit || text.includes(figure.unit)) return text;
  return `${text} ${figure.unit}`;
}

/** The labels of the series of one printed figure, shorter: where they
 * all are "<what is measured>: <series>" with one <what is measured>
 * ("Conferences held …: New York", "…: Geneva"), that part once
 * (`shared`) and each series by its own words, starting upper case
 * ("New York", "Cities"). `lead`: the label of a series already shown in
 * full (the key figure) that must share the part too. Null when the
 * labels do not share one. */
export function sharedSeriesLabel(labels: string[], lead?: string) {
  const split = (label: string) => {
    const at = label.lastIndexOf(": ");
    return at > 0
      ? { shared: label.slice(0, at), own: label.slice(at + 2) }
      : null;
  };
  const all = [...(lead ? [lead] : []), ...labels].map(split);
  if (all.length < 2 || all.some((entry) => !entry)) return null;
  const shared = all[0]!.shared;
  if (all.some((entry) => entry!.shared !== shared)) return null;
  return {
    shared,
    own: labels.map((label) => {
      const own = split(label)!.own;
      return own.charAt(0).toUpperCase() + own.slice(1);
    }),
  };
}
