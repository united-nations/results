"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { ProgrammeUnit } from "../shared/units";

/** Opens the view's one result panel. `leave` runs when the reader leaves
 * the result for a budget level (the trail), to close the panel the result
 * was opened from. */
export type OpenResult = (
  result: ExplorerResult,
  opener: HTMLElement | null,
  leave?: () => void,
) => void;

const ResultOpener = createContext<OpenResult | null>(null);

/** The view gives the opener; a chapter wraps its part with `leave` (its
 * own panel closes when the reader follows the budget path). */
export function ResultNavProvider({
  open,
  leave,
  children,
}: {
  open?: OpenResult;
  leave?: () => void;
  children: ReactNode;
}) {
  const parent = useContext(ResultOpener);
  const value = useMemo<OpenResult>(() => {
    const base = open ?? parent;
    if (!base) throw new Error("ResultNavProvider needs an opener");
    if (!leave) return base;
    return (result, opener, outer) =>
      base(result, opener, () => {
        leave();
        outer?.();
      });
  }, [open, parent, leave]);
  return <ResultOpener value={value}>{children}</ResultOpener>;
}

/** For a ResultCard's `onOpen`: opens the view's result panel, with the
 * focused element (the card) as the opener. */
export function useOpenResult() {
  const open = useContext(ResultOpener);
  if (!open) throw new Error("useOpenResult outside ResultNavProvider");
  return (result: ExplorerResult) =>
    open(
      result,
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null,
    );
}

/** Every programme unit of the view (all chapters), for the office level
 * of a unit (officeLevelFor): an area drawer must see the office's units
 * in other areas too. The view provides it; a drawer outside it fails. */
const AllUnits = createContext<readonly ProgrammeUnit[] | null>(null);

export function AllUnitsProvider({
  units,
  children,
}: {
  units: readonly ProgrammeUnit[];
  children: ReactNode;
}) {
  return <AllUnits.Provider value={units}>{children}</AllUnits.Provider>;
}

export function useAllUnits() {
  const units = useContext(AllUnits);
  if (!units) throw new Error("useAllUnits needs an AllUnitsProvider");
  return units;
}

/** Opens a programme unit in the view's one panel stack (?programme=, a
 * history entry), so tiles and lists never mount a panel of their own. The
 * view provides it. */
export type OpenUnit = (
  unit: ProgrammeUnit,
  opener: HTMLElement | null,
) => void;
const UnitOpener = createContext<OpenUnit | null>(null);

/** Shows all results of one area of work on the page: sets the area as
 * the sentence's topic (`?about=`, a history entry), as the area pill does
 * ("See all"). The view provides it. */
export type ShowArea = (storyId: string) => void;
const AreaShower = createContext<ShowArea | null>(null);

export function PanelNavProvider({
  openUnit,
  showArea,
  children,
}: {
  openUnit: OpenUnit;
  showArea: ShowArea;
  children: ReactNode;
}) {
  return (
    <UnitOpener value={openUnit}>
      <AreaShower value={showArea}>{children}</AreaShower>
    </UnitOpener>
  );
}

export function useOpenUnit() {
  const open = useContext(UnitOpener);
  if (!open) throw new Error("useOpenUnit needs a PanelNavProvider");
  return open;
}

export function useShowArea() {
  const show = useContext(AreaShower);
  if (!show) throw new Error("useShowArea needs a PanelNavProvider");
  return show;
}
