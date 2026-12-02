// Data logic of the Stories view. Originally copied from the removed n3-chapters/chapters.ts (that
// view stays unchanged) and extended with what the photo chapters need.
import { unclassified, type ExplorerResult } from "@/lib/result-explorer";
import {
  programmeUnitKey,
  type PriorityContext,
  type SecretariatContext,
} from "@/lib/secretariat-context";
import {
  priorityAreaIntroduction,
  priorityAreaPhoto,
  priorityAreaReport,
  type PriorityAreaPhoto,
} from "@/lib/priority-area-context";
import { areaColor, areaShortName } from "@/components/look";
import { achievedFirst } from "../shared/card";
import { hasUnitFigure } from "@/lib/result-highlight";
import {
  annualReportQuote,
  noMoneyPhrase,
  officeMoney,
  officeOnlyText,
  officeTotal,
  sectionOnlyMoney,
  sectionOnlyText,
  type Money,
  type OfficeMoney,
} from "../shared/money";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import {
  buildProgrammeUnits,
  entityLabel,
  headlineOrder,
  shortEntityName,
  type ProgrammeUnit,
} from "../shared/units";

export type BeneficiaryCount = { value: string; count: number };

export type Story = PriorityContext & {
  id: string;
  /** Position in the report order, from 1. */
  number: number;
  /** Short web title of the annual report, e.g. "Peace and Security". */
  title: string;
  /** One-sentence summary of the year, from the annual report website. */
  headline: string | null;
  photo: PriorityAreaPhoto | null;
  /** First sentences of "Our goals" in the annual report. */
  goal: string | null;
  /** Annual report chapter, opened at its page. */
  reportHref: string;
  results: ExplorerResult[];
  /** Largest first (number of results). */
  units: ProgrammeUnit[];
  unitOf: Map<string, ProgrammeUnit>;
  /** Tagged beneficiary groups, most frequent first. Tags overlap. */
  beneficiaries: BeneficiaryCount[];
};

export const reportYear = priorityAreaReport.reportYear;

