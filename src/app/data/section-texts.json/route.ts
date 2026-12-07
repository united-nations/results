import { budgetSectionTexts } from "@/lib/programme-budget";

export const dynamic = "force-static";

/** Texts of whole budget sections that no office owns (the strategy and
 * the objective note of A/81/6 (Sect. 23)). The budget-section panel
 * loads it on demand. */
export function GET() {
  return Response.json(budgetSectionTexts);
}
