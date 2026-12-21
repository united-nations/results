"use client";

import {
  forwardRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ChevronDown, RotateCcw, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  AnimatedNumber,
  BudgetChooser,
  OfficeChooser,
  QuerySearch,
  type ChoiceOption,
  type OfficeChoice,
} from "@/components/variants/shared/sentence";
import { ChoiceList } from "@/components/variants/shared/sentence/ChoiceList";
import {
  PopoverHeading,
  SentencePopover,
} from "@/components/variants/shared/sentence/SentencePopover";
import type { DeliverableFilter, FilterState } from "./filter";
import styles from "./kit.module.css";

export type BlankId = "kind" | "type" | "office" | "budget" | "area";

const blankWords: Record<BlankId, string> = {
  kind: "Show",
  type: "of",
  office: "by",
  budget: "under",
  area: "about",
};

const blankNames: Record<BlankId, string> = {
  kind: "What",
  type: "Type of deliverable",
  office: "Entity",
  budget: "Budget section",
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

/** A single-choice blank: what, type of output, topic. */
function SentenceBlank({
  id,
  filter,
}: {
  id: Exclude<BlankId, "office" | "budget">;
  filter: DeliverableFilter;
}) {
  const [open, setOpen] = useState(false);
  const options: ChoiceOption[] = filter.options[id];
  const value = filter.state[id];
  const set = id === "kind" ? value !== "all" : value !== null;
  const color =
    id === "area"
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
        searchable={id === "type"}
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

/** The entity blank: several entities at once (a flat list). */
function OfficeBlank({ filter }: { filter: DeliverableFilter }) {
  const [open, setOpen] = useState(false);
  const { offices } = filter.state;
  const officeChoices: OfficeChoice[] = filter.options.office.flatMap(
    (option) =>
      option.value === null
        ? []
        : [
            {
              value: option.value,
              code: option.label,
              short: option.secondary ?? option.label,
              name: option.secondary ?? option.label,
              count: option.count,
              group: option.section,
            },
          ],
  );
  const color =
    offices.length === 1
      ? filter.options.office.find((option) => option.value === offices[0])
          ?.color
      : undefined;
  return (
    <SentencePopover
      open={open}
      onOpenChange={setOpen}
      label={blankNames.office}
      width="30rem"
      focusSelector="[data-popover-search]"
      trigger={
        <Blank
          text={filter.labels.office}
          set={offices.length > 0}
          color={color}
          aria-label={`${blankNames.office}: ${filter.labels.office}`}
        />
      }
    >
      <OfficeChooser
        selected={offices}
        offices={officeChoices}
        total={filter.options.office[0].count}
        onToggle={filter.toggleOffice}
        matches={filter.matches.length}
        noun={["deliverable", "deliverables"]}
        onDone={() => setOpen(false)}
      />
    </SentencePopover>
  );
}

/** The budget section blank (owner, 21 Dec 2026): Part › Section ›
 * Entity › Subprogramme, as on the Results page; several at once. */
function BudgetBlank({ filter }: { filter: DeliverableFilter }) {
  const [open, setOpen] = useState(false);
  const { budget } = filter.state;
  return (
    <SentencePopover
      open={open}
      onOpenChange={setOpen}
      label={blankNames.budget}
      width="30rem"
      focusSelector="[data-popover-search]"
      trigger={
        <Blank
          text={filter.labels.budget}
          set={budget.length > 0}
          aria-label={`${blankNames.budget}: ${filter.labels.budget}`}
        />
      }
    >
      <BudgetChooser
        selected={budget}
        tree={filter.budgetTree}
        counts={filter.options.budgetCounts.map}
        total={filter.options.budgetCounts.total}
        onToggle={filter.toggleBudget}
        matches={filter.matches.length}
        noun={["deliverable", "deliverables"]}
        onDone={() => setOpen(false)}
      />
    </SentencePopover>
  );
}

/** Rounded search field (the output search of the matrix view). */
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

/** Paints the page colour and a hairline below across the full viewport
 * width behind the sticky band, without widening the page (as the results
 * page's sticky bar). */
const stickyBand: CSSProperties = {
  borderImage:
    "linear-gradient(to bottom, var(--background) calc(100% - 1px), color-mix(in oklab, var(--foreground) 8%, var(--background)) calc(100% - 1px)) fill 0 / / 0 100vmax",
  top: "var(--site-header-height, 0px)",
};

/** The filter bar of the deliverables views, in the form of the results
 * views' compact bar: white, one hairline, "Outputs of [any type] by [any
 * office] about [any topic]" as chips, the search field, the count and
 * Reset at the end, then an optional view control. No count until the
 * lines are loaded and the URL is read. Below 1024px the chips wrap onto
 * more rows. `sticky`: the bar stays under the site header on a band of
 * the page colour, like the results bar.
 */
export function DeliverableSentence({
  filter,
  blanks = ["kind", "type", "office", "budget", "area"],
  lead,
  count,
  noun,
  searchPlaceholder = "Search deliverables",
  aside,
  sticky = false,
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
  sticky?: boolean;
  className?: string;
}) {
  const bar = (
    <div
      role="group"
      aria-label="Filter deliverables"
      className={cn(
        "flex min-h-14 flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border border-un-black/10 bg-white px-2 py-1.5 md:ps-3",
        !sticky && className,
      )}
    >
      <div className="flex min-w-0 basis-full flex-wrap items-center gap-1.5 py-1 text-[13px] lg:flex-1 lg:basis-0 lg:[scrollbar-width:none] lg:flex-nowrap lg:overflow-x-auto lg:[mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)] lg:[&::-webkit-scrollbar]:hidden">
        {blanks.map((id, index) => (
          <span key={id} className="inline-flex shrink-0 items-center gap-1.5">
            <span className="whitespace-nowrap text-muted-foreground">
              {index === 0 && lead ? lead : blankWords[id]}
            </span>
            {id === "office" ? (
              <OfficeBlank filter={filter} />
            ) : id === "budget" ? (
              <BudgetBlank filter={filter} />
            ) : (
              <SentenceBlank id={id} filter={filter} />
            )}
          </span>
        ))}
        <span aria-hidden className="hidden w-4 shrink-0 lg:block" />
      </div>
      {/* Each change is its own `q` (replace, no history entry). */}
      <QuerySearch
        query={filter.state.query}
        onQuery={(text) => filter.set({ query: text })}
        onClear={() => filter.set({ query: "" })}
        label="Search deliverables"
        placeholder={searchPlaceholder}
        size="bar"
        className="min-w-0 flex-1 sm:flex-none"
        inputClassName="w-full sm:w-44"
      />
      <div className="flex shrink-0 items-center gap-1 ps-1">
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
            className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-un-black/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-un-blue"
          >
            <RotateCcw aria-hidden className="size-4" />
          </button>
        )}
      </div>
      {aside && <div className="ms-auto shrink-0">{aside}</div>}
    </div>
  );
  if (!sticky) return bar;
  return (
    <div
      className={cn(styles.stickyBar, "sticky z-30 py-2", className)}
      style={stickyBand}
    >
      {bar}
    </div>
  );
}
