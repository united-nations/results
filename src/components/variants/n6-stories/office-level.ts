import {
  entityLabel,
  shortEntityName,
  type ProgrammeUnit,
} from "../shared/units";
import type { BudgetLevel } from "./model";

/** The office level of a programme unit: the office of a subprogramme in
 * its section; for a unit without subprogramme (the office itself), the
 * office level in another section where it runs subprogrammes (a Section
 * 23 component of OHCHR → OHCHR in Section 24), else null (the unit is
 * the office: its panel holds the office texts). `units`: every unit of
 * the office (all units of the view, or of the office's chapter). */
export function officeLevelFor(
  unit: Pick<ProgrammeUnit, "key" | "entity" | "section" | "subprogrammeId">,
  units: readonly Pick<
    ProgrammeUnit,
    "entity" | "section" | "subprogrammeId"
  >[],
): Extract<BudgetLevel, { kind: "office" }> | null {
  const level = (section: ProgrammeUnit["section"]) => {
    if (!section)
      throw new Error(`Programme unit ${unit.key} has no budget section`);
    return {
      kind: "office" as const,
      section: section.id,
      entity: unit.entity.id,
    };
  };
  if (unit.subprogrammeId) return level(unit.section);
  const programmes = units.filter(
    (other) => other.entity.id === unit.entity.id && other.subprogrammeId,
  );
  if (!programmes.length) return null;
  const sameSection = programmes.find(
    (other) => other.section?.id === unit.section?.id,
  );
  const sections = new Set(programmes.map((other) => other.section?.id));
  if (!sameSection && sections.size > 1)
    throw new Error(
      `Office ${unit.entity.id} runs subprogrammes in several sections; no office level for ${unit.key}`,
    );
  return level((sameSection ?? programmes[0]).section);
}

/** A unit of the 2025 structure of an office whose subprogrammes changed
 * for 2027 (the 2025 annexes report on them under ids such as
 * `15-sp-3-strengthened-climate-action-…`, next to the 2027 `15-sp-3`;
 * scripts/import-programme-budget.mjs). Its number repeats a 2027
 * number, with another name. */
export function earlierStructure(unit: Pick<ProgrammeUnit, "subprogrammeId">) {
  return !!unit.subprogrammeId && /^\w+-sp-\d+-/.test(unit.subprogrammeId);
}

/** The budget number of a subprogramme ("Subprogramme 3", with "(2025
 * structure)" for one of the earlier structure); null for an office
 * without subprogrammes. */
export function subprogrammeLabel(
  unit: Pick<ProgrammeUnit, "key" | "subprogrammeId" | "number">,
) {
  if (!unit.subprogrammeId) return null;
  if (unit.number === undefined)
    throw new Error(`Subprogramme ${unit.key} has no number`);
  return earlierStructure(unit)
    ? `Subprogramme ${unit.number} (2025 structure)`
    : `Subprogramme ${unit.number}`;
}

/** Order of the units of one office in a budget section: the 2027
 * subprogrammes by number, then those of the 2025 structure, then by
 * name. */
export function compareUnits(
  a: Pick<ProgrammeUnit, "subprogrammeId" | "number" | "name">,
  b: Pick<ProgrammeUnit, "subprogrammeId" | "number" | "name">,
) {
  return (
    Number(earlierStructure(a)) - Number(earlierStructure(b)) ||
    (a.number ?? 0) - (b.number ?? 0) ||
    a.name.localeCompare(b.name)
  );
}

/** Name for tiles, lists and paths: the subprogramme name, or a short
 * office name. */
export function unitDisplayName(
  unit: Pick<ProgrammeUnit, "subprogrammeId" | "name">,
) {
  return unit.subprogrammeId ? unit.name : shortEntityName(unit.name);
}

export type TrailStep = {
  /** Short: "Peace and security", "OCHA", "Part VI", "Section 24". */
  label: string;
  /** The full name: a tooltip, and read after the label by screen
   * readers. Never written out on screen, so the path stays short. */
  title?: string;
  /** null: the current level, or an area step (not a panel level). */
  level: BudgetLevel | null;
  /** An area of work (its story id): the step closes the panel and goes
   * to the area on the page. */
  area?: string;
};

type PathUnit = Pick<
  ProgrammeUnit,
  "key" | "entity" | "section" | "subprogrammeId" | "name"
>;

/** The path of a programme or a result: Area › Office › Programme, each a
 * link but the current one (`current`: the programme panel itself, or a
 * result of the programme). `office`: the unit's office level
 * (officeLevelFor). An office without subprogrammes is its own programme:
 * Area › Office. */
export function areaPath(
  unit: PathUnit,
  office: Extract<BudgetLevel, { kind: "office" }> | null,
  area: { id: string; label: string; title?: string },
  current: "programme" | "result",
): TrailStep[] {
  const programmeLevel: BudgetLevel | null =
    current === "programme" ? null : { kind: "unit", key: unit.key };
  const steps: TrailStep[] = [
    { label: area.label, title: area.title, level: null, area: area.id },
  ];
  if (!office) {
    steps.push({
      label: entityLabel(unit.entity),
      title: unit.entity.name,
      level: programmeLevel,
    });
    return steps;
  }
  // The path ends at the office: the programme is the title of its own
  // panel and the "Programme" line under a result's title, never a third
  // repeat (owner review, 18 Dec 2026).
  steps.push({
    label: entityLabel(unit.entity),
    title: unit.entity.name,
    level: office,
  });
  return steps;
}

/** The programme an office panel was opened from, when it was opened
 * from the office step of an area path (areaPath): `below`, the level
 * under the office on the panel path, is that programme or one of its
 * results, of the office's `units`. null: opened from the budget browser
 * (a section) or a link; the panel then keeps the budget path. */
export function officeOpenedFrom<
  U extends { key: string; results: readonly { id: string }[] },
>(below: BudgetLevel | undefined, units: readonly U[]): U | null {
  if (below?.kind === "unit")
    return units.find((unit) => unit.key === below.key) ?? null;
  if (below?.kind === "result")
    return (
      units.find((unit) =>
        unit.results.some((result) => result.id === below.id),
      ) ?? null
    );
  return null;
}

/** The area path of an office panel opened from an area path: Area ›
 * Office, the office the current step. */
export function officeAreaPath(
  entity: ProgrammeUnit["entity"],
  area: { id: string; label: string; title?: string },
): TrailStep[] {
  return [
    { label: area.label, title: area.title, level: null, area: area.id },
    { label: entityLabel(entity), title: entity.name, level: null },
  ];
}

/** Where a programme sits in the budget: Part › Section › Subprogramme
 * (the budget numbers; part and section are links to the budget
 * browser). Expenditure and its Open UN links stay by budget section. */
export function budgetLine(
  unit: Pick<
    ProgrammeUnit,
    "key" | "section" | "part" | "subprogrammeId" | "number" | "name"
  >,
): TrailStep[] {
  if (!unit.section)
    throw new Error(`Programme unit ${unit.key} has no budget section`);
  const steps: TrailStep[] = [];
  if (unit.part)
    steps.push({
      label: `Part ${unit.part.number}`,
      title: unit.part.title,
      level: { kind: "budget", part: unit.part.number },
    });
  steps.push({
    label: `Section ${unit.section.number}`,
    title: unit.section.name,
    level: { kind: "section", id: unit.section.id },
  });
  const number = subprogrammeLabel(unit);
  if (number) steps.push({ label: number, title: unit.name, level: null });
  return steps;
}
