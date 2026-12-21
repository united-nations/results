import {
  entityLabel,
  shortEntityName,
  type ProgrammeUnit,
} from "../shared/units";
import type { BudgetLevel, BudgetSectionNode } from "./model";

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
  /** Short: "OCHA", "Part VI", "Section 24". */
  label: string;
  /** The full name: a tooltip, and read after the label by screen
   * readers. Never written out on screen, so the path stays short. */
  title?: string;
  /** null: the current level. */
  level: BudgetLevel | null;
  /** Written out in full, wrapping (the last step of a result's path:
   * the subprogramme name); else cut to one short line. */
  full?: boolean;
};

/** The budget path of a programme unit, of a result of it, or of an
 * office (owner, 21 Dec 2026: one path, in the budget's own hierarchy;
 * the area is context above the title, not a step): Part › Section ›
 * Office › Subprogramme. A section with one office is one step, "Section
 * 15 · UN-Habitat" (the budget browser shows such a section as its
 * office, canonicalLevel). The path comes from the unit's own section
 * only: a Section 23 component of UN-Habitat is Part V › Section 23 ›
 * UN-Habitat, never the office in Section 15. Each step opens its level;
 * the last is the panel itself (`current`), plain: on a subprogramme
 * panel "Subprogramme 1" (the title names it); on a result panel the
 * subprogramme by name, in full, then the result (`current.result`,
 * resultStep: "Result 2"). */
export function budgetPath(
  unit: Pick<
    ProgrammeUnit,
    "key" | "entity" | "section" | "part" | "subprogrammeId" | "number" | "name"
  >,
  section: BudgetSectionNode,
  current: "programme" | { result: string },
): TrailStep[] {
  if (unit.section?.id !== section.id)
    throw new Error(
      `Programme unit ${unit.key} is not in budget section ${section.number}`,
    );
  const office = section.offices.find(
    (entry) => entry.entity.id === unit.entity.id,
  );
  if (!office)
    throw new Error(
      `No office ${unit.entity.id} in budget section ${section.number}`,
    );
  const unitLevel: BudgetLevel | null =
    current === "programme" && !unit.subprogrammeId
      ? null
      : { kind: "unit", key: unit.key };
  // The office opens its own panel where it runs subprogrammes in this
  // section; an office without them is its own programme unit.
  // (model.ts hasOfficeLevel; not imported: model.ts imports this file.)
  const officeLevel: BudgetLevel | null = office.units.some(
    (entry) => entry.subprogrammeId,
  )
    ? { kind: "office", section: section.id, entity: unit.entity.id }
    : unitLevel;
  const steps: TrailStep[] = [partStep(section)];
  const name = entityLabel(unit.entity);
  if (section.offices.length === 1)
    steps.push({
      label: `Section ${section.number} · ${name}`,
      title: `Section ${section.number}: ${section.name}; ${unit.entity.name}`,
      level: officeLevel,
    });
  else
    steps.push(sectionStep(section, { kind: "section", id: section.id }), {
      label: name,
      title: unit.entity.name,
      level: officeLevel,
    });
  const number = subprogrammeLabel(unit);
  // The current panel is the last step, never a link (owner, 21 Dec
  // 2026: a programme and its result must not end in the same path).
  if (number)
    steps.push(
      current === "programme"
        ? { label: number, title: unit.name, level: null }
        : { label: unit.name, title: number, level: unitLevel, full: true },
    );
  if (current !== "programme")
    steps.push({ label: current.result, level: null });
  return steps;
}

/** The path of a peacekeeping mission or of a result of it (version
 * "With peacekeeping"): its own budget, not a section of the programme
 * budget. "Peacekeeping budget" has no panel, so it is plain text. */
export function missionPath(
  unit: Pick<ProgrammeUnit, "key" | "entity">,
  current: "mission" | { result: string },
): TrailStep[] {
  const mission = { label: entityLabel(unit.entity), title: unit.entity.name };
  return [
    { label: "Peacekeeping budget", level: null },
    ...(current === "mission"
      ? [{ ...mission, level: null }]
      : [
          { ...mission, level: { kind: "unit" as const, key: unit.key } },
          { label: current.result, level: null },
        ]),
  ];
}

/** The last step of a result's path: its printed number ("Result 2"),
 * else what the budget prints it under (a 2025 result without a number:
 * "Performance in 2025"; a plan: "Planned result"). */
export function resultStep(
  result: { reference: { label?: string }; kind?: "performance" | "planned" },
  edition: number,
) {
  const year = edition - 2;
  const { label } = result.reference;
  // A 2025 result can share its printed number with a plan of the same
  // subprogramme (ODA 1: both "Result 1"): the year tells them apart.
  if (result.kind === "performance")
    return label ? `${label} (${year})` : `Performance in ${year}`;
  return label ?? "Planned result";
}

/** The budget path of an office panel or a section panel: Part ›
 * Section, the section a link where it has a panel of its own (several
 * offices) and the panel is not that section (`current`); for a section
 * with one office, Part › Section · Office (that panel). An office panel
 * adds its own step (BudgetPanel). */
export function sectionPath(
  section: BudgetSectionNode,
  current: "office" | "section",
): TrailStep[] {
  // One office: the step its programmes and results show, "Section 15 ·
  // UN-Habitat" (the section is this panel).
  if (section.offices.length === 1) {
    const { entity } = section.offices[0];
    return [
      partStep(section),
      {
        label: `Section ${section.number} · ${entityLabel(entity)}`,
        title: `Section ${section.number}: ${section.name}; ${entity.name}`,
        level: null,
      },
    ];
  }
  if (current === "section")
    return [partStep(section), sectionStep(section, null)];
  return [
    partStep(section),
    sectionStep(section, { kind: "section", id: section.id }),
  ];
}

function partStep(section: BudgetSectionNode): TrailStep {
  return {
    label: `Part ${section.part.number}`,
    title: section.part.title,
    level: { kind: "budget", part: section.part.number },
  };
}

function sectionStep(
  section: BudgetSectionNode,
  level: BudgetLevel | null,
): TrailStep {
  return {
    label: `Section ${section.number}`,
    title: section.name,
    level,
  };
}

/** The programme an office panel was opened from, when it was opened
 * from one of its programmes or their results (the office step of their
 * budget path, or "Who runs it?"): `below`, the level under the office
 * on the panel path, is that programme or one of its results, of the
 * office's `units`. null: opened from the budget browser or a link; the
 * panel then shows in the budget grey. */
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

/** The level a panel shows for `level`: a budget section with one office
 * is that office (its office panel, or, for an office without
 * subprogrammes, its programme unit), so a link to the section (an old
 * ?section= link, the search index, a row of the budget browser) opens
 * the one panel of both (owner, 21 Dec 2026). Every other level as it
 * is. Throws for an unknown section, and for a one-office section whose
 * office has no subprogrammes and more than one unit. */
export function canonicalLevel(
  level: BudgetLevel,
  sections: ReadonlyMap<string, BudgetSectionNode>,
): BudgetLevel {
  if (level.kind !== "section") return level;
  const section = sections.get(level.id);
  if (!section) throw new Error(`Unknown budget section ${level.id}`);
  if (section.offices.length !== 1) return level;
  const [office] = section.offices;
  if (office.units.some((unit) => unit.subprogrammeId))
    return { kind: "office", section: section.id, entity: office.entity.id };
  if (office.units.length !== 1)
    throw new Error(
      `Budget section ${section.number}: office ${office.entity.id} has ${office.units.length} units and no subprogrammes`,
    );
  return { kind: "unit", key: office.units[0].key };
}
