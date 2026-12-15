"use client";

import { Search } from "lucide-react";
import { openOmniSearch } from "./events";

/** For the empty state of a page search: opens the site search with the
 * same words, so the reader can look across the whole site. */
export function SearchEverywhereButton({ query }: { query: string }) {
  const words = query.trim();
  return (
    <button
      type="button"
      onClick={() => openOmniSearch(words)}
      className="inline-flex items-center gap-1.5 font-semibold text-un-blue underline-offset-2 hover:underline"
    >
      <Search aria-hidden className="size-4" />
      {words ? `Search the whole site for “${words}”` : "Search the whole site"}
    </button>
  );
}
