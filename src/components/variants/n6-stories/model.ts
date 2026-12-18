// Data logic of the Stories view. Originally copied from the removed n3-chapters/chapters.ts (that
// view stays unchanged) and extended with what the photo chapters need.
import leadProgrammes from "../../../../data/lead-programmes-2027.json";
import { unclassified, type ExplorerResult } from "@/lib/result-explorer";
import {
  programmeUnitKey,
  type PriorityContext,
  type SecretariatContext,
} from "@/lib/secretariat-context";
import {
  priorityAreaPhoto,
  priorityAreaReport,
  priorityAreaReportHref,
  type PriorityAreaPhoto,
} from "@/lib/priority-area-context";
import { areaColor, areaShortName } from "@/components/look";
import {
  achievementOrder,
  has2025Achievement,
  resultTitles,
} from "../shared/card";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
import { editorialLeads, rankingApplies } from "@/lib/editorial-order";
import { declined, figureHasUnit } from "@/lib/result-highlight";
import {
  annualReportQuote,
  noMoneyPhrase,
  sectionMoney,
  sumMoney,
  officeMoney,
  officeOnlyText,
  officeTotal,
  sectionOnlyMoney,
  formatMoneyOn,
  type SectionOnlyMoney,
  sectionOnlyText,
  renamedSubprogrammeText,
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

/** One chapter per priority area, in report order. Every result has an
 * area of `context.priorities` (entityArea): a result with another area
 * name stops the build, so the chapters add up to the sentence's count. */
export function buildStories(
  results: ExplorerResult[],
  context: SecretariatContext,
): Story[] {
  const byPriority = Map.groupBy(results, (result) => result.priority);
  const areas = context.priorities.flatMap((priority, index) => {
    const storyResults = byPriority.get(priority.name) ?? [];
    if (!storyResults.length) return [];
    const photo = priorityAreaPhoto(priority.name) ?? null;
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
        // The chapter in the Annual Report 2026 PDF, the report the photo,
        // headline and source line come from.
        reportHref: priorityAreaReportHref(priority.name),
        ...storyParts(storyResults, context),
      },
    ];
  });
  const known = new Set(context.priorities.map((priority) => priority.name));
  const unknown = results.find((result) => !known.has(result.priority));
  if (unknown)
    throw new Error(
      `Result ${unknown.id} has the area "${unknown.priority}", which is not a priority area`,
    );
  return areas;
}

/** A strong result (ordered first, not shown differently): a 2025 achievement whose figure
 * has a unit (shared rule), a value of `year` and no decline (shared
 * rule, which knows when lower is better). */
function strongResult(result: ExplorerResult, year: number) {
  const figure = result.highlight;
  return (
    has2025Achievement(result) &&
    figure?.kind === "figure" &&
    figureHasUnit(figure) &&
    figure.year === year &&
    !declined(figure)
  );
}

/** Results that tell the story of a chapter, in the shared order (2025
 * highlights, other 2025 achievements, new for 2027): strong figures
 * first (see strongResult), then the others with a 2025 achievement, then
 * new ones, then results whose figure declined (shown, never dropped: a
 * group chip must count what the chapter can show); spread across
 * entities and programme units. All cards look the same. Without a
 * search, the editorially ranked results come before these
 * (editorialLeads, src/lib/editorial-order.ts); this rule orders the rest. */
export function featuredResults(
  results: ExplorerResult[],
  count: number,
  year: number,
): ExplorerResult[] {
  const ordered = achievementOrder(headlineOrder(results));
  const fell = (result: ExplorerResult) => declined(result.highlight);
  const picked: ExplorerResult[] = [];
  const entities = new Set<string>();
  const units = new Set<string>();
  const tiers = [
    ordered.filter((result) => strongResult(result, year)),
    ordered.filter(
      (result) =>
        has2025Achievement(result) &&
        !strongResult(result, year) &&
        !fell(result),
    ),
    ordered.filter((result) => !has2025Achievement(result) && !fell(result)),
    ordered.filter(fell),
  ];
  const passes: ((result: ExplorerResult) => boolean)[] = [
    (result) =>
      !entities.has(result.reference.entity) &&
      !units.has(programmeUnitKey(result)),
    (result) => !units.has(programmeUnitKey(result)),
    () => true,
  ];
  for (const tier of tiers)
    for (const pass of passes)
      for (const result of tier) {
        if (picked.length >= count) break;
        if (picked.includes(result) || !pass(result)) continue;
        picked.push(result);
        entities.add(result.reference.entity);
        units.add(programmeUnitKey(result));
      }
  return picked;
}

