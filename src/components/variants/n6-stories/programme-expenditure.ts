import type { Money } from "../shared/money/money";
import type { ProgrammeUnit } from "../shared/units";

/**
 * The expenditure fact of a programme panel: its own figure; for an
 * office without subprogrammes (the office is the programme) else the
 * WHOLE office (all budget lines, all funding sources), said as such (E5).
 * A subprogramme without a figure of its own shows none: the office panel
 * shows the office figure (owner, 18 Dec 2026).
 */
export function programmeExpenditure(
  unit: Pick<ProgrammeUnit, "subprogrammeId">,
  own: Money | null,
  whole: Money | null,
): { money: Money; forOffice: boolean } | null {
  if (own) return { money: own, forOffice: false };
  if (unit.subprogrammeId || !whole) return null;
  return { money: whole, forOffice: true };
}
