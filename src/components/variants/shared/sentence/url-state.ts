"use client";

import { useSyncExternalStore } from "react";
import { mergeSearch } from "./sentence-filter";

/** Fired on window after updateUrlParams changes the URL. */
export const urlChangeEvent = "sentence-url-change";

/** Current query parameters of the page. */
export function readUrlParams() {
  return new URLSearchParams(window.location.search);
}

/**
 * Merges `patch` into the page URL (string: set, string[]: repeated,
 * null: remove) and keeps every other parameter, e.g. `view` and the
 * sentence's own. `push: true` adds a history entry (Back undoes it);
 * otherwise the current entry is replaced. Uses the native History API,
 * which Next.js integrates with its router.
 *
 *   updateUrlParams({ zoom: ["peace", "dppa"] }, { push: true });
 *   window.addEventListener("popstate", () => readUrlParams().getAll("zoom"));
 */
export function updateUrlParams(
  patch: Record<string, string | string[] | null>,
  { push = false }: { push?: boolean } = {},
) {
  const search = mergeSearch(window.location.search, patch);
  if (search === window.location.search) return;
  const url = `${window.location.pathname}${search}${window.location.hash}`;
  if (push) window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
  window.dispatchEvent(new Event(urlChangeEvent));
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
