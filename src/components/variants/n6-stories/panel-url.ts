import type { BudgetLevel } from "./model";

/** Query keys of the page-level panel: `?result=<id>` for a result,
 * `?programme=<unitKey>` for a programme, `?office=<section>:<office>`
 * for an office ("3:dppa"), `?section=<number>` for a budget section
 * ("3", "29A") and `?budget=1` for the budget browser ("By budget
 * section"; the page lead links to it). Each step into a panel is a
 * history entry (panelStep), so browser Back is the panel's Back. */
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

/** The custom history state key: how many panel entries the current
 * history entry is above the page without a panel (0 there). */
export const panelDepthKey = "panelDepth";

/** The panel depth of a history entry: its `panelDepth`; an entry
 * without one (a link, the site search, a reload of an old entry) counts
 * 1 when its URL names a panel, else 0. */
export function panelDepth(state: unknown, search: string): number {
  const value =
    state && typeof state === "object"
      ? (state as Record<string, unknown>)[panelDepthKey]
      : undefined;
  if (typeof value === "number") {
    if (!Number.isInteger(value) || value < 0)
      throw new Error(`Bad ${panelDepthKey} in history state: ${value}`);
    return value;
  }
  return panelFromSearch(search) ? 1 : 0;
}

function isPrefix(short: readonly BudgetLevel[], long: readonly BudgetLevel[]) {
  return (
    short.length <= long.length &&
    short.every((level, index) => sameLevel(level, long[index]))
  );
}

export type PanelStep =
  /** A new history entry for the new top (one level deeper, or a panel
   * opened from the page). */
  | { kind: "push" }
  /** Write the new top into the current entry (no new entry). */
  | { kind: "replace" }
  /** Go back `by` (negative) entries; popstate then shows the panel. */
  | { kind: "go"; by: number };

/** How a change of the panel stack from `prev` to `next` (empty: no
 * panel) goes into the browser history, at panel depth `depth` (see
 * panelDepth): one level deeper, or a first panel: push. Back to a level
 * on the path (a step of the path, "Back", close): go back as many
 * entries, as long as that stays on a panel entry (or reaches the page
 * when closing); else replace. Any other change (a new path while a panel
 * shows): replace. */
export function panelStep(
  prev: readonly BudgetLevel[],
  next: readonly BudgetLevel[],
  depth: number,
  /** Back to a level on the path: the depth of its history entry, when
   * known (two levels can share one entry when the URL did not change,
   * e.g. the budget browser and one of its parts). */
  targetDepth?: number,
): PanelStep {
  if (next.length === 0)
    return depth > 0 ? { kind: "go", by: -depth } : { kind: "replace" };
  if (prev.length === 0) return { kind: "push" };
  if (next.length < prev.length && isPrefix(next, prev)) {
    const by = (targetDepth ?? depth - (prev.length - next.length)) - depth;
    return by < 0 && depth + by >= 1 ? { kind: "go", by } : { kind: "replace" };
  }
  if (next.length === prev.length + 1 && isPrefix(prev, next))
    return { kind: "push" };
  return { kind: "replace" };
}

/** Do two levels show the same panel URL? The budget browser at any part
 * counts as the browser (the URL keeps no part). */
export function sameTop(a: BudgetLevel, b: BudgetLevel) {
  return sameLevel(a, b) || (a.kind === "budget" && b.kind === "budget");
}

export type PanelSync =
  /** No panel. */
  | { action: "close" }
  /** Keep the first `length` levels of the stack (all of them: no
   * change). */
  | { action: "keep"; length: number }
  /** Add `level` on top of the stack (Forward to the next panel). */
  | { action: "push"; level: PanelLevel }
  /** A new stack of `level` alone. */
  | { action: "open"; level: PanelLevel };

/** What Back/Forward (popstate) does to the panel stack `stack`, so the
 * screen matches the URL `search`, going from the entry at panel depth
 * `from` to the one at `to`. The URL names no panel: close. Its panel is
 * on top: keep. Back by k entries onto a level of the path: keep the path
 * up to it (so "Back" and the path stay). Forward by one: add the URL's
 * panel. Anything else: the URL's panel alone. */
export function panelOnPopstate(
  search: string,
  stack: readonly BudgetLevel[],
  from: number,
  to: number,
): PanelSync {
  const level = panelFromSearch(search);
  if (!level) return { action: "close" };
  const top = stack.at(-1);
  if (top && sameTop(top, level))
    return { action: "keep", length: stack.length };
  if (to < from) {
    const length = stack.length - (from - to);
    if (length >= 1 && sameTop(stack[length - 1], level))
      return { action: "keep", length };
  }
  if (to === from + 1 && stack.length > 0) return { action: "push", level };
  return { action: "open", level };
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
