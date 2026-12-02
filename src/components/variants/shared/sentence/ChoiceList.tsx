"use client";

import { useState, type ReactNode } from "react";
import { Check, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizeSearchText } from "@/lib/search-text";
import { moveFocus } from "./SentencePopover";
import type { ChoiceOption } from "./useSentenceFilter";

/** Rounded search field of a popover. Arrow down moves into the list. */
export function PopoverSearch({
  value,
  onChange,
  label,
  placeholder = "Search",
  onEnter,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Enter in the field, e.g. to choose the first match. */
  onEnter?: () => void;
  label: string;
  placeholder?: string;
}) {
  return (
    <div className="relative shrink-0 px-3 pb-2">
      <Search
        aria-hidden
        className="pointer-events-none absolute start-6 top-1/2 size-4 -translate-y-[calc(50%+0.25rem)] text-muted-foreground"
      />
      <input
        type="search"
        data-popover-search
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && onEnter) {
            event.preventDefault();
            onEnter();
            return;
          }
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          event.currentTarget
            .closest("[data-radix-popper-content-wrapper]")
            ?.querySelector<HTMLElement>(
              "[role=option], [role=treeitem][tabindex='0']",
            )
            ?.focus();
        }}
        className="h-10 w-full rounded-full border border-transparent bg-[#f3f4f6] ps-10 pe-9 text-[15px] placeholder:text-muted-foreground focus-visible:border-un-blue focus-visible:bg-white focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute end-5 top-1/2 grid size-7 -translate-y-[calc(50%+0.25rem)] place-items-center rounded-full text-muted-foreground hover:bg-un-black/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}

/** One row of a choice list or the office list. */
export function OptionRow({
  selected,
  count,
  onSelect,
  leading,
  label,
  secondary,
  indent = false,
  multiple = false,
}: {
  selected: boolean;
  count: number;
  onSelect: () => void;
  leading?: ReactNode;
  label: ReactNode;
  secondary?: ReactNode;
  indent?: boolean;
  multiple?: boolean;
}) {
  const empty = count === 0 && !selected;
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onSelect}
      className={cn(
        "group/row flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition-colors duration-150",
        "hover:bg-[#f3f4f6] focus-visible:bg-[#f3f4f6] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue",
        selected && "bg-un-blue-tint-50 hover:bg-un-blue-tint-50",
        indent && "ps-9",
      )}
    >
      {leading !== undefined && (
        <span
          aria-hidden
          className={cn(
            "grid size-5 shrink-0 place-items-center",
            empty && "opacity-40",
          )}
        >
          {leading}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block text-[15px] leading-snug",
            selected ? "font-medium text-un-blue-shade" : "text-foreground",
            empty && "text-muted-foreground/70",
          )}
        >
          {label}
        </span>
        {secondary && (
          <span
            className={cn(
              "mt-0.5 line-clamp-2 text-xs text-muted-foreground",
              empty && "opacity-70",
            )}
          >
            {secondary}
          </span>
        )}
      </span>
      <span
        className={cn(
          "shrink-0 text-sm tabular-nums",
          empty ? "text-muted-foreground/50" : "text-muted-foreground",
          selected && "text-un-blue-shade",
        )}
      >
        {count.toLocaleString("en")}
      </span>
      <SelectionMark selected={selected} multiple={multiple} />
    </button>
  );
}

/** A checkbox (several choices) or a radio (one choice). */
export function SelectionMark({
  selected,
  multiple,
}: {
  selected: boolean;
  multiple: boolean;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-[18px] shrink-0 place-items-center border-[1.5px] transition-colors duration-150",
        multiple ? "rounded-[5px]" : "rounded-full",
        selected
          ? multiple
            ? "border-un-blue bg-un-blue text-white"
            : "border-un-blue"
          : "border-un-black/20 group-hover/row:border-un-black/35",
      )}
    >
      {selected &&
        (multiple ? (
          <Check className="size-3" strokeWidth={3.5} />
        ) : (
          <span className="size-2 rounded-full bg-un-blue" />
        ))}
    </span>
  );
}

export function NoMatches() {
  return (
    <p className="px-4 py-6 text-center text-sm text-muted-foreground">
      Nothing matches this search.
    </p>
  );
}

/** A single-choice list (status, topic, beneficiary, place). */
export function ChoiceList({
  name,
  options,
  selected,
  onSelect,
  searchable = false,
}: {
  name: string;
  options: ChoiceOption[];
  selected: string | null;
  onSelect: (value: string | null) => void;
  searchable?: boolean;
}) {
  const [term, setTerm] = useState("");
  const terms = normalizeSearchText(term).trim();
  const visible = terms
    ? options.filter(
        (option) =>
          option.value !== null &&
          normalizeSearchText(
            `${option.label} ${option.secondary ?? ""}`,
          ).includes(terms),
      )
    : options;
  const hasLeading = options.some((option) => option.color || option.icon);
  return (
    <>
      {searchable && (
        <PopoverSearch
          value={term}
          onChange={setTerm}
          label={`Search ${name.toLowerCase()}`}
          onEnter={() => {
            const first = visible.find((option) => option.value !== null);
            if (terms && first) onSelect(first.value);
          }}
        />
      )}
      <div
        role="listbox"
        aria-label={name}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2"
        onKeyDown={(event) => moveFocus(event)}
      >
        {visible.map((option) => {
          const Icon = option.icon;
          return (
            <div key={option.value ?? "__any"}>
              {option.section && !terms && (
                <div className="mx-3 mt-2 border-t border-un-black/5 pt-3 pb-1 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                  {option.section}
                </div>
              )}
              <OptionRow
                selected={option.value === selected}
                count={option.count}
                onSelect={() => onSelect(option.value)}
                indent={option.indent && !terms}
                leading={
                  !hasLeading ? undefined : option.color ? (
                    <span
                      className="size-3 rounded-full ring-2 ring-white"
                      style={{ background: option.color }}
                    />
                  ) : Icon ? (
                    <Icon className="size-4 text-muted-foreground" />
                  ) : null
                }
                label={option.label}
                secondary={option.secondary}
              />
            </div>
          );
        })}
        {visible.length === 0 && <NoMatches />}
      </div>
    </>
  );
}
