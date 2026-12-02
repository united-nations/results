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
        "group/blank inline-flex h-8 max-w-[22rem] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-150",
        "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-un-blue",
        set
          ? "border-transparent bg-un-blue-tint-50 text-un-blue-shade hover:bg-un-blue-tint data-[state=open]:bg-un-blue-tint"
          : "border-un-black/10 bg-white text-foreground hover:border-un-blue/40 hover:bg-un-blue-surface data-[state=open]:border-un-blue/50 data-[state=open]:bg-un-blue-surface",
        className,
      )}
    >
      {color && set && (
        <span
          aria-hidden
          className="size-2 shrink-0 rounded-full"
          style={{ background: color }}
        />
      )}
      <span className="min-w-0 truncate" title={text}>
        {text}
      </span>
      <ChevronDown
        aria-hidden
        className="size-3.5 shrink-0 opacity-60 transition-transform duration-200 group-data-[state=open]/blank:rotate-180 motion-reduce:transition-none"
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

/** Search as the last chip of the bar; the field opens in a popover. */
function SearchChip({
  filter,
  placeholder,
}: {
  filter: DeliverableFilter;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const query = filter.state.query.trim();
  return (
    <SentencePopover
      open={open}
      onOpenChange={setOpen}
      label="Search"
      width="22rem"
      focusSelector="input"
      trigger={
        <Blank
          text={query ? `“${query}”` : "Search"}
          set={Boolean(query)}
          aria-label={query ? `Search: ${query}` : "Search"}
        />
      }
    >
      <PopoverHeading>Search</PopoverHeading>
      <form
        className="px-4 pb-4"
        onSubmit={(event) => {
          event.preventDefault();
          setOpen(false);
        }}
      >
        <SearchPill
          value={filter.state.query}
          onChange={(value) => filter.set({ query: value })}
          placeholder={placeholder}
          label="Search outputs"
          className="max-w-none"
        />
      </form>
    </SentencePopover>
  );
}

/** The filter bar of the deliverables views, in the form of the results
 * views' compact bar: white, one hairline, "Outputs of [any type] by [any
 * office] about [any topic] [Search]" as chips, the count and Reset at the
 * end, then an optional view control. No count until the lines are loaded
 * and the URL is read. Below 1024px the chips wrap onto more rows.
 */
export function DeliverableSentence({
  filter,
  blanks = ["kind", "type", "office", "area"],
  lead,
  count,
  noun,
  searchPlaceholder = "Words or an acronym",
  aside,
  className,
}: {
  variant?: "compact";
  filter: DeliverableFilter;
  blanks?: BlankId[];
  /** Words before the first blank, when it is not its usual word. */
  lead?: string;
  count: number;
  noun: [string, string];
  searchPlaceholder?: string;
  /** A view control at the end of the bar (PillToggle or SortMenu). */
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Filter outputs"
      className={cn(
        "flex min-h-14 flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border border-un-black/10 bg-white px-2 py-1.5 md:ps-3",
        className,
      )}
    >
      <div className="flex min-w-0 basis-full flex-wrap items-center gap-1.5 py-1 text-[13px] lg:flex-1 lg:basis-0 lg:[scrollbar-width:none] lg:flex-nowrap lg:overflow-x-auto lg:[mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)] lg:[&::-webkit-scrollbar]:hidden">
        {blanks.map((id, index) => (
          <span key={id} className="inline-flex shrink-0 items-center gap-1.5">
            <span className="whitespace-nowrap text-muted-foreground">
              {index === 0 && lead ? lead : blankWords[id]}
            </span>
            <SentenceBlank id={id} filter={filter} />
          </span>
        ))}
        <SearchChip filter={filter} placeholder={searchPlaceholder} />
        <span aria-hidden className="hidden w-4 shrink-0 lg:block" />
      </div>
      <div className="flex shrink-0 items-center gap-1 ps-1 lg:border-s lg:border-un-black/10 lg:ps-3">
        <p
          role="status"
          className="text-sm whitespace-nowrap text-muted-foreground"
        >
          {filter.ready ? (
            <>
              <AnimatedNumber
                value={count}
                className="font-semibold text-foreground"
              />{" "}
              {count === 1 ? noun[0] : noun[1]}
            </>
          ) : (
            "Loading…"
          )}
        </p>
        {filter.active && (
          <button
            type="button"
            onClick={filter.reset}
            aria-label="Reset the filter"
            title="Reset"
            className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-un-black/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-un-blue"
          >
            <RotateCcw aria-hidden className="size-3.5" />
          </button>
        )}
      </div>
      {aside && <div className="ms-auto shrink-0">{aside}</div>}
    </div>
  );
}
