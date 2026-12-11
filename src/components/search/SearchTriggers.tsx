"use client";

import { Search } from "lucide-react";
import { openOmniSearch } from "./events";

/** Search button for the site header (all pages). Copied from Open UN
 * (src/components/search/SearchTriggers.tsx); Results has no home search
 * field (lead decision, 11 Dec 2026). */
export function HeaderSearchButton() {
  return (
    <button
      type="button"
      onClick={() => openOmniSearch()}
      aria-keyshortcuts="/ Control+K Meta+K"
      className="inline-flex h-9 items-center gap-2 rounded-full px-2.5 text-sm text-gray-700 ring-1 ring-gray-300 ring-inset hover:bg-gray-50 hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-un-blue focus-visible:outline-none lg:px-3"
    >
      <Search aria-hidden className="size-4" />
      <span className="max-lg:sr-only">Search</span>
    </button>
  );
}
