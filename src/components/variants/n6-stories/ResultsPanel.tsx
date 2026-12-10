"use client";

import { useState } from "react";
import { resultCountText } from "@/lib/result-counts";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { VariantProps } from "../types";
import type { ProgrammeUnit } from "../shared/units";
import { ActionPill } from "@/components/look";
import {
  PanelLink,
  PanelLinks,
  PanelSection,
  PanelSections,
} from "@/components/look/PanelKit";
import { Drawer } from "./Drawer";
import { searchMatch, unitDisplayName, type Story } from "./model";
import { ResultCard, achievementOrder, resultRowCell } from "../shared/card";
import { useOpenResult } from "./ResultNav";
import { rankedFirst, rankingApplies } from "@/lib/editorial-order";

const pageSize = 8;

/** All results of a chapter (or those that pass the filters), grouped by
 * the programme that reports them. */
export function ResultsPanel({
  story,
  open,
  results,
  units,
  forWhom,
  query = "",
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
  /** The free-text search: cards say where a hidden match is (S6). */
  query?: string;
  onClose: () => void;
  onUnit: (unit: ProgrammeUnit) => void;
  returnFocus?: HTMLElement | null;
} & Pick<VariantProps, "edition" | "context">) {
  const openResult = useOpenResult();
  const ids = new Set(results.map((result) => result.id));
  // Ranked results first in each programme, unless a search orders the
  // cards (src/lib/editorial-order.ts).
  const ranked = rankingApplies({ query });
  const groups = units
    .map((unit) => {
      const ordered = achievementOrder(
        unit.results.filter((result) => ids.has(result.id)),
      );
      return { unit, results: ranked ? rankedFirst(ordered) : ordered };
    })
    .filter((group) => group.results.length);
  const [shown, setShown] = useState(pageSize);
  const remaining = groups.length - shown;
  return (
    <Drawer
      open={open}
      onClose={onClose}
      returnFocus={returnFocus}
      title={story.title}
      color={story.color}
      subtitle={
        <p>
          {resultCountText(results.length)}
          {forWhom ? ` for ${forWhom}` : ""} from {groups.length}{" "}
          {groups.length === 1 ? "programme" : "programmes"}
        </p>
      }
    >
      <PanelSections>
        {groups.slice(0, shown).map(({ unit, results: unitResults }) => (
          // One kit section per programme (r11): the name in full (no
          // ellipsis, E10) as the heading, the count as meta, the link to
          // the programme panel as a kit link row.
          <PanelSection
            key={unit.key}
            question={unitDisplayName(unit)}
            hint={resultCountText(unitResults.length)}
          >
            <PanelLinks>
              <PanelLink onClick={() => onUnit(unit)}>
                About this programme
              </PanelLink>
            </PanelLinks>
            <ul className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {unitResults.map((result) => (
                <li key={result.id} className={resultRowCell}>
                  <ResultCard
                    result={result}
                    context={context}
                    edition={edition}
                    onOpen={openResult}
                    showProgramme={false}
                    note={query ? searchMatch(result, query).note : null}
                    query={query}
                  />
                </li>
              ))}
            </ul>
          </PanelSection>
        ))}
        {remaining > 0 && (
          <div>
            <ActionPill
              className="mx-auto flex w-fit"
              onClick={() => setShown((count) => count + pageSize)}
            >
              Show {Math.min(pageSize, remaining)} more programmes ({remaining}{" "}
              left)
            </ActionPill>
          </div>
        )}
      </PanelSections>
    </Drawer>
  );
}
