"use client";

import { useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import { SearchEverywhereButton } from "@/components/search/SearchEverywhereButton";
import { normalizeSearchText } from "@/lib/search-text";
import { cn } from "@/lib/utils";

/** `indicators` undefined: no tag (the Entry point view has no indicators). */
type Option = { code: string; name: string; indicators?: boolean };

/** Search field with a list of countries (ARIA combobox): type to filter,
 * ArrowUp/ArrowDown to move, Enter to open, Escape to close. Each option
 * says if its indicators are on this page. */
export function CountrySearch({
  options,
  notes = [],
  onSelect,
  className,
}: {
  options: Option[];
  /** Places that are not options, with what to say when the query finds
   * one of them (Singapore: covered by the team in Malaysia). */
  notes?: { name: string; text: string }[];
  onSelect: (code: string) => void;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const terms = normalizeSearchText(query.trim());
  const matches = options
    .filter((option) => normalizeSearchText(option.name).includes(terms))
    // Names that start with the query first.
    .sort(
      (a, b) =>
        Number(!normalizeSearchText(a.name).startsWith(terms)) -
        Number(!normalizeSearchText(b.name).startsWith(terms)),
    );
  const current = Math.min(active, Math.max(matches.length - 1, 0));
  const empty = open && matches.length === 0;
  const note = terms
    ? notes.find((item) => normalizeSearchText(item.name).includes(terms))
    : undefined;
  const emptyText =
    note?.text ??
    `No country or territory with a UN country team plan on UN INFO matches “${query}”. UN country teams work in programme countries; most high-income countries have none.`;

  function choose(option: Option) {
    onSelect(option.code);
    setQuery("");
    setOpen(false);
    input.current?.blur();
  }

  return (
    <div ref={root} className={cn("relative", className)}>
      <label htmlFor={`${id}-input`} className="sr-only">
        Find a country
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        ref={input}
        id={`${id}-input`}
        type="text"
        role="combobox"
        aria-expanded={open && matches.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={
          open && matches.length ? `${id}-${matches[current].code}` : undefined
        }
        autoComplete="off"
        placeholder="Find a country"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={(event) => {
          // Focus put back by script (a closed side panel) does not open
          // the list; only the reader's own focus does.
          if (event.currentTarget.dataset.quietFocus !== undefined) {
            delete event.currentTarget.dataset.quietFocus;
            return;
          }
          setOpen(true);
        }}
        // Focus that moves to the empty-state button keeps the list open.
        onBlur={(event) => {
          if (!root.current?.contains(event.relatedTarget)) setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            if (!matches.length) return;
            const step = event.key === "ArrowDown" ? 1 : -1;
            setActive((current + step + matches.length) % matches.length);
          } else if (event.key === "Enter" && open && matches[current]) {
            event.preventDefault();
            choose(matches[current]);
          } else if (event.key === "Escape") {
            if (open) event.preventDefault();
            setOpen(false);
          }
        }}
        className="h-11 w-full rounded-full border border-border bg-white ps-10 pe-4 text-sm shadow-[var(--shadow-card)] outline-none placeholder:text-foreground/70 focus-visible:border-[var(--focus)] focus-visible:ring-2 focus-visible:ring-[var(--focus)]/30"
      />
      {open && matches.length > 0 && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label="Countries and territories with a UN country team plan on UN INFO"
          className="absolute inset-x-0 top-full z-30 mt-2 max-h-80 overflow-y-auto rounded-[var(--radius-card)] bg-white p-1.5 shadow-[var(--shadow-lift)]"
        >
          {matches.map((option, index) => (
            <li
              key={option.code}
              id={`${id}-${option.code}`}
              role="option"
              aria-selected={index === current}
              // Keep focus in the input while the pointer chooses.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(option)}
              onMouseMove={() => index !== current && setActive(index)}
              className={cn(
                "flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm any-pointer-coarse:min-h-11",
                index === current && "bg-[var(--surface-warm-strong)]",
              )}
            >
              <span>{option.name}</span>
              {option.indicators !== undefined && (
                <span
                  className={cn(
                    "shrink-0 text-xs",
                    option.indicators
                      ? "font-semibold text-[var(--data-navy)]"
                      : "text-muted-foreground",
                  )}
                >
                  {option.indicators ? "Indicators" : "Framework only"}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {/* Always mounted, so screen readers announce the text when it
          fills; the visible box repeats it with the site search button. */}
      <p role="status" className="sr-only">
        {empty ? emptyText : ""}
      </p>
      {empty && (
        <div
          id={`${id}-list`}
          // Keep focus in the input while the pointer clicks the button.
          onMouseDown={(event) => event.preventDefault()}
          onBlur={(event) => {
            if (!root.current?.contains(event.relatedTarget)) setOpen(false);
          }}
          className="absolute inset-x-0 top-full z-30 mt-2 space-y-3 rounded-[var(--radius-card)] bg-white p-4 text-sm shadow-[var(--shadow-lift)]"
        >
          <p aria-hidden="true" className="text-muted-foreground">
            {emptyText}
          </p>
          <SearchEverywhereButton query={query} />
        </div>
      )}
    </div>
  );
}
