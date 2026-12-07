// Rules of the two modes of the Stories view, without React, so node tests
// can load them (as landing.ts and panel-url.ts). No runtime imports.
//
// - Browse: nothing is set; one photo chapter per priority area.
// - List: a filter or a search is set (isSentenceSet); one compact list of
//   the matches, grouped by priority area (MatchList.tsx).

/** Where focus goes after the page changes mode.
 * - "group": a "Who it serves" pill opened the list; its area's heading.
 * - "bar": the focused control in the sentence bar went away (Reset):
 *   the search field, or the summary button on phones.
 * - "heading": the focused element went away with the old mode (Back,
 *   a drawer of the old mode); the heading of the area in view.
 * - "stay": focus is still on the page (the search field while typing,
 *   Escape in the field), a dialog holds it (the phone sheet), or nothing
 *   had focus (a deep link on load). */
export type FocusAfterSwitch = "group" | "bar" | "heading" | "stay";

export function focusAfterSwitch({
  pill,
  lost,
  lastInBar,
  dialogOpen,
}: {
  /** The switch to the list came from a pill. */
  pill: boolean;
  /** The element that had focus is no longer in the document. */
  lost: boolean;
  /** That element was in the sentence bar. */
  lastInBar: boolean;
  /** A dialog (a drawer, the result panel, the phone sheet) is open. */
  dialogOpen: boolean;
}): FocusAfterSwitch {
  if (pill) return "group";
  if (!lost || dialogOpen) return "stay";
  return lastInBar ? "bar" : "heading";
}

/** Whether the page scrolls to the start of the list: only when that start
 * is above the bottom of the sticky bars (the reader is further down). */
export function scrollsToListStart(listTop: number, barsBottom: number) {
  return listTop < barsBottom;
}

/** A pill click that is waiting for the list: its area and its group. */
export type PendingPill = { area: string; who: string };

/** The area a switch to the list opens at: the pill's, only when the
 * settled choices still have the pill's group (Back before the list
 * showed, or a cleaned-out value, leaves a stale pill: it is ignored). */
export function pillAreaFor(
  pill: PendingPill | null,
  settledWho: string | null,
) {
  return pill && pill.who === settledWho ? pill.area : null;
}

/** One key for the set of matches in the list, so the list scrolls only
 * when the matches change (not for a trailing space or a word that keeps
 * the same results). */
export function matchKey(ids: readonly string[]) {
  return ids.join(" ");
}

/** Whether a change inside list mode moves the reader to the list start:
 * both keys are of the list, and the matches differ. */
export function listChanged(before: string | null, after: string | null) {
  return before !== null && after !== null && before !== after;
}
