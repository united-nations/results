import type { ProgrammeUnit } from "../shared/units";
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