function slug(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** The first sentences of a paragraph, up to about `limit` characters. */
export function leadSentences(text: string, limit = 260) {
  const sentences = text.match(/[^.!?]+[.!?]+(?:\s|$)/g) ?? [text];
  let lead = "";
  for (const sentence of sentences) {
    if (lead && (lead + sentence).length > limit) break;
    lead += sentence;
  }
  return lead.trim();
}

/** The first sentences of "Our goals", when they state a goal. Some
 * chapters open with context instead ("Despite the challenging global
 * context, …"); those get no goal line (the hero already carries the
 * year's headline). */
export function realGoal(paragraph: string | undefined) {
  if (!paragraph) return null;
  const lead = leadSentences(paragraph, 240);
  return /^(?:despite|although|while|with just|in a)\b/iu.test(lead)
    ? null
    : lead;
}

export function countBeneficiaries(results: ExplorerResult[]) {
  const counts = new Map<string, number>();
  for (const result of results)
    for (const value of new Set(result.beneficiaries))
      counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts]
    .filter(([value]) => value !== unclassified)
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

function storyParts(
  storyResults: ExplorerResult[],
  context: SecretariatContext,
) {
  const units = buildProgrammeUnits(storyResults, context).sort(
    (a, b) =>
      b.results.length - a.results.length || a.name.localeCompare(b.name),
  );
  const unitOf = new Map(
    units.flatMap((unit) => unit.results.map((result) => [result.id, unit])),
  );
  return {
    results: storyResults,
    units,
    unitOf,
    beneficiaries: countBeneficiaries(storyResults),
  };
}

/** One chapter per priority area, in report order, and a last, plain
 * chapter "Other work" for results without a main priority area, so every
 * result has a place (the chapters add up to the sentence's count). */
export function buildStories(
  results: ExplorerResult[],
  context: SecretariatContext,
): Story[] {
  const byPriority = Map.groupBy(results, (result) => result.priority);
  const areas = context.priorities.flatMap((priority, index) => {
    const storyResults = byPriority.get(priority.name) ?? [];
    if (!storyResults.length) return [];
    const photo = priorityAreaPhoto(priority.name) ?? null;
    const page = priorityAreaIntroduction(priority.name)?.pdfPage;
    return [
      {
        ...priority,
        color: areaColor(priority.name, context),
        // Same slug as ?about= (the area's short name), so anchors deep link.
        id: `story-${slug(areaShortName(priority.name, context))}`,
        number: index + 1,
        title: areaShortName(priority.name, context),
        headline: photo?.headline ?? null,
        photo,
        goal: realGoal(priority.goals[0]),
        reportHref: page
          ? `${priorityAreaReport.source}#page=${page}`
          : priorityAreaReport.source,
        ...storyParts(storyResults, context),
      },
    ];
  });
  const known = new Set(context.priorities.map((priority) => priority.name));
  const other = results.filter((result) => !known.has(result.priority));
  if (!other.length) return areas;
  return [
    ...areas,
    {
      name: other[0].priority,
      shortName: areaShortName(other[0].priority, context),
      color: areaColor(other[0].priority, context),
      goals: [],
      context: [],
      id: "story-other-work",
      number: context.priorities.length + 1,
      title: areaShortName(other[0].priority, context),
      headline: "Results without a main priority area.",
      photo: null,
      goal: null,
      reportHref: priorityAreaReport.source,
      ...storyParts(other, context),
    },
  ];
}

/** A figure that went the wrong way: the latest actual value is below the
 * one before (above it when the title says "Reduced"/"Decreased"). */
function declined(result: ExplorerResult) {
  const figure = result.highlight;
  if (figure?.kind !== "figure" || figure.actual.length < 2) return false;
  const points = figure.actual.toSorted((a, b) => a.year - b.year);
  const last = points.at(-1)!.value;
  const before = points.at(-2)!.value;
  const fewerIsBetter = /^(reduc|decreas|lower|fewer|less)/i.test(
    result.title.trim(),
  );
  return fewerIsBetter ? last > before : last < before;
}

/** A result that may lead or be featured: achieved, and when it has a
 * figure, one with a unit (shared rule), a value of `year`, and no
 * decline. An achieved statement is a single achievement and counts. */
function strongResult(result: ExplorerResult, year: number) {
  if (result.kind !== "performance") return false;
  if (result.highlight?.kind !== "figure") return true;
  return (
    hasUnitFigure(result) && result.highlight.year === year && !declined(result)
  );
}

/** Results that tell the story of a chapter: strong achieved results
 * first (see strongResult), then other achieved results that did not
 * decline, then planned ones; results with a figure first, and spread
 * across entities and programme units. */
export function featuredResults(
  results: ExplorerResult[],
  count: number,
  year: number,
) {
  const ordered = achievedFirst(headlineOrder(results)).filter(
    (result) => !declined(result),
  );
  const picked: ExplorerResult[] = [];
  const entities = new Set<string>();
  const units = new Set<string>();
  const tiers = [
    ordered.filter((result) => strongResult(result, year)),
    ordered.filter(
      (result) => result.kind === "performance" && !strongResult(result, year),
    ),
    ordered.filter((result) => result.kind !== "performance"),
  ];
  const passes: ((result: ExplorerResult) => boolean)[] = [
    (result) =>
      !entities.has(result.reference.entity) &&
      !units.has(programmeUnitKey(result)),
    (result) => !units.has(programmeUnitKey(result)),
    () => true,
  ];
  const lead = (list: ExplorerResult[]) => leadWithFigure(list, year);
  for (const tier of tiers)
    for (const pass of passes)
      for (const result of tier) {
        if (picked.length >= count) return lead(picked);
        if (picked.includes(result) || !pass(result)) continue;
        picked.push(result);
        entities.add(result.reference.entity);
        units.add(programmeUnitKey(result));
      }
  return lead(picked);
}

/** The large first card works best with a strong figure (unit, this
 * year, no decline); else the order stays. */
function leadWithFigure(results: ExplorerResult[], year: number) {
  const index = results.findIndex(
    (result) =>
      result.highlight?.kind === "figure" && strongResult(result, year),
  );
  if (index <= 0) return results;
  return [results[index], ...results.filter((_, other) => other !== index)];
}

/** Name for tiles and lists: the subprogramme name, or a short office name. */
export function unitDisplayName(unit: ProgrammeUnit) {
  return unit.subprogrammeId ? unit.name : shortEntityName(unit.name);
}

/** Surface tint of an area colour. */
export function tint(color: string, percent: number) {
  return `color-mix(in oklab, ${color} ${percent}%, white)`;
}

/** Strategy leads can end in the stub of a cut list: "… It will." or
 * "… Specifically, the subprogramme will." End at the sentence before;
 * null when nothing but the stub is left. */
export function dropListStub(text: string): string | null {
  const isStub = (sentence: string) =>
    sentence.endsWith(":") ||
    /\b(?:will|to|include|includes|including|following|are|is)\.$/iu.test(
      sentence,
    ) ||
    sentence.split(/\s+/).length <= 3;
  const trimmed = text.trim();
  const match = trimmed.match(/^([\s\S]*[.!?])\s+([^.!?]+[.:]?)$/u);
  if (!match) return isStub(trimmed) ? null : trimmed;
  return isStub(match[2].trim()) ? match[1] : trimmed;
}

/** The chapter headline names peacekeeping, whose budgets are not in the
 * money shown here. */
export function mentionsPeacekeeping(story: Pick<Story, "headline">) {
  return /peacekeeping/iu.test(story.headline ?? "");
}

/** Money of a chapter's programmes by the shared rule: each office of the
 * chapter is split over its programmes here; what they do not cover is
 * reported for the office as a whole. */
export function storyMoney(budget: SecretariatBudget, story: Story) {
  const units = new Map<string, Money | null>();
  const offices = new Map<string, OfficeMoney>();
  for (const [entityId, members] of Map.groupBy(
    story.units,
    (unit) => unit.entity.id,
  )) {
    const money = officeMoney(budget, entityId, members);
    offices.set(entityId, money);
    members.forEach((unit, index) =>
      units.set(unit.key, money.programmes[index]),
    );
  }
  return { units, offices };
}

/** Money that was reported; a sum of nothing is not shown as $0. */
export function reported(money: Money | null): Money | null {
  return money && (money.usd > 0 || money.chf > 0) ? money : null;
}

/** A spending figure in an annual-report headline ("… 46 per cent of UN
 * Secretariat spending ($7.6 billion) in Africa"), quoted as the report's
 * own figure, which includes peacekeeping (C1); null when there is none. */
export function spendingClaim(headline: string) {
  const found = headline.match(
    /Secretariat spending \((\$[\d.]+ (?:billion|million))\) in ([A-Z][\w ]*\w)/,
  );
  return found
    ? annualReportQuote(`${found[1]} of UN Secretariat spending in ${found[2]}`)
    : null;
}

/** For each programme of a chapter without its own figure: what is
 * reported instead (E5), in the shared words. The whole office (all budget
 * lines, all funding sources), else the whole budget section (Section 23
 * for "Other work"), else "No reported spending". */
export function noOwnMoneyTexts(budget: SecretariatBudget, story: Story) {
  const sections = sectionOnlyMoney(budget, story.results);
  const texts = new Map<string, string>();
  for (const unit of story.units) {
    const section = sections.find((entry) =>
      entry.entityIds.includes(unit.entity.id),
    );
    const office = officeTotal(budget, unit.entity.id);
    texts.set(
      unit.key,
      section
        ? sectionOnlyText(section)
        : office
          ? officeOnlyText(entityLabel(unit.entity), office)
          : noMoneyPhrase.none.replace(/^./, (first) => first.toUpperCase()),
    );
  }
  return texts;
}
