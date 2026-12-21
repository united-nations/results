import type { BudgetResultReference } from "./budget-result-index";
import type { ResultAchievement, ResultHighlight } from "./result-highlight";
import type { ResultThumbnailData } from "./result-thumbnail";
import type { ResolvedContribution } from "./result-contributions";
import type { TargetProgress } from "./target-progress";
import type { PeacekeepingResultInfo } from "./peacekeeping";

export type ExplorerResult = {
  id: string;
  reference: BudgetResultReference;
  title: string;
  organization: string;
  component?: string;
  programme?: { id: string; name: string };
  budgetSection?: {
    id: string;
    number: string;
    name: string;
    programme?: { number: number; title: string } | null;
  };
  budgetPart?: { number: string; title: string; order: number };
  priority: string;
  /** "performance": achieved in the last reported year; "planned": planned. */
  kind?: "performance" | "planned";
  beneficiaries: string[];
  groupColor?: string;
  thumbnail?: ResultThumbnailData;
  /** The one real figure or statement a result card shows. */
  highlight?: ResultHighlight;
  /** Evidence of an achievement in the reported year (2025); absent for
   * results that are new for the budget year. */
  achievement?: ResultAchievement;
  /** Section 23 only: the results of the implementing office's own
   * section that this result contributes to (printed cross-references). */
  contributesTo?: ResolvedContribution[];
  /** The office that does the work, as printed, where it is not the
   * budget unit (Section 23 components; programme-budget.ts). */
  implementingEntity?: string;
  /** The budget's own verdict on the planned target (D4), read from the
   * result narrative ("met the planned target"): its kind and label, the
   * printed planned and actual values where they can be read safely and,
   * where the guards allow it, the target bar (2025 actual against the
   * 2025 planned target; src/lib/target-progress.ts). Only for results
   * achieved in 2025. */
  progress?: TargetProgress;
  /** A short site line for the card where the budget's chart and text
   * disagree (reviewed source note, e.g. Figure 17.II); the side panel
   * gives the full note with its pages. */
  sourceNote?: string;
  /** Editorial rank in its priority area (1 = first;
   * data/featured-results-2027.json); absent: not ranked. Orders cards only
   * where nothing else does (src/lib/editorial-order.ts). */
  editorialRank?: number;
  locations: string[] | "global" | null;
  /** A peacekeeping result (version "With peacekeeping", preview only):
   * an expected accomplishment of a mission's budget report, not a
   * programme budget record. */
  peacekeeping?: PeacekeepingResultInfo;
  budgetKeys: string[];
  searchText: string;
};
export type FilterDimension =
  "priority" | "beneficiary" | "location" | "budget";
export type ExplorerOption = {
  value: string;
  label: string;
  parent?: string;
  treeLabel?: string;
};
export type ExplorerOptions = Record<FilterDimension, ExplorerOption[]>;
export const unclassified = "__unclassified";
export const globalLocation = "__global";
