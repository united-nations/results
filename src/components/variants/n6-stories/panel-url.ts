import type { BudgetLevel } from "./model";

/** Query keys of the page-level panel: `?result=<id>` for a result,
 * `?programme=<unitKey>` for a programme, `?office=<section>:<office>`
 * for an office ("3:dppa"), `?section=<number>` for a budget section
 * ("3", "29A") and `?budget=1` for the budget browser ("By budget
 * section"; the page lead links to it). Written with replace (no history
 * entry), like `?org=` and `?country=` elsewhere on the site. */
export const panelParamKeys = [
  "result",
  "programme",
  "office",
  "section",
  "budget",
] as const;

type PanelLevel = Extract<
  BudgetLevel,
  | { kind: "result" }
  | { kind: "unit" }
  | { kind: "office" }
  | { kind: "section" }
  | { kind: "budget" }
>;

const sectionPrefix = "section:";

/** The panel the URL names, or null. With several keys, the deepest level
 * wins (result, then programme, office, section, budget: the panel on
 * top). `?budget=` with any value but empty opens the browser. Ids
 * are not checked here: the view fails loudly on an unknown one; a
 * malformed office value (no "<section>:<office>") throws. */
export function panelFromSearch(search: string): PanelLevel | null {
  const params = new URLSearchParams(search);
  const id = params.get("result");
  if (id) return { kind: "result", id };
  const key = params.get("programme");
  if (key) return { kind: "unit", key };
  const office = params.get("office");
  if (office) {
    const at = office.indexOf(":");
    if (at <= 0 || at === office.length - 1)
      throw new Error(
        `?office= needs "<section>:<office>" (e.g. "3:dppa"), not "${office}"`,
      );
    return {
      kind: "office",
      section: `${sectionPrefix}${office.slice(0, at)}`,
      entity: office.slice(at + 1),
    };
  }
  const section = params.get("section");
  if (section) return { kind: "section", id: `${sectionPrefix}${section}` };
  return params.get("budget") ? { kind: "budget" } : null;
}

/** "section:3" → "3". */
function sectionNumber(id: string) {
  if (!id.startsWith(sectionPrefix))
    throw new Error(`Not a budget section id: ${id}`);
  return id.slice(sectionPrefix.length);
}

/** The URL patch (for updateUrlParams) for the panel on top, or for no
 * panel: every panel key it does not set is removed. */
export function panelPatch(
  level: BudgetLevel | undefined,
): Record<(typeof panelParamKeys)[number], string | null> {
  return {
    result: level?.kind === "result" ? level.id : null,
    programme: level?.kind === "unit" ? level.key : null,
    office:
      level?.kind === "office"
        ? `${sectionNumber(level.section)}:${level.entity}`
        : null,
    section: level?.kind === "section" ? sectionNumber(level.id) : null,
    // A part of the browser (`part`) is not kept: the link opens the top.
    budget: level?.kind === "budget" ? "1" : null,
  };
}

/** The link to the panel of `level` on the Results page (for "Copy link"
 * where the page does not write the panel key into its own URL). */
export function panelHref(level: BudgetLevel): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(panelPatch(level)))
    if (value !== null) params.set(key, value);
  return `/secretariat/results/?${params}`;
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
 * already on top; close the panel when the URL names none. A part of the
 * budget browser counts as the browser (the key does not keep the part). */
export function panelOnPopstate(
  search: string,
  top: BudgetLevel | undefined,
): PanelSync {
  const level = panelFromSearch(search);
  if (level)
    return top &&
      (sameLevel(top, level) ||
        (top.kind === "budget" && level.kind === "budget"))
      ? { action: "keep" }
      : { action: "open", level };
  return top ? { action: "close" } : { action: "keep" };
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
