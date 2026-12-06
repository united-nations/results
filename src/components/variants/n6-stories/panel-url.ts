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

function sameLevel(a: BudgetLevel, b: BudgetLevel) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export type PanelSync =
  | { action: "keep" }
  | { action: "close" }
  | { action: "open"; level: PanelLevel };

/** What Back/Forward (popstate) does to the panels, so the screen matches
 * the URL: open the panel the URL names (as a new stack) unless it is
 * already on top; close a result or programme panel the URL no longer
 * names; keep anything else (budget and section levels have no key). */
export function panelOnPopstate(
  search: string,
  top: BudgetLevel | undefined,
): PanelSync {
  const level = panelFromSearch(search);
  if (level)
    return top && sameLevel(top, level)
      ? { action: "keep" }
      : { action: "open", level };
  return top?.kind === "result" || top?.kind === "unit"
    ? { action: "close" }
    : { action: "keep" };
}

/** Id of the element that gets focus when a panel opened from the URL
 * (no opener) closes: the heading of the chapter of its priority area,
 * else the main content. */
export function fallbackFocusId(
  priority: string | null | undefined,
  chapters: readonly { id: string; name: string }[],
) {
  const chapter = priority
    ? chapters.find((entry) => entry.name === priority)
    : undefined;
  return chapter ? `${chapter.id}-heading` : "main-content";
}
