"use client";

import {
  forwardRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { ChevronDown, RotateCcw, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AnimatedNumber,
  type ChoiceOption,
} from "@/components/variants/shared/sentence";
import { ChoiceList } from "@/components/variants/shared/sentence/ChoiceList";
import {
  PopoverHeading,
  SentencePopover,
} from "@/components/variants/shared/sentence/SentencePopover";
import type { DeliverableFilter, FilterState } from "./filter";

export type BlankId = "kind" | "type" | "office" | "area";

const blankWords: Record<BlankId, string> = {
  kind: "Show",
  type: "of",
  office: "by",
  area: "about",
};

const blankNames: Record<BlankId, string> = {
  kind: "What",
  type: "Type of output",
  office: "Office",
  area: "Topic",
};

/** A blank as a chip: outline when open, UN-blue tint once set (the
 * compact form of the results sentence filter). */
const Blank = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<"button"> & {
    text: string;
    set: boolean;
    color?: string;
  }
>(function Blank({ text, set, color, className, ...props }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      {...props}
      className={cn(
        "group/blank inline-flex h-9 max-w-full items-center gap-1.5 rounded-full border px-3.5 align-middle text-[15px] font-medium transition-colors duration-150",
        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-un-blue",
        set
          ? "border-transparent bg-un-blue-tint-50 text-un-blue-shade hover:bg-un-blue-tint data-[state=open]:bg-un-blue-tint"
          : "border-un-black/12 bg-white text-foreground hover:border-un-blue/40 data-[state=open]:border-un-blue/50",
        className,
      )}
    >
      {color && set && (
        <span
          aria-hidden
          className="size-2.5 shrink-0 rounded-full"
          style={{ background: color }}
        />
      )}
      <span className="min-w-0 text-start leading-tight">{text}</span>
      <ChevronDown
        aria-hidden
        className="size-4 shrink-0 opacity-60 transition-transform duration-200 group-data-[state=open]/blank:rotate-180 motion-reduce:transition-none"
      />
    </button>
  );
});

function SentenceBlank({
  id,
  filter,
}: {
  id: BlankId;
  filter: DeliverableFilter;
}) {
  const [open, setOpen] = useState(false);
  const options: ChoiceOption[] = filter.options[id];
  const value = filter.state[id] as string | null;
  const set = id === "kind" ? value !== "all" : value !== null;
  const color =
    id === "area" || id === "office"
      ? options.find((option) => option.value === value)?.color
      : undefined;
  return (
    <SentencePopover
      open={open}
      onOpenChange={setOpen}
      label={blankNames[id]}
      width={id === "kind" ? "22rem" : "26rem"}
      trigger={
        <Blank
          text={filter.labels[id]}
          set={set}
          color={color}
          aria-label={`${blankNames[id]}: ${filter.labels[id]}`}
        />
      }
    >
      <PopoverHeading>{blankNames[id]}</PopoverHeading>
      <ChoiceList
        name={blankNames[id]}
        options={options}
        selected={value}
        searchable={id === "office" || id === "type"}
        onSelect={(next) => {
          filter.set({
            [id]: next ?? (id === "kind" ? "all" : null),
          } as Partial<FilterState>);
          setOpen(false);
        }}
      />
    </SentencePopover>
  );
}

/** Rounded search field. */
export function SearchPill({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "relative flex h-10 w-full max-w-[20rem] min-w-0 items-center rounded-full border border-un-black/12 bg-white ps-10 pe-10 transition-colors focus-within:border-un-blue hover:border-un-black/25",
        className,
      )}
    >
      <Search
        aria-hidden
        className="pointer-events-none absolute start-3.5 size-4 text-muted-foreground"
      />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="h-full w-full min-w-0 bg-transparent text-[15px] placeholder:text-muted-foreground focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="absolute end-1.5 grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-un-black/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-un-blue"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </label>
  );
}

/** The compact sentence bar of the deliverables views: "Outputs of [any
 * type] by [any office] about [any topic]" as chips, with the count, a
 * search field and a reset. No count until the lines are loaded. */
export function DeliverableSentence({
  filter,
  blanks = ["kind", "type", "office", "area"],
  lead,
  count,
  noun,
  searchPlaceholder = "Search words or an acronym",
  aside,
  className,
}: {
  /** The bar is always the compact form (C4); kept for the call sites. */
  variant?: "compact";
  filter: DeliverableFilter;
  blanks?: BlankId[];
  /** Words before the first blank, when it is not its usual word. */
  lead?: string;
  count: number;
  noun: [string, string];
  searchPlaceholder?: string;
  /** Something at the end of the bar (a toggle). */
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-[var(--radius-band,1.5rem)] bg-[var(--surface-warm,#f7f5f1)] p-3 sm:p-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-[15px]">
        <p
          className="me-2 flex min-w-[6.5rem] items-baseline gap-1.5"
          role="status"
        >
          {filter.ready ? (
            <>
              <AnimatedNumber
                value={count}
                className="text-[1.5rem] leading-none font-bold tracking-tight"
              />
              <span className="text-muted-foreground">
                {count === 1 ? noun[0] : noun[1]}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Loading…</span>
          )}
        </p>
        {blanks.map((id, index) => (
          <span key={id} className="inline-flex items-center gap-2">
            <span className="text-muted-foreground">
              {index === 0 && lead ? lead : blankWords[id]}
            </span>
            <SentenceBlank id={id} filter={filter} />
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <SearchPill
          value={filter.state.query}
          onChange={(query) => filter.set({ query })}
          placeholder={searchPlaceholder}
          label="Search"
          className="sm:w-[18rem]"
        />
        {filter.active && (
          <button
            type="button"
            onClick={filter.reset}
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm text-muted-foreground transition-colors hover:bg-un-black/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-un-blue"
          >
            <RotateCcw aria-hidden className="size-3.5" />
            Reset
          </button>
        )}
        {aside && <div className="sm:ms-auto">{aside}</div>}
      </div>
    </div>
  );
}
