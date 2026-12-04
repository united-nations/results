import type { BudgetLevel } from "./model";

/** Query keys of the page-level panel: `?result=<id>` for a result,
 * `?programme=<unitKey>` for a programme in the budget panel. Written with
 * replace (no history entry), like `?org=` and `?country=` elsewhere on
 * the site. */
export const panelParamKeys = ["result", "programme"] as const;

type PanelLevel = Extract<BudgetLevel, { kind: "result" } | { kind: "unit" }>;

/** The panel the URL names, or null. With both keys, the result wins (it
 * is the panel on top). Ids are not checked here: the view fails loudly on
 * an unknown one. */
export function panelFromSearch(search: string): PanelLevel | null {
  const params = new URLSearchParams(search);
  const id = params.get("result");
  if (id) return { kind: "result", id };
  const key = params.get("programme");
  return key ? { kind: "unit", key } : null;
}

/** The URL patch (for updateUrlParams) for the panel on top, or for no
 * panel: every panel key it does not set is removed. */
export function panelPatch(
  level: BudgetLevel | undefined,
): Record<(typeof panelParamKeys)[number], string | null> {
  return {
    result: level?.kind === "result" ? level.id : null,
    programme: level?.kind === "unit" ? level.key : null,
  };
}
