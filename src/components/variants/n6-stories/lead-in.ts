import type { BudgetTextBlock } from "@/lib/budget-text";

/** A paragraph that ends in ":" and so introduces the list after it (F8).
 * Shared by the server loader and the panel; no data imports here. */
export function leadIn(block: BudgetTextBlock | undefined) {
  return block?.kind === "paragraph" && block.text.trimEnd().endsWith(":");
}