/** The cards an area shows first, in the one order of this view (the
 * chapters and the result list use it). Without a search, the editorial
 * ranking leads (src/lib/editorial-order.ts) and featuredResults orders the
 * rest. With a search, results that show the searched words on the card
 * come first (S6); the others say where the words are. */
export function leadResults(
  results: ExplorerResult[],
  count: number,
  year: number,
  query = "",
): ExplorerResult[] {
  if (rankingApplies({ query }))
    return editorialLeads(results, count, (rest, left) =>
      featuredResults(rest, left, year),
    );
  const visible = results.filter((result) => searchMatch(result, query).shown);
  const first = featuredResults(visible, count, year);
  return [
    ...first,
    ...featuredResults(
      results.filter((result) => !visible.includes(result)),
      count - first.length,
      year,
    ),
  ];
}

/** The text a result card shows: title and figure label or statement. */
function cardText(result: ExplorerResult) {
  const highlight = result.highlight;
  return normalizeSearchText(
    [
      resultTitles(result).title,
      highlight?.kind === "figure" ? highlight.label : "",
      highlight?.kind === "statement" ? highlight.text : "",
    ].join(" "),
  );
}

/** For a free-text search (S6): does the card show every search word, and
 * if not, a short excerpt of the searched text around the first word it
 * does not show. The searched text (searchText) also holds the narrative,
 * measures, programme, section, groups and places; the excerpt is in its
 * normalized (lower case) form. */
export function searchMatch(result: ExplorerResult, query: string) {
  const terms = searchTerms(query);
  const shown = cardText(result);
  const hidden = terms.find((term) => !shown.includes(term));
  if (!hidden) return { shown: true, note: null };
  const text = result.searchText;
  const at = text.indexOf(hidden);
  if (at < 0) return { shown: false, note: null };
  const start = Math.max(0, text.lastIndexOf(" ", Math.max(0, at - 40)) + 1);
  const endSpace = text.indexOf(" ", at + hidden.length + 40);
  const end = endSpace < 0 ? text.length : endSpace;
  const words = text.slice(start, end).replace(/\s+/g, " ").trim();
  const excerpt = `${start > 0 ? "…" : ""}${words}${end < text.length ? "…" : ""}`;
  return { shown: false, note: `Match in the full text: “${excerpt}”` };
}

/** The office's results in Section 23 (regular programme of technical
 * cooperation): a budget line of their own (the office's Section 23
 * component), apart from the office's own section. */
export function isTechnicalCooperation(unit: ProgrammeUnit) {
  return (
    !unit.subprogrammeId &&
    unit.results.every((result) => result.budgetSection?.number === "23")
  );
}

/** Words for the money of a Section 23 unit. */
export const technicalCooperationLabel = {
  short: "technical cooperation (Section 23)",
  long: "regular programme of technical cooperation (Section 23)",
} as const;

/** Name for tiles and lists: the subprogramme name, or a short office name. */
/** Place of a programme among the ones its area shows first
 * (data/lead-programmes-2027.json; owner, 18 Dec 2026); Infinity when it
 * is not one of them. */
export function leadProgrammeRank(unit: ProgrammeUnit) {
  const list =
    (leadProgrammes.areas as Record<string, [string, string | null][]>)[
      unit.priority
    ] ?? [];
  const index = list.findIndex(
    ([code, name]) =>
      unit.entity.code === code &&
      (name === null ? !unit.subprogrammeId : unit.name === name),
  );
  return index === -1 ? Infinity : index;
}

export function unitDisplayName(unit: ProgrammeUnit) {
  return unit.subprogrammeId ? unit.name : shortEntityName(unit.name);
}

