"use client";

import type { MouseEvent, ReactNode } from "react";
import { mergeSearch } from "@/components/variants/shared/sentence/sentence-filter";
import { useUrlSearch } from "@/components/variants/shared/sentence/url-state";

/** Fired on window to open the budget browser of the Results page (its
 * View listens, calls preventDefault and opens it as the sticky "By
 * budget section" button does; the panel then writes `?budget=1` into
 * the URL). `detail`: the link, for focus on close. */
export const openBudgetEvent = "results-open-budget";

/** The lead link "by budget section" of the Results page: it opens the
 * budget browser in place, so the filter, the version and the Sources
 * overlay stay. The href keeps the current query and adds `budget=1`
 * (a new tab or a reload opens the browser from the URL). */
export function BudgetBrowserLink({ children }: { children: ReactNode }) {
  const search = useUrlSearch();
  const href = mergeSearch(search, { budget: "1" }) || "?budget=1";
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    // The View marks the event as handled; without a View that listens,
    // the link loads the page with the key.
    const handled = !window.dispatchEvent(
      new CustomEvent<HTMLElement>(openBudgetEvent, {
        detail: event.currentTarget,
        cancelable: true,
      }),
    );
    if (!handled) window.location.assign(href);
  };
  return (
    <a
      href={href}
      onClick={onClick}
      aria-haspopup="dialog"
      className="font-semibold underline decoration-1 underline-offset-2 hover:text-un-blue"
    >
      {children}
    </a>
  );
}
