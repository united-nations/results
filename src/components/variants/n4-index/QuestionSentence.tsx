"use client";

import { useState, useSyncExternalStore, type KeyboardEvent } from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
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

const narrowQuery = "(max-width: 767.98px)";

/** True below the md breakpoint, where choices open as a full-width sheet. */
function useNarrow() {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(narrowQuery);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(narrowQuery).matches,
    () => false,
  );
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
  /** Heading and accessible name of the choice, e.g. "Topic". */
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
  const narrow = useNarrow();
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
      {narrow && (
        // On narrow screens the list opens as a sheet across the viewport,
        // just below the site header, instead of next to the trigger.
        <PopoverPrimitive.Anchor asChild>
          <span
            aria-hidden
            className="pointer-events-none fixed inset-x-4 block h-0"
            style={{ top: "calc(var(--site-header-height, 0px) + 0.5rem)" }}
          />
        </PopoverPrimitive.Anchor>
      )}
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
        sideOffset={narrow ? 0 : 4}
        avoidCollisions={!narrow}
        collisionPadding={16}
        className={cn(
          "flex flex-col overflow-hidden p-1 data-[state=open]:animate-in data-[state=open]:fade-in-0",
          narrow
            ? "max-h-[70vh] w-(--radix-popper-anchor-width) max-w-none"
            : cn(
                "max-h-[min(30rem,var(--radix-popover-content-available-height))]",
                wide ? "w-96" : "w-80",
              ),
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
        <div className={cn(typography.eyebrow, "shrink-0 px-2 pt-2 pb-1")}>
          {name}
        </div>
        {searchable && (
          <div className="shrink-0 p-1 pb-2">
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
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
          onKeyDown={onListKeyDown}
        >
          {visible.map((option) => {
            const isSelected = Array.isArray(selected)
              ? option.value === null
                ? selected.length === 0
                : selected.includes(option.value)
              : option.value === selected;
            const full = option.secondary
              ? `${option.label} · ${option.secondary}`
              : option.label;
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
                  title={narrow ? full : undefined}
                  onClick={() => {
                    onSelect(option.value);
                    if (!multiple || option.value === null) setOpen(false);
                  }}
                  className={cn(
                    "flex w-full gap-2 rounded-sm px-2 py-1.5 text-start hover:bg-muted focus-visible:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    narrow ? "items-center" : "items-start",
                    option.indent && !terms && "ps-6",
                  )}
                >
                  <Check
                    aria-hidden
                    className={cn(
                      "size-4 shrink-0 text-un-blue-text",
                      !narrow && "mt-0.5",
                      !isSelected && "invisible",
                    )}
                  />
                  {narrow ? (
                    // One line per option on narrow screens.
                    <span
                      className={cn(
                        typography.body,
                        // Not "truncate": globals.css unwraps that class inside
                        // multi-select lists on narrow screens.
                        "min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap",
                        option.count === 0 && "text-muted-foreground",
                      )}
                    >
                      {option.label}
                      {option.secondary && (
                        <span className="text-muted-foreground">
                          {" "}
                          {option.secondary}
                        </span>
                      )}
                    </span>
                  ) : (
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
                  )}
                  <span
                    className={cn(
                      typography.caption,
                      "shrink-0 tabular-nums",
                      !narrow && "mt-0.5",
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
