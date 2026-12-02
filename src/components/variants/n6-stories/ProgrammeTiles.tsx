"use client";

import {
  formatMoneyOn,
  moneyWords,
  officeRestLabel,
  type Money,
} from "../shared/money";
import { cn } from "@/lib/utils";
import type { ProgrammeUnit } from "../shared/units";
import { unitDisplayName } from "./model";
import styles from "./stories.module.css";

export type TileUnit = {
  unit: ProgrammeUnit;
  /** Results shown in this chapter (after the filters). */
  count: number;
  /** 2025 expenditure of the programme (shared money rule); null when it
   * is reported only for the office as a whole. */
  money: Money | null;
};

/** Compact programme tiles in the area tint: the programme name first, then
 * its 2025 money and, small, its number of results. */
export function ProgrammeTiles({
  units,
  year,
  onOpen,
}: {
  units: TileUnit[];
  year: number;
  onOpen: (unit: ProgrammeUnit, opener: HTMLElement) => void;
}) {
  // A count that is the same on every tile tells nothing.
  const sameCount =
    units.length > 1 && units.every(({ count }) => count === units[0].count);
  return (
    <ul
      data-programme-tiles
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      {units.map(({ unit, count, money }) => (
        <li key={unit.key}>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={(event) => onOpen(unit, event.currentTarget)}
            aria-label={[
              unitDisplayName(unit),
              money
                ? `${formatMoneyOn(money)} ${moneyWords("all", year)}`
                : officeRestLabel,
              `${count} ${count === 1 ? "result" : "results"}`,
            ].join(", ")}
            className={cn(
              styles.lift,
              styles.programmeTile,
              "flex size-full flex-col rounded-2xl py-4 ps-5 pe-4 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            )}
          >
            <span
              className="line-clamp-2 text-base leading-snug font-semibold text-foreground"
              title={unit.name}
            >
              {unitDisplayName(unit)}
            </span>
            <span className="mt-auto flex items-baseline gap-x-3 gap-y-1 pt-3 text-sm">
              {money ? (
                <span className="tabular-nums">
                  <span className="font-semibold text-foreground">
                    {formatMoneyOn(money)}
                  </span>{" "}
                  <span className="text-foreground/65">in {year}</span>
                </span>
              ) : (
                <span className="text-foreground/65">
                  Money reported for the office
                </span>
              )}
              {!sameCount && (
                <span className="ms-auto text-xs whitespace-nowrap text-foreground/65 tabular-nums">
                  {count} {count === 1 ? "result" : "results"}
                </span>
              )}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
