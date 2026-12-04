// Server side only: the readable strategy of each programme unit for the
// budget panels (D4). Wired in ../server-data.ts as "n6-stories".
import { formatBudgetText, type BudgetTextBlock } from "@/lib/budget-text";
import { leadIn } from "./lead-in";
import { budgetEntities, type BudgetContent } from "@/lib/programme-budget";

export type UnitText = {
  /** The first paragraphs of the strategy, as blocks (paragraphs, lists). */
  strategy: BudgetTextBlock[];
  /** True when the strategy goes on in the budget document. */
  more: boolean;
  /** The budget document at the page of this programme. */
  source: string | null;
};

export type StoriesData = {
  /** By programme unit key (`entity:entity` or `entity:subprogramme`). */
  units: Record<string, UnitText>;
};

/** Characters of strategy text sent to the page per unit; the rest is a
 * link to the document (the longest strategies run to 16,000+). */
const strategyBudget = 1500;

function blockLength(block: BudgetTextBlock) {
  return block.kind === "list"
    ? block.items.reduce(
        (sum, item) => sum + item.text.length + item.children.join(" ").length,
        0,
      )
    : block.text.length;
}

/** The sentences of a paragraph that fit the budget (at least one). */
function firstSentences(text: string) {
  const sentences = text.match(/[^.!?]+[.!?]+(?:\s+|$)/g) ?? [text];
  let kept = "";
  for (const sentence of sentences) {
    if (kept && kept.length + sentence.length > strategyBudget) break;
    kept += sentence;
  }
  return kept.trim();
}

function unitText(contents: BudgetContent[]): UnitText | null {
  const paragraphs = [
    ...new Set(contents.flatMap((content) => content.strategy)),
  ].filter((paragraph) => paragraph.trim());
  if (!paragraphs.length) return null;
  const blocks = formatBudgetText(paragraphs);
  const strategy: BudgetTextBlock[] = [];
  let used = 0;
  let cut = false;
  for (const block of blocks) {
    // A list always stays with the lead-in that introduces it (F8).
    if (
      strategy.length &&
      used + blockLength(block) > strategyBudget &&
      !(block.kind === "list" && leadIn(strategy.at(-1)))
    )
      break;
    if (block.kind === "paragraph" && block.text.length > strategyBudget) {
      // One very long paragraph: keep its first sentences.
      strategy.push({ ...block, text: firstSentences(block.text) });
      cut = true;
      break;
    }
    strategy.push(block);
    used += blockLength(block);
  }
  return {
    strategy,
    more: cut || strategy.length < blocks.length,
    source: contents.find((content) => content.strategy.length)?.source ?? null,
  };
}

export function loadData(): StoriesData {
  const units: Record<string, UnitText> = {};
  for (const entity of budgetEntities) {
    const overview = unitText(entity.overview);
    if (overview) units[`${entity.id}:entity`] = overview;
    for (const programme of entity.subprogrammes) {
      const text = unitText(programme.sections);
      if (text) units[`${entity.id}:${programme.id}`] = text;
    }
  }
  return { units };
}
