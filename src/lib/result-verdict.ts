import type { BudgetResult } from "./programme-budget";
import { resultAchievement } from "./result-highlight";
import { targetVerdict } from "./target-verdict";

const noteKinds: Record<string, (figure: string, paragraph: string) => string> =
  {
    source_inconsistency: (figure, paragraph) =>
      `${figure} and para. ${paragraph} print different values; both are shown as printed.`,
  };

/** The verdict fields of a result row (ExplorerResult):
 * - `verdict`: the budget's own phrase on the planned target, quoted from
 *   the narrative, for a result achieved in the reported year (D1, D4);
 * - `sourceNote`: a short site line where a reviewed source note says that
 *   the budget's chart and text disagree, so the card does not show the
 *   two side by side with no word (Figure 17.II). A note of an unknown
 *   kind stops the build. */
export function resultVerdict(
  result: BudgetResult,
  edition: number,
): { verdict?: string; sourceNote?: string } {
  const notes = (result.sourceNotes ?? []).map((note) => {
    const line = noteKinds[note.kind];
    if (!line) throw new Error(`Unknown source note kind ${note.kind}`);
    return line(note.figure, note.paragraph);
  });
  const sourceNote = notes.length ? { sourceNote: notes.join(" ") } : {};
  if (!resultAchievement(result, edition)) return sourceNote;
  const verdict = targetVerdict(result.narrative);
  return verdict ? { verdict: verdict.quote, ...sourceNote } : sourceNote;
}
