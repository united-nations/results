"use client";

import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProgrammeUnit } from "../shared/units";
import { entityLabel } from "../shared/units";
import { unitDisplayName } from "./model";
import styles from "./stories.module.css";

export type TileUnit = {
  unit: ProgrammeUnit;
  /** Results shown in this chapter. */
  count: number;
};

/** Programme cards open the programme panel with its results (the view's
 * panel, useOpenUnit). No money:
 * the page is about the programmes and their results (owner, 18 Dec
 * 2026). A name that more than one office uses in the area (such as
 * "Human resources management" in Geneva, Nairobi and Vienna) gets its
 * office above it. */
export function ProgrammeTiles({
  units,
  all = units,
  showCounts = true,
  onOpen,
}: {
  units: TileUnit[];
  /** All tiles of the area, also those not shown yet (for repeated
   * names). */
  all?: TileUnit[];
  /** False until the sentence filter is ready (no count flash). */
  showCounts?: boolean;
  onOpen: (unit: ProgrammeUnit, opener: HTMLElement) => void;
}) {
  const names = Map.groupBy(all, ({ unit }) => unitDisplayName(unit));
  return (
    <ul
      data-programme-tiles
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      {units.map(({ unit, count }) => {
        const name = unitDisplayName(unit);
        const office =
          (names.get(name)?.length ?? 0) > 1 ? entityLabel(unit.entity) : null;
        return (
          <li key={unit.key}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={(event) => onOpen(unit, event.currentTarget)}
              aria-label={[
                office,
                name,
                `${count} ${count === 1 ? "result" : "results"}`,
              ]
                .filter(Boolean)
                .join(", ")}
              className={cn(styles.lift, styles.programmeCard)}
            >
              <span title={unit.name}>
                {office && (
                  <span className="block text-sm font-normal text-white/80">
                    {office}
                  </span>
                )}
                {name}
              </span>
              <span className={styles.programmeAction}>
                {count === 1
                  ? "See result"
                  : showCounts
                    ? `See ${count.toLocaleString("en")} results`
                    : "See results"}
                <ArrowRight aria-hidden size={18} />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
