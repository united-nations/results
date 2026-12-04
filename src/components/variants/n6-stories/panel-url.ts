import type { BudgetLevel } from "./model";

/** Query keys of the page-level panel. Written with replace (no history
 * entry), like `?org=` and `?country=` elsewhere on the site. */
export const panelParamKeys = ["result"] as const;

/** The panel the URL names, e.g. `?result=<id>`, or null. The id is not
 * checked here: the view fails loudly on an unknown one. */
export function panelFromSearch(
  search: string,
): Extract<BudgetLevel, { kind: "result" }> | null {
  const id = new URLSearchParams(search).get("result");
  return id ? { kind: "result", id } : null;
}

/** The URL patch (for updateUrlParams) for the panel on top, or for no
 * panel: every panel key it does not set is removed. */
export function panelPatch(
  level: BudgetLevel | undefined,
): Record<(typeof panelParamKeys)[number], string | null> {
  return { result: level?.kind === "result" ? level.id : null };
}
