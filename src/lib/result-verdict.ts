import type { BudgetResult } from "./programme-budget";
import { resultAchievement, resultHighlight } from "./result-highlight";
import { targetProgress, type TargetProgress } from "./target-progress";
import { targetVerdict } from "./target-verdict";

const noteKinds: Record<string, (figure: string, paragraph: string) => string> =
  {
    source_inconsistency: (figure, paragraph) =>
      `${figure} and para. ${paragraph} print different values; both are shown as printed.`,
  };

/** The verdict fields of a result row (ExplorerResult):
 * - `progress`: the budget's own verdict on the planned target, read
 *   from the narrative, for a result achieved in the reported year (D1,
 *   D4): kind, label, printed figures and, where the guards allow it, the
 *   target bar (src/lib/target-progress.ts);
 * - `sourceNote`: a short site line where a reviewed source note says that
 *   the budget's chart and text disagree, so the card does not show the
 *   two side by side with no word (Figure 17.II). A note of an unknown
 *   kind stops the build. */
export function resultVerdict(
  result: BudgetResult,
  edition: number,
): { sourceNote?: string; progress?: TargetProgress } {
  const notes = (result.sourceNotes ?? []).map((note) => {
    const line = noteKinds[note.kind];
    if (!line) throw new Error(`Unknown source note kind ${note.kind}`);
    return line(note.figure, note.paragraph);
  });
  const sourceNote = notes.length ? { sourceNote: notes.join(" ") } : {};
  if (!resultAchievement(result, edition)) return sourceNote;
  const verdict = targetVerdict(result.narrative);
  if (!verdict) return sourceNote;
  // The key figure does not depend on the part (performance or planned);
  // only a figure can give the bar.
  const progress = targetProgress(
    result,
    resultHighlight(result, "performance", edition),
    edition,
  );
  if (!progress) throw new Error(`No progress for a verdict: ${result.title}`);
  return { progress, ...sourceNote };
}
