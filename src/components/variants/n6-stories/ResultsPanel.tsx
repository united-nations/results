"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { VariantProps } from "../types";
import type { ProgrammeUnit } from "../shared/units";
import { ActionPill } from "@/components/look";
import { Drawer } from "./Drawer";
import { tint, unitDisplayName, type Story } from "./model";
import { ResultCard, achievedFirst } from "../shared/card";

const pageSize = 8;

/** All results of a chapter (or those that pass the filters), grouped by
 * the programme that reports them. */
export function ResultsPanel({
  story,
  open,
  results,
  units,
  forWhom,
  onClose,
  onUnit,
  returnFocus,
  edition,
  context,
}: {
  story: Story;
  open: boolean;
  results: ExplorerResult[];
  units: ProgrammeUnit[];
  forWhom: string | null;
  onClose: () => void;
  onUnit: (unit: ProgrammeUnit) => void;
  returnFocus?: HTMLElement | null;
} & Pick<VariantProps, "edition" | "context">) {
  const ids = new Set(results.map((result) => result.id));
  const groups = units
    .map((unit) => ({
      unit,
      results: achievedFirst(
        unit.results.filter((result) => ids.has(result.id)),
      ),
    }))
    .filter((group) => group.results.length);
  const [shown, setShown] = useState(pageSize);
  const remaining = groups.length - shown;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      returnFocus={returnFocus}
      eyebrow={`Chapter ${String(story.number).padStart(2, "0")}`}
      title={story.title}
      color={story.color}
      photo={story.photo}
      subtitle={
        <p>
          {results.length} {results.length === 1 ? "result" : "results"}
          {forWhom ? ` for ${forWhom}` : ""} from {groups.length}{" "}
          {groups.length === 1 ? "programme" : "programmes"}
        </p>
      }
    >
      <div className="space-y-10">
        {groups.slice(0, shown).map(({ unit, results: unitResults }) => (
          <section key={unit.key} aria-label={unitDisplayName(unit)}>
            <button
              type="button"
              onClick={() => onUnit(unit)}
              className="group flex w-full items-center gap-3 rounded-full py-1 pe-3 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span
                className="inline-flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-xs font-semibold tabular-nums"
                style={{ background: tint(story.color, 18) }}
              >
                {unitResults.length}
              </span>
              <span className="min-w-0 flex-1 truncate text-base font-semibold group-hover:text-un-blue-text">
                {unitDisplayName(unit)}
              </span>
              <span className="hidden text-sm text-un-blue-text group-hover:underline sm:inline">
                About this programme
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-4 shrink-0 text-un-blue-text"
              />
            </button>
            <ul className="mt-3 grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              {unitResults.map((result) => (
                <li key={result.id}>
                  <ResultCard
                    result={result}
                    context={context}
                    edition={edition}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
        {remaining > 0 && (
          <ActionPill
            className="mx-auto flex w-fit"
            onClick={() => setShown((count) => count + pageSize)}
          >
            Show {Math.min(pageSize, remaining)} more programmes ({remaining}{" "}
            left)
          </ActionPill>
        )}
      </div>
    </Drawer>
  );
}
