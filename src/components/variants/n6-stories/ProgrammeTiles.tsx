"use client";

import {
  MoneyFigure,
  formatMoneyOn,
  moneyWords,
  type Money,
} from "../shared/money";
import { cn } from "@/lib/utils";
import type { ProgrammeUnit } from "../shared/units";
import {
  isTechnicalCooperation,
  technicalCooperationLabel,
  unitDisplayName,
  type OfficeRest,
  type RestRow,
} from "./model";
import styles from "./stories.module.css";

export type TileUnit = {
  unit: ProgrammeUnit;
  /** Results shown in this chapter (after the filters). */
  count: number;
  /** 2025 expenditure of the programme (shared money rule); null when it
   * is reported only for the office as a whole. */
  money: Money | null;
  /** Without its own figure: what is reported instead, in the shared
   * words (whole office, whole budget section, or no reported spending). */
  noMoney: string;
  /** For an office's own tile beside its programmes: the part not split
   * by programme (so the tiles add up; never the whole office again). */
  rest?: OfficeRest | null;
};

function MoneyLine({
  money,
  note,
  year,
}: {
  money: Money;
  note?: string[];
  year: number;
}) {
  return (
    <span className="tabular-nums">
      <MoneyFigure
        money={money}
        className="font-semibold text-foreground"
        secondaryClassName="text-[0.85em]"
      />{" "}
      <span className="text-foreground/65">
        {note?.length ? note.join(", ") : `in ${year}`}
      </span>
    </span>
  );
}

/** Compact programme tiles in the area tint: the programme name first, then
 * its 2025 money and, small, its number of results. */
export function ProgrammeTiles({
  units,
  year,
  showCounts = true,
  phoneLimit,
  extra = [],
  onOpen,
}: {
  /** Office money not split by programme, one tile each (officeRests). */
  extra?: RestRow[];
  /** Tiles shown on phones; the others are hidden below 640px. */
  phoneLimit?: number;
  units: TileUnit[];
  /** False until the sentence filter is ready (no count flash). */
  showCounts?: boolean;
  year: number;
  onOpen: (unit: ProgrammeUnit, opener: HTMLElement) => void;
}) {
  return (
    <ul
      data-programme-tiles
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
    >
      {units.map(({ unit, count, money, noMoney, rest }, index) => (
        <li
          key={unit.key}
          className={
            phoneLimit !== undefined && index >= phoneLimit
              ? "max-sm:hidden"
              : undefined
          }
        >
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={(event) => onOpen(unit, event.currentTarget)}
            aria-label={[
              unitDisplayName(unit),
              money
                ? `${formatMoneyOn(money)} ${moneyWords("all", year)}${isTechnicalCooperation(unit) ? `, ${technicalCooperationLabel.short}` : ""}`
                : rest
                  ? `${formatMoneyOn(rest.money)}, ${rest.note.join(", ")}`
                  : noMoney,
              `${count} ${count === 1 ? "result" : "results"}`,
            ].join(", ")}
            className={cn(
              styles.lift,
              styles.programmeTile,
              "flex size-full flex-col rounded-2xl px-5 pt-5 pb-4 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            )}
          >
            <span
              className="text-base leading-snug font-semibold text-pretty text-foreground"
              title={unit.name}
            >
              {unitDisplayName(unit)}
            </span>
            <span className="mt-auto flex items-baseline gap-x-3 gap-y-1 pt-3 text-sm">
              {money ? (
                <MoneyLine
                  money={money}
                  note={
                    // Section 23: the office's technical cooperation line,
                    // not the office's own section.
                    isTechnicalCooperation(unit)
                      ? [`in ${year}`, technicalCooperationLabel.short]
                      : undefined
                  }
                  year={year}
                />
              ) : rest ? (
                <MoneyLine money={rest.money} note={rest.note} year={year} />
              ) : (
                <span className="text-foreground/65">{noMoney}</span>
              )}
              {showCounts && (
                <span className="ms-auto text-xs whitespace-nowrap text-foreground/65 tabular-nums">
                  {count} {count === 1 ? "result" : "results"}
                </span>
              )}
            </span>
          </button>
        </li>
      ))}
      {extra.map((row) => {
        // The results of the programmes that share this money (S9).
        const count = units
          .filter((tile) => row.units.includes(tile.unit.key))
          .reduce((sum, tile) => sum + tile.count, 0);
        return (
          <li key={row.key}>
            <div
              className={cn(
                styles.programmeTile,
                "flex size-full flex-col rounded-2xl px-5 pt-5 pb-4",
              )}
            >
              <span className="text-base leading-snug font-semibold text-pretty text-foreground/80">
                {row.label}
              </span>
              <span className="mt-auto flex items-baseline gap-x-3 gap-y-1 pt-3 text-sm">
                <MoneyLine
                  money={row.money}
                  note={row.note.slice(1)}
                  year={year}
                />
                {showCounts && count > 0 && (
                  <span className="ms-auto text-xs whitespace-nowrap text-foreground/65 tabular-nums">
                    {count} {count === 1 ? "result" : "results"}
                  </span>
                )}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
