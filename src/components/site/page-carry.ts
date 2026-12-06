"use client";

import { useSyncExternalStore } from "react";

/** Values a page holds outside its URL that tab links carry (see
 * CarryLink), e.g. `about` for the chapter in view on the Stories view. */
type PageCarry = Readonly<Record<string, string>>;

const none: PageCarry = Object.freeze({});
let current: PageCarry = none;
const listeners = new Set<() => void>();

/** Sets the values (null: none). Call with null when the page unmounts. */
export function setPageCarry(values: PageCarry | null) {
  const next = values ?? none;
  if (JSON.stringify(next) === JSON.stringify(current)) return;
  current = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The values set by the page; none while prerendering. */
export function usePageCarry() {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => none,
  );
}