/** Surface tint of an area colour. */
export function tint(color: string, percent: number) {
  return `color-mix(in oklab, ${color} ${percent}%, white)`;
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

/** Money of an office not split by programme, shown once in a table of
 * programmes so the rows add up to the total (never the whole office
 * again beside its programmes). */
export type OfficeRest = {
  money: Money;
  /** Short lines under the figure: "not split by programme", … */
  note: string[];
};
export type RestRow = OfficeRest & {
  key: string;
  label: string;
  /** The programme rows this money is shared by (for their result count). */
  units: string[];
};

/** Where an office's money not split by programme goes in a table of
 * programme rows: on the office's own row (`carry`), else on an extra row
 * (`extra`); the other rows of the office without own money get words
 * (`words`). An office without any programme money shows its whole line
 * once in the same way. As in selectionMoney: without a filter
 * the rest always counts; with one, only when a shown row needs it. */
export function officeRests({
  units,
  offices,
  own,
  sections = [],
  filtered,
}: {
  /** Money only for a whole budget section (sectionOnlyMoney of the
   * shown results); shown once like an office rest. */
  sections?: SectionOnlyMoney[];
  /** The programme rows shown. */
  units: ProgrammeUnit[];
  /** The office money by entity id (officeMoney of all its units). */
  offices: (entityId: string) => OfficeMoney | undefined;
  /** The programme's own money (from the same officeMoney). */
  own: (unit: ProgrammeUnit) => Money | null;
  filtered: boolean;
}) {
  const carry = new Map<string, OfficeRest>();
  const words = new Map<string, string>();
  const extra: RestRow[] = [];
  const place = (
    lacking: ProgrammeUnit[],
    carrier: ProgrammeUnit | undefined,
    rest: Omit<RestRow, "units">,
    part: string,
  ) => {
    const row = { ...rest, units: lacking.map((unit) => unit.key) };
    if (carrier) carry.set(carrier.key, row);
    else extra.push(row);
    for (const unit of lacking) if (unit !== carrier) words.set(unit.key, part);
  };
  for (const section of sections) {
    const lacking = units.filter(
      (unit) => section.entityIds.includes(unit.entity.id) && !own(unit),
    );
    if (!lacking.length) continue;
    place(
      lacking,
      lacking.length === 1 ? lacking[0] : undefined,
      {
        key: section.sectionId,
        // The section named in words (S9).
        label: `Whole ${section.label}, ${section.name}`,
        money: section.money,
        note: [`whole ${section.label}`],
      },
      `Part of the money of ${section.label}, ${section.name}`,
    );
  }
  for (const [entityId, members] of Map.groupBy(
    units,
    (unit) => unit.entity.id,
  )) {
    const office = offices(entityId);
    if (!office) continue;
    // The office's rest is money of its own section: not shown among its
    // Section 23 rows alone (their line is theirs in full).
    if (members.every(isTechnicalCooperation) && members.every(own)) continue;
    // No programme of the office has own money: its whole line is the rest.
    const wholeOnly = !office.programmes.some(Boolean);
    const lacking = members.filter((unit) => !own(unit));
    const label = entityLabel(members[0].entity);
    if (!office.rest) {
      if (!wholeOnly)
        for (const unit of lacking)
          words.set(unit.key, `No figure apart from ${label}'s programmes`);
      continue;
    }
    if (filtered && lacking.length === 0) continue;
    const carrier =
      lacking.find((unit) => !unit.subprogrammeId) ??
      (wholeOnly && lacking.length === 1 ? lacking[0] : undefined);
    place(
      lacking,
      carrier,
      {
        key: entityId,
        label: `${label}, ${wholeOnly ? "whole office" : "not split by programme"}`,
        money: office.rest,
        note: wholeOnly
          ? ["for the whole office"]
          : [
              "not split by programme",
              ...(office.total
                ? [`whole office ${formatMoneyOn(office.total)}`]
                : []),
            ],
      },
      wholeOnly
        ? `Part of ${label}'s money for the whole office`
        : `Part of ${label}'s money not split by programme`,
    );
  }
  return { carry, words, extra };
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
 * lines, all funding sources), else the whole budget section, else "No
 * reported spending". */
export function noOwnMoneyTexts(
  budget: SecretariatBudget,
  story: Pick<Story, "results" | "units">,
) {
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

/** Money of one programme unit seen on its own (budget browser): its own
 * figure, and its office with all the office's units that have results. */
export function unitMoney(
  budget: SecretariatBudget,
  unit: ProgrammeUnit,
  all: ProgrammeUnit[],
) {
  const members = all.filter((other) => other.entity.id === unit.entity.id);
  const office = officeMoney(budget, unit.entity.id, members);
  return {
    own: office.programmes[members.indexOf(unit)] ?? null,
    office,
    noMoney:
      renamedSubprogrammeText(budget, unit) ??
      noOwnMoneyTexts(budget, { results: unit.results, units: [unit] }).get(
        unit.key,
      ) ??
      "",
  };
}

// ---------- Budget structure (D4) ----------

export type BudgetOffice = {
  entity: ProgrammeUnit["entity"];
  units: ProgrammeUnit[];
};

export type BudgetSectionNode = {
  /** "section:24" (the money key). */
  id: string;
  number: string;
  name: string;
  /** The programme of the budget this section carries, when known. */
  programme: { number: number; title: string } | null;
  part: { number: string; title: string; order: number };
  /** Offices with results; empty for sections without results here. */
  offices: BudgetOffice[];
  results: number;
  money: Money | null;
};

export type BudgetPartNode = {
  number: string;
  title: string;
  order: number;
  sections: BudgetSectionNode[];
  money: Money | null;
};

/** A level a panel of this view can show (the result is one too, so Back
 * from its programme returns to it). */
export type BudgetLevel =
  | { kind: "budget"; part?: string }
  | { kind: "section"; id: string }
  /** An office with subprogrammes in one budget section (r11): its own
   * texts ("Mandates and background", strategy), its subprogrammes, its
   * mandates and evaluations. `section` is the section id ("section:3"),
   * `entity` the office id ("dppa"). An office without subprogrammes has
   * no level of its own: its programme unit is the office. */
  | { kind: "office"; section: string; entity: string }
  | { kind: "unit"; key: string }
  | { kind: "result"; id: string };

/** Does this office have a level of its own in the section (it runs
 * subprogrammes there)? */
export function hasOfficeLevel(office: BudgetOffice) {
  return office.units.some((unit) => unit.subprogrammeId);
}

const romans: Record<string, number> = { I: 1, V: 5, X: 10, L: 50 };
function romanValue(text: string) {
  let total = 0;
  for (let index = 0; index < text.length; index++) {
    const value = romans[text[index]] ?? 0;
    const next = romans[text[index + 1]] ?? 0;
    total += value < next ? -value : value;
  }
  return total;
}

function sectionOrder(number: string) {
  const found = number.match(/^(\d+)([A-Z]?)/);
  if (!found) return 99_999;
  const letter = found[2] ? found[2].charCodeAt(0) - 64 : 0;
  return Number(found[1]) * 100 + letter;
}

/** The whole programme budget: every part and section that has money
 * (with or without results here), and under each section the offices and
 * programme units that have results. Names come from the budget's own
 * tree (`openNodes`). Throws when a section has no name or part, or a unit
 * has no section (a gap must show, not vanish). */
export function budgetTree(
  units: ProgrammeUnit[],
  budget: SecretariatBudget,
): BudgetPartNode[] {
  const sections = new Map<string, BudgetSectionNode>();
  const node = (id: string) => {
    const known = sections.get(id);
    if (known) return known;
    const number = id.replace(/^section:/, "");
    const open = budget.openNodes[`section-${number}`];
    const part = open?.parentId ? budget.openNodes[open.parentId] : undefined;
    if (!open || !part || !open.parentId)
      throw new Error(`Budget section ${id} has no name or part`);
    const partNumber = open.parentId.replace(/^part-/, "");
    const created: BudgetSectionNode = {
      id,
      number,
      name: open.label,
      programme: null,
      part: {
        number: partNumber,
        title: part.label,
        order: romanValue(partNumber),
      },
      offices: [],
      results: 0,
      money: sectionMoney(budget, id),
    };
    sections.set(id, created);
    return created;
  };
  for (const id of Object.keys(budget.sections)) node(id);
  for (const unit of units) {
    if (!unit.section)
      throw new Error(`Programme unit ${unit.key} has no budget section`);
    const section = node(unit.section.id);
    section.programme ??= unit.section.programme ?? null;
    let office = section.offices.find(
      (entry) => entry.entity.id === unit.entity.id,
    );
    if (!office) {
      office = { entity: unit.entity, units: [] };
      section.offices.push(office);
    }
    office.units.push(unit);
    section.results += unit.results.length;
  }
  for (const section of sections.values())
    for (const office of section.offices)
      office.units.sort(
        (a, b) =>
          (a.number ?? 0) - (b.number ?? 0) || a.name.localeCompare(b.name),
      );
  const parts = Map.groupBy(sections.values(), (entry) => entry.part.number);
  return [...parts.values()]
    .map((list) => ({
      ...list[0].part,
      sections: list.toSorted(
        (a, b) => sectionOrder(a.number) - sectionOrder(b.number),
      ),
      money: sumMoney(list.map((entry) => entry.money)),
    }))
    .toSorted((a, b) => a.order - b.order);
}
