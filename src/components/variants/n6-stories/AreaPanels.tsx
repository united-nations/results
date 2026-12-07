"use client";

import { useCallback, useMemo, useState } from "react";
import type { ExplorerResult } from "@/lib/result-explorer";
import type { VariantProps } from "../types";
import type { ProgrammeUnit } from "../shared/units";
import {
  mentionsPeacekeeping,
  noOwnMoneyTexts,
  sectionShareBase,
  storyMoney,
  type BudgetLevel,
  type Story,
} from "./model";
import { Trail, unitTrail } from "./BudgetPanel";
import { ResultNavProvider } from "./ResultNav";
import { ProgrammePanel } from "./ProgrammePanel";
import { ResultsPanel } from "./ResultsPanel";

type Shared = Pick<VariantProps, "edition" | "budget" | "mandates" | "context">;

/** The drawer of one area that is open: all its results, or one programme. */
export type AreaPanel =
  | { kind: "results"; opener: HTMLElement }
  | {
      kind: "programme";
      unit: ProgrammeUnit;
      opener: HTMLElement;
      /** Opened from the list of results: offer "Back". */
      fromResults: boolean;
    };

/** Money of an area by the shared rule (as in the Zoom map): programmes
 * carry their own share, offices their whole budget line; never a single
 * result. The chapter tiles and the programme drawer use it. */
export function useAreaMoney(budget: VariantProps["budget"], story: Story) {
  const money = useMemo(() => storyMoney(budget, story), [budget, story]);
  const noMoney = useMemo(
    () => noOwnMoneyTexts(budget, story),
    [budget, story],
  );
  return { money, noMoney };
}

/** The drawers of one area, for its chapter (browse) and for its group in
 * the result list (filter or search): "See all" opens the results, a
 * programme row or tile opens that programme. One copy for both. */
export function AreaPanels({
  story,
  panel,
  onPanel,
  results,
  units,
  filtered,
  forWhom,
  query,
  onBudget,
  edition,
  budget,
  mandates,
  context,
}: {
  story: Story;
  panel: AreaPanel | null;
  onPanel: (panel: AreaPanel | null) => void;
  /** The area's results that the drawers list (all, or the matches). */
  results: ExplorerResult[];
  units: ProgrammeUnit[];
  /** True when `results` are the matches of a filter or search. */
  filtered: boolean;
  /** The chosen "for" group, as the sentence says it; null: none. */
  forWhom: string | null;
  query: string;
  /** Opens the budget browser at a level (from a programme's path). */
  onBudget: (level: BudgetLevel, opener: HTMLElement | null) => void;
} & Shared) {
  // "See all" gets focus back on close; not while a programme takes over.
  const [resultsOpener, setResultsOpener] = useState<HTMLElement | null>(null);
  if (panel?.kind === "results" && panel.opener !== resultsOpener)
    setResultsOpener(panel.opener);
  // Following the budget path from a result closes this area's drawer.
  const leave = useCallback(() => onPanel(null), [onPanel]);
  const matchedOf = (unit: ProgrammeUnit) => {
    if (!filtered) return null;
    const ids = new Set(results.map((result) => result.id));
    return unit.results.filter((result) => ids.has(result.id));
  };
  return (
    <ResultNavProvider leave={leave}>
      <ResultsPanel
        story={story}
        open={panel?.kind === "results"}
        results={results}
        units={units}
        forWhom={forWhom}
        query={query}
        returnFocus={panel?.kind === "programme" ? null : resultsOpener}
        onClose={() => onPanel(null)}
        onUnit={(unit) =>
          panel &&
          onPanel({
            kind: "programme",
            unit,
            opener: panel.opener,
            fromResults: true,
          })
        }
        edition={edition}
        context={context}
      />
      {panel?.kind === "programme" && (
        <ProgrammeDrawer
          story={story}
          panel={panel}
          onPanel={onPanel}
          matched={matchedOf(panel.unit)}
          query={query}
          onBudget={onBudget}
          edition={edition}
          budget={budget}
          mandates={mandates}
          context={context}
        />
      )}
    </ResultNavProvider>
  );
}

/** One programme of the area. Its money is computed only while it is open
 * (the result list mounts many groups). */
function ProgrammeDrawer({
  story,
  panel,
  onPanel,
  matched,
  query,
  onBudget,
  edition,
  budget,
  mandates,
  context,
}: {
  story: Story;
  panel: Extract<AreaPanel, { kind: "programme" }>;
  onPanel: (panel: AreaPanel | null) => void;
  matched: ExplorerResult[] | null;
  query: string;
  onBudget: (level: BudgetLevel, opener: HTMLElement | null) => void;
} & Shared) {
  const { money, noMoney } = useAreaMoney(budget, story);
  return (
    <ProgrammePanel
      story={story}
      unit={panel.unit}
      matched={matched}
      query={query}
      areaTotal={
        // One base everywhere: the programme's budget section (S8).
        panel.unit.section
          ? sectionShareBase(
              budget,
              panel.unit.section,
              mentionsPeacekeeping(story),
            )
          : null
      }
      unitMoney={money.units.get(panel.unit.key) ?? null}
      office={money.offices.get(panel.unit.entity.id) ?? null}
      noMoney={noMoney.get(panel.unit.key) ?? ""}
      trail={
        <Trail
          steps={unitTrail(panel.unit)}
          onStep={(level) => {
            const opener = panel.opener;
            onPanel(null);
            onBudget(level, opener);
          }}
        />
      }
      returnFocus={panel.opener}
      onBack={
        panel.fromResults
          ? () => onPanel({ kind: "results", opener: panel.opener })
          : undefined
      }
      onClose={() => onPanel(null)}
      edition={edition}
      budget={budget}
      mandates={mandates}
      context={context}
    />
  );
}
