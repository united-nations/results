"use client";

import { useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

const searchSizes = {
  hero: "h-11 w-full sm:w-80 text-[15px] ps-11",
  bar: "h-9 w-44 focus:w-64 xl:w-52 xl:focus:w-72 text-sm ps-9",
  sheet: "h-11 w-full text-base ps-11",
};

export type QuerySearchSize = keyof typeof searchSizes;

/** Free-text search of a filter: in the hero, directly in the compact bar,
 * and as the first row of the sheet (results), or in the deliverables bar.
 * Typing calls `onQuery` after a short pause; Enter or leaving the field
 * calls it at once and then `onCommit` (one history entry for the whole
 * edit); Escape and the clear button empty it. */
export function QuerySearch({
  query,
  onQuery,
  onCommit,
  onClear,
  label = "Search results",
  placeholder = label,
  size = "hero",
  className,
  inputClassName,
}: {
  /** The query the filter applies (it also changes on Reset and Back). */
  query: string;
  /** Applies a new query, as one step of an edit still in progress. */
  onQuery: (text: string) => void;
  /** The edit is done (Enter, Escape, leaving the field). */
  onCommit?: () => void;
  /** The clear button: an empty query, as a completed change. */
  onClear: () => void;
  label?: string;
  placeholder?: string;
  size?: QuerySearchSize;
  className?: string;
  /** Classes for the field, e.g. other widths. */
  inputClassName?: string;
}) {
  // While typing, the field shows the draft; otherwise the query.
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const value = draft ?? query;
  const apply = (text: string, commit: boolean) => {
    clearTimeout(timer.current);
    if (text !== query) onQuery(text);
    if (commit) {
      onCommit?.();
      setDraft(null);
    }
  };
  const icon = size === "bar" ? "start-3 size-3.5" : "start-4 size-4";
  return (
    <div
      className={cn("relative", size === "bar" ? "shrink-0" : "", className)}
    >
      <Search
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground",
          icon,
        )}
      />
      <input
        type="search"
        data-query-search
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => apply(text, false), 250);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") apply(event.currentTarget.value, true);
          if (event.key === "Escape" && value) {
            event.preventDefault();
            setDraft("");
            apply("", true);
          }
        }}
        onBlur={(event) => {
          if (draft !== null) apply(event.currentTarget.value, true);
        }}
        className={cn(
          "rounded-full border border-un-black/10 bg-white pe-9 shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-[width,border-color] duration-200 ease-out placeholder:text-muted-foreground hover:border-un-black/20 focus-visible:border-un-blue focus-visible:outline-3 focus-visible:outline-un-blue/20 motion-reduce:transition-none [&::-webkit-search-cancel-button]:hidden",
          searchSizes[size],
          inputClassName,
        )}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setDraft(null);
            clearTimeout(timer.current);
            onClear();
          }}
          className="absolute end-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-un-black/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-un-blue"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}
