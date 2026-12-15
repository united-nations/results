"use client";

import {
  forwardRef,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Building2,
  ChevronDown,
  ListTree,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizeSearchText } from "@/lib/search-text";
import {
  AnimatedNumber,
  type ChoiceOption,
} from "@/components/variants/shared/sentence";
import { BudgetTreeView } from "@/components/variants/shared/sentence/BudgetTreeView";
import {
  ChoiceList,
  NoMatches,
  OptionRow,
  PopoverSearch,
} from "@/components/variants/shared/sentence/ChoiceList";
import {
  PopoverHeading,
  SentencePopover,
  moveFocus,
} from "@/components/variants/shared/sentence/SentencePopover";
import { searchBudgetTree } from "@/components/variants/shared/sentence/sentence-filter";
import type { DeliverableFilter, FilterState } from "./filter";
import styles from "./kit.module.css";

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

/** A single-choice blank: what, type of output, topic. */
function SentenceBlank({
  id,
  filter,
}: {
  id: Exclude<BlankId, "office">;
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

type OfficeMode = "offices" | "budget";

/** Body of the "by any office" popover, as in the results filter
 * (OfficeChooser): a pill toggle between the list of offices and the
 * budget structure, one search for both, several choices. */
function OfficeChooser({
  filter,
  onDone,
}: {
  filter: DeliverableFilter;
  onDone: () => void;
}) {
  const { state, budgetTree, toggleOffice } = filter;
  const { budgetCounts } = filter.options;
  // Open on the budget tree when a budget node other than an office is set.
  const [mode, setMode] = useState<OfficeMode>(() =>
    state.offices.some((key) => !key.startsWith("entity:"))
      ? "budget"
      : "offices",
  );
  const [term, setTerm] = useState("");
  const terms = normalizeSearchText(term).trim();
  const offices = filter.options.office.filter(
    (option): option is ChoiceOption & { value: string } =>
      option.value !== null,
  );
  const visible = terms
    ? offices.filter((office) =>
        normalizeSearchText(
          `${office.label} ${office.secondary ?? ""}`,
        ).includes(terms),
      )
    : offices;
  const chosen = state.offices.length;
  const count = filter.matches.length;

  return (
    <>
      <PopoverHeading
        aside={
          <div
            role="radiogroup"
            aria-label="Show"
            className="flex rounded-full bg-[#f0f1f3] p-1"
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
                return;
              event.preventDefault();
              const next = mode === "offices" ? "budget" : "offices";
              setMode(next);
              event.currentTarget
                .querySelector<HTMLElement>(`[data-mode=${next}]`)
                ?.focus();
            }}
          >
            {(
              [
                ["offices", "Offices", Building2],
                ["budget", "Budget structure", ListTree],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                role="radio"
                data-mode={value}
                aria-checked={mode === value}
                tabIndex={mode === value ? 0 : -1}
                onClick={() => setMode(value)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition-[color,background-color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-un-blue",
                  mode === value
                    ? "bg-white text-un-blue-shade shadow-[0_1px_2px_rgb(0_0_0/0.08),0_2px_8px_-2px_rgb(0_0_0/0.12)]"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon aria-hidden className="size-3.5" />
                {label}
              </button>
            ))}
          </div>
        }
      >
        Office
      </PopoverHeading>
      <PopoverSearch
        value={term}
        onChange={setTerm}
        label={
          mode === "offices" ? "Search offices" : "Search the budget structure"
        }
        onEnter={() => {
          // Enter chooses the only (or first) match.
          if (!terms) return;
          const first =
            mode === "offices"
              ? visible[0]?.value
              : searchBudgetTree(budgetTree, term)?.ranked[0];
          if (first && !state.offices.includes(first)) toggleOffice(first);
        }}
        placeholder={
          mode === "offices"
            ? "Search an acronym or a name"
            : "Search a part, section, office or subprogramme"
        }
      />
      {mode === "offices" ? (
        <div
          role="listbox"
          aria-label="Offices"
          aria-multiselectable
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2"
          onKeyDown={(event) => moveFocus(event)}
        >
          {!terms && (
            <OptionRow
              selected={chosen === 0}
              count={budgetCounts.total}
              onSelect={() => toggleOffice(null)}
              label="Any office"
            />
          )}
          {visible.map((office) => (
            <div key={office.value}>
              {!terms && office.section && (
                <div className="mx-3 mt-2 border-t border-un-black/5 pt-3 pb-1 text-sm font-semibold text-muted-foreground">
                  {office.section}
                </div>
              )}
              <OptionRow
                multiple
                selected={state.offices.includes(office.value)}
                count={office.count}
                onSelect={() => toggleOffice(office.value)}
                label={
                  <span className="line-clamp-2" title={office.secondary}>
                    <span className="font-semibold">{office.label}</span>
                    {office.secondary && (
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        {office.secondary}
                      </span>
                    )}
                  </span>
                }
              />
            </div>
          ))}
          {visible.length === 0 && <NoMatches />}
        </div>
      ) : (
        <BudgetTreeView
          // A new search starts from its own expansion.
          key={terms}
          tree={budgetTree}
          counts={budgetCounts.map}
          selected={state.offices}
          onToggle={(key) => toggleOffice(key)}
          term={term}
        />
      )}
      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-un-black/5 px-4 py-2.5">
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {chosen === 0
            ? "Choose one or more"
            : `${chosen} chosen · ${count.toLocaleString("en")} ${count === 1 ? "output" : "outputs"}`}
        </span>
        <div className="flex items-center gap-1">
          {chosen > 0 && (
            <button
              type="button"
              onClick={() => toggleOffice(null)}
              className="h-8 rounded-full px-3 text-sm text-muted-foreground hover:bg-un-black/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-un-blue"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onDone}
            className="h-8 rounded-full bg-un-blue-shade px-4 text-sm font-medium text-white hover:bg-un-blue-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
          >
            Done
          </button>
        </div>
      </div>
    </>
  );
}

/** The office blank: several offices or budget parts at once. */
function OfficeBlank({ filter }: { filter: DeliverableFilter }) {
  const [open, setOpen] = useState(false);
  const { offices } = filter.state;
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
      <OfficeChooser filter={filter} onDone={() => setOpen(false)} />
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

/** Free-text search, always in the bar, in the look of the results
 * filter's search (QuerySearch, "bar" size). Typing filters after a short
 * pause (`q`, one history entry for the whole edit); Enter or leaving the
 * field applies it at once; Escape clears it. */
function QuerySearch({
  filter,
  placeholder,
  className,
}: {
  filter: DeliverableFilter;
  placeholder: string;
  className?: string;
}) {
  // While typing, the field shows the draft; otherwise the filter's query
  // (which also changes on Reset and Back).
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const value = draft ?? filter.state.query;
  const apply = (text: string, done: boolean) => {
    clearTimeout(timer.current);
    if (text !== filter.state.query) filter.set({ query: text });
    if (done) setDraft(null);
  };
  return (
    <div className={cn("relative shrink-0", className)}>
      <Search
        aria-hidden
        className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
      />
      <input
        type="search"
        data-query-search
        aria-label="Search outputs"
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
            apply("", true);
          }
        }}
        onBlur={(event) => {
          if (draft !== null) apply(event.currentTarget.value, true);
        }}
        className="h-9 w-full rounded-full border border-un-black/10 bg-white ps-9 pe-9 text-sm shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-[width,border-color] duration-200 ease-out placeholder:text-muted-foreground hover:border-un-black/20 focus-visible:border-un-blue focus-visible:outline-3 focus-visible:outline-un-blue/20 motion-reduce:transition-none sm:w-44 sm:focus:w-64 xl:w-52 xl:focus:w-72 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setDraft(null);
            apply("", true);
          }}
          className="absolute end-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-un-black/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-un-blue"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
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
  blanks = ["kind", "type", "office", "area"],
  lead,
  count,
  noun,
  searchPlaceholder = "Search outputs",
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
      aria-label="Filter outputs"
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
            ) : (
              <SentenceBlank id={id} filter={filter} />
            )}
          </span>
        ))}
        <span aria-hidden className="hidden w-4 shrink-0 lg:block" />
      </div>
      <QuerySearch
        filter={filter}
        placeholder={searchPlaceholder}
        className="min-w-0 flex-1 sm:flex-none"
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
