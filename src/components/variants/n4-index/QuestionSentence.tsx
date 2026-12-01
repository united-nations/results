"use client";

import { useState, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@un-eosg/ui/components/selector-popover";
import { SearchInput } from "@un-eosg/ui/components/search-input";
import { typography } from "@un-eosg/ui/typography";
import { cn } from "@/lib/utils";
import { normalizeSearchText } from "@/lib/search-text";

export type ChoiceOption = {
  /** null is the "any" choice. */
  value: string | null;
  label: string;
  /** Muted second line, e.g. the official name. */
  secondary?: string;
  /** Muted heading above this option. */
  section?: string;
  indent?: boolean;
  count: number;
};

/** Moves focus between the options with the arrow keys. */
function onListKeyDown(event: KeyboardEvent<HTMLElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const items = [
    ...event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=option]"),
  ];
  if (!items.length) return;
  event.preventDefault();
  const index = items.indexOf(document.activeElement as HTMLButtonElement);
  const next =
    event.key === "Home"
      ? 0
      : event.key === "End"
        ? items.length - 1
        : event.key === "ArrowDown"
          ? Math.min(index + 1, items.length - 1)
          : Math.max(index - 1, 0);
  items[next].focus();
}

export function InlineChoice({
  name,
  display,
  options,
  selected,
  onSelect,
  searchable = false,
  wide = false,
  multiple = false,
}: {
  /** Accessible name of the choice, e.g. "Topic". */
  name: string;
  display: string;
  options: ChoiceOption[];
  /** One value, or several when `multiple`. */
  selected: string | null | string[];
  /** With `multiple`, called with the toggled value (null clears). */
  onSelect: (value: string | null) => void;
  searchable?: boolean;
  wide?: boolean;
  /** Several values may be chosen; the popover stays open. */
  multiple?: boolean;
}) {
  const [open, setOpen] = useState(false);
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
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setTerm("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${name}: ${display}`}
          className="inline-flex max-w-full items-baseline gap-0.5 rounded-sm text-start text-un-blue-text underline decoration-dotted decoration-1 underline-offset-[5px] hover:decoration-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=open]:decoration-solid"
        >
          <span className="min-w-0 truncate" title={display}>
            {display}
          </span>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 translate-y-0.5 self-center opacity-70"
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        avoidCollisions={false}
        className={cn(
          "p-1 data-[state=open]:animate-in data-[state=open]:fade-in-0",
          wide ? "w-96" : "w-80",
        )}
        onOpenAutoFocus={(event) => {
          if (searchable) return;
          event.preventDefault();
          const target = event.currentTarget as HTMLElement | null;
          (
            target?.querySelector<HTMLElement>("[aria-selected=true]") ??
            target?.querySelector<HTMLElement>("[role=option]")
          )?.focus();
        }}
      >
        {searchable && (
          <div className="p-1 pb-2">
            <SearchInput
              aria-label={`Search ${name.toLowerCase()}`}
              placeholder="Search"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  event.currentTarget
                    .closest("[data-radix-popper-content-wrapper]")
                    ?.querySelector<HTMLElement>("[role=option]")
                    ?.focus();
                }
              }}
              showClear
              onClear={() => setTerm("")}
            />
          </div>
        )}
        <div
          role="listbox"
          aria-label={name}
          aria-multiselectable={multiple || undefined}
          className={cn(searchable && "max-h-80 overflow-y-auto")}
          onKeyDown={onListKeyDown}
        >
          {visible.map((option) => {
            const isSelected = Array.isArray(selected)
              ? option.value === null
                ? selected.length === 0
                : selected.includes(option.value)
              : option.value === selected;
            return (
              <div key={option.value ?? "__any"}>
                {option.section && !terms && (
                  <div
                    className={cn(
                      typography.caption,
                      "mt-1 border-t px-2 pt-2 pb-1",
                    )}
                  >
                    {option.section}
                  </div>
                )}
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onSelect(option.value);
                    if (!multiple || option.value === null) setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-start gap-2 rounded-sm px-2 py-1.5 text-start hover:bg-muted focus-visible:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    option.indent && !terms && "ps-6",
                  )}
                >
                  <Check
                    aria-hidden
                    className={cn(
                      "mt-0.5 size-4 shrink-0 text-un-blue-text",
                      !isSelected && "invisible",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        typography.body,
                        "block",
                        option.count === 0 && "text-muted-foreground",
                      )}
                    >
                      {option.label}
                    </span>
                    {option.secondary && (
                      <span className={cn(typography.caption, "block")}>
                        {option.secondary}
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      typography.caption,
                      "mt-0.5 shrink-0 tabular-nums",
                    )}
                  >
                    {option.count.toLocaleString("en")}
                  </span>
                </button>
              </div>
            );
          })}
          {visible.length === 0 && (
            <p className={cn(typography.caption, "px-2 py-3")}>No matches.</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
