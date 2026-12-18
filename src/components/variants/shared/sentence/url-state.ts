"use client";

import { useSyncExternalStore } from "react";
import { mergeSearch } from "./sentence-filter";

/** Fired on window after updateUrlParams changes the URL. */
export const urlChangeEvent = "sentence-url-change";

/** Current query parameters of the page. */
export function readUrlParams() {
  return new URLSearchParams(window.location.search);
}

/** Keys Next.js keeps in history.state itself; it copies them into every
 * entry we write (app-router.js), so they are never passed on by us. */
const nextStateKeys = new Set([
  "__NA",
  "_N",
  "__PRIVATE_NEXTJS_INTERNALS_TREE",
]);

/** The custom (non-Next.js) keys of the current history entry. */
function currentHistoryState(): Record<string, unknown> | null {
  const current: unknown = window.history.state;
  return current && typeof current === "object"
    ? (current as Record<string, unknown>)
    : null;
}

export function customHistoryState(): Record<string, unknown> {
  const current: unknown = window.history.state;
  if (!current || typeof current !== "object") return {};
  return Object.fromEntries(
    Object.entries(current).filter(([key]) => !nextStateKeys.has(key)),
  );
}

/**
 * Merges `patch` into the page URL (string: set, string[]: repeated,
 * null: remove) and keeps every other parameter, e.g. `view` and the
 * sentence's own. `push: true` adds a history entry (Back undoes it);
 * otherwise the current entry is replaced. Uses the native History API,
 * which Next.js integrates with its router (it keeps custom state keys).
 * `state`: custom keys for the entry (e.g. the Results page's
 * `panelDepth`); a replace keeps the entry's other custom keys, a push
 * starts with `state` only. Returns false when the URL did not change
 * (nothing written).
 *
 *   updateUrlParams({ zoom: ["peace", "dppa"] }, { push: true });
 *   window.addEventListener("popstate", () => readUrlParams().getAll("zoom"));
 */
export function updateUrlParams(
  patch: Record<string, string | string[] | null>,
  {
    push = false,
    state,
  }: { push?: boolean; state?: Record<string, unknown> } = {},
) {
  const search = mergeSearch(window.location.search, patch);
  if (search === window.location.search) return false;
  const url = `${window.location.pathname}${search}${window.location.hash}`;
  if (push) window.history.pushState(state ?? null, "", url);
  else
    // The whole entry state, Next's keys included: a replace that runs
    // before the router patches the History API must keep `__NA`, or Back
    // to this entry reloads the page.
    window.history.replaceState(
      { ...(currentHistoryState() ?? {}), ...state },
      "",
      url,
    );
  window.dispatchEvent(new Event(urlChangeEvent));
  return true;
}

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(urlChangeEvent, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(urlChangeEvent, onChange);
  };
}

/** The current `location.search`, updated on Back/Forward and on
 * updateUrlParams. Empty during prerendering and hydration. */
export function useUrlSearch() {
  return useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
}
