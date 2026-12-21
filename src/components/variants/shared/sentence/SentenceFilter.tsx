"use client";

import {
  Fragment,
  forwardRef,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import {
  ChevronDown,
  RotateCcw,
  ChevronLeft,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BudgetChooser } from "./BudgetChooser";
import { ChoiceList } from "./ChoiceList";
import { OfficeChooser } from "./OfficeChooser";
import { QuerySearch, type QuerySearchSize } from "./QuerySearch";
import { PopoverHeading, SentencePopover } from "./SentencePopover";
import type { ResultKind } from "./sentence-filter";
import type {
  CommitSource,
  SentenceFilter as Filter,
} from "./useSentenceFilter";

type Look = "hero" | "compact" | "row";

// ---- Helpers ------------------------------------------------------------------

function headerHeight() {
  const value = getComputedStyle(document.documentElement).getPropertyValue(
    "--site-header-height",
  );
  return Number.parseFloat(value) || 0;
}

/** True once the element has scrolled up out of view, below the sticky
 * site header. Use it to show the compact sentence when the hero is gone. */
export function useScrolledPast(ref: RefObject<HTMLElement | null>) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let observer: IntersectionObserver | undefined;
    const setup = () => {
      observer?.disconnect();
      observer = new IntersectionObserver(
        ([entry]) =>
          setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0),
        { rootMargin: `-${Math.round(headerHeight())}px 0px 0px 0px` },
      );
      observer.observe(element);
    };
    setup();
    window.addEventListener("resize", setup);
    return () => {
      window.removeEventListener("resize", setup);
      observer?.disconnect();
    };
  }, [ref]);
  return past;
}

/** A number that counts to its new value (instantly with reduced motion).
 * `null` shows a neutral placeholder (value not known yet); the first
 * number after it appears at once, without counting. */
export function AnimatedNumber({
  value,
  className,
}: {
  value: number | null;
  className?: string;
}) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    if (value === null || start === null) {
      from.current = value;
      const frame = requestAnimationFrame(() => setShown(value));
      return () => cancelAnimationFrame(frame);
    }
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const duration = 380;
    let began: number | undefined;
    let frame = requestAnimationFrame(function step(time) {
      began ??= time;
      const t = reduce ? 1 : Math.min((time - began) / duration, 1);
      const eased = 1 - (1 - t) ** 3;
      const next = Math.round(start + (value - start) * eased);
      from.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);
  if (shown === null || value === null)
    return (
      <span
        className={cn(
          "inline-block w-[2.2ch] animate-pulse rounded-[0.2em] bg-current opacity-15 motion-reduce:animate-none",
          className,
        )}
      >
        &nbsp;
      </span>
    );
  return (
    <span className={cn("tabular-nums", className)}>
      {shown.toLocaleString("en")}
    </span>
  );
}

// ---- Blank triggers -------------------------------------------------------------

type TriggerProps = ComponentPropsWithoutRef<"button"> & {
  text: string;
  set: boolean;
  /** Colour of the blank (hero) or its dot (compact, row). */
  color?: string;
  look: Look;
  /** Label of the row ("Show", "About", …), row look only. */
  word?: string;
};

const chevron =
  "transition-transform duration-200 group-data-[state=open]/blank:rotate-180 motion-reduce:transition-none";

/** The clickable blank. Radix passes data-state and handlers through. */
const BlankTrigger = forwardRef<HTMLButtonElement, TriggerProps>(
  function BlankTrigger(
    { text, set, color, look, word, className, ...props },
    ref,
  ) {
    if (look === "hero")
      return (
        <button
          ref={ref}
          type="button"
          {...props}
          style={
            { "--blank": color ?? "var(--color-un-blue-text)" } as CSSProperties
          }
          className={cn(
            "group/blank -mx-[0.04em] inline-block max-w-full rounded-[0.45em] px-[0.2em] text-start align-baseline text-(--blank)",
            "underline decoration-2 underline-offset-[0.2em] transition-[background-color,text-decoration-color] duration-200 ease-out",
            "hover:bg-[color-mix(in_oklab,var(--blank)_9%,transparent)] hover:decoration-(--blank)",
            "data-[state=open]:bg-[color-mix(in_oklab,var(--blank)_12%,transparent)] data-[state=open]:decoration-(--blank)",
            "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-un-blue",
            set
              ? "font-semibold decoration-[color-mix(in_oklab,var(--blank)_60%,transparent)]"
              : "font-light decoration-[color-mix(in_oklab,var(--blank)_35%,transparent)]",
            className,
          )}
        >
          {text}
          <ChevronDown
            aria-hidden
            strokeWidth={2.25}
            className={cn(
              "ms-[0.12em] inline size-[0.5em] align-middle opacity-60 group-hover/blank:opacity-100",
              chevron,
            )}
          />
        </button>
      );
    if (look === "row")
      return (
        <button
          ref={ref}
          type="button"
          {...props}
          className={cn(
            "group/blank flex w-full items-center gap-3 rounded-xl px-3 py-3 text-start transition-colors hover:bg-[#f3f4f6] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue data-[state=open]:bg-un-blue-tint-50",
            className,
          )}
        >
          <span className="w-14 shrink-0 text-sm font-semibold text-muted-foreground">
            {word}
          </span>
          {color && set && (
            <span
              aria-hidden
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: color }}
            />
          )}
          <span
            className={cn(
              "min-w-0 flex-1 text-[17px] leading-snug",
              set ? "font-semibold text-un-blue-shade" : "text-foreground",
            )}
          >
            {text}
          </span>
          <ChevronDown
            aria-hidden
            className={cn("size-4 shrink-0 text-muted-foreground", chevron)}
          />
        </button>
      );
    return (
      <button
        ref={ref}
        type="button"
        {...props}
        className={cn(
          "group/blank inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors duration-150",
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
        {/* A chosen value is cut at 8rem (full text in title and
            aria-label), so the bar keeps to one line. */}
        <span className="max-w-[8rem] min-w-0 truncate" title={text}>
          {text}
        </span>
        <ChevronDown
          aria-hidden
          className={cn("size-3.5 shrink-0 opacity-60", chevron)}
        />
      </button>
    );
  },
);

/** One blank with its popover. */
function Blank({
  name,
  word,
  text,
  set,
  color,
  look,
  width,
  children,
  focusSelector,
  onClosed,
}: {
  onClosed: () => void;
  name: string;
  word: string;
  text: string;
  set: boolean;
  color?: string;
  look: Look;
  width?: string;
  focusSelector?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Closing the popover completes the change (one history entry).
  const change = (next: boolean) => {
    setOpen(next);
    if (!next) onClosed();
  };
  return (
    <SentencePopover
      open={open}
      onOpenChange={change}
      label={name}
      width={width}
      focusSelector={focusSelector}
      trigger={
        <BlankTrigger
          aria-label={`${name}: ${text}`}
          text={text}
          set={set}
          color={color}
          look={look}
          word={word}
        />
      }
    >
      {children(() => change(false))}
    </SentencePopover>
  );
}

type BlankSpec = {
  id: "kind" | "topic" | "who" | "where" | "office" | "budget";
  name: string;
  /** Word before the blank in the sentence; row label in the sheet. */
  word: string;
  /** Hero word (lower case), or null where the blank has none. */
  joiner: string | null;
  text: string;
  set: boolean;
  color?: string;
  width: string;
  focusSelector?: string;
  content: (close: () => void) => ReactNode;
};

/** The blanks of the sentence and the chooser of each: "About
 * [any area] for [anyone] [anywhere] by [any entity] under [any section]"
 * (and "Show [all results]" first where the view offers the status). */
function blankSpecs(filter: Filter, source: CommitSource): BlankSpec[] {
  const { state, set, display, options } = filter;
  const choose =
    (key: "topic" | "who" | "where", close: () => void) =>
    (value: string | null) => {
      set({ [key]: value }, { commit: false, source });
      close();
    };
  const specs: BlankSpec[] = [
    {
      id: "kind",
      name: "Status",
      word: "Show",
      joiner: "Show",
      text: display.kind,
      set: Boolean(state.kind),
      width: "20rem",
      content: (close) => (
        <>
          <PopoverHeading>Status</PopoverHeading>
          <ChoiceList
            name="Status"
            options={options.kind}
            selected={state.kind}
            onSelect={(value) => {
              set(
                { kind: value as ResultKind | null },
                { commit: false, source },
              );
              close();
            }}
          />
        </>
      ),
    },
    {
      id: "topic",
      name: "Area of work",
      word: "Area",
      // The bar is short of room: "About" alone leads it.
      joiner: filter.statusChoice
        ? "about"
        : source === "hero"
          ? "Show results about"
          : "About",
      text: display.topic,
      set: Boolean(state.topic),
      color: filter.topicColor,
      width: "24rem",
      content: (close) => (
        <>
          <PopoverHeading>Area of work</PopoverHeading>
          <ChoiceList
            name="Area of work"
            options={options.topic}
            selected={state.topic}
            onSelect={choose("topic", close)}
          />
        </>
      ),
    },
    {
      id: "who",
      name: "Beneficiaries",
      word: "For",
      // Without the status and topic blanks, this blank starts the sentence.
      joiner:
        filter.statusChoice || filter.topicChoice
          ? "for"
          : source === "hero"
            ? "Show results for"
            : "Results for",
      text: display.who,
      set: Boolean(state.who),
      width: "25rem",
      content: (close) => (
        <>
          <PopoverHeading>For</PopoverHeading>
          <ChoiceList
            name="Beneficiaries"
            options={options.who}
            selected={state.who}
            onSelect={choose("who", close)}
          />
        </>
      ),
    },
    {
      id: "where",
      name: "Place",
      word: "Where",
      joiner: null,
      text: display.where,
      set: Boolean(state.where),
      width: "22rem",
      focusSelector: "[data-popover-search]",
      content: (close) => (
        <>
          <PopoverHeading>Where</PopoverHeading>
          <ChoiceList
            name="Place"
            options={options.where}
            selected={state.where}
            onSelect={choose("where", close)}
            searchable
          />
        </>
      ),
    },
    {
      id: "office",
      name: "Entity",
      word: "By",
      joiner: "by",
      text: display.office,
      set: state.offices.length > 0,
      width: "30rem",
      focusSelector: "[data-popover-search]",
      content: (close) => (
        <OfficeChooser
          selected={state.offices}
          offices={filter.offices}
          total={filter.counts.offices.total}
          onToggle={(key) => filter.toggleOffice(key, { commit: false })}
          matches={filter.matches.length}
          noun={["result", "results"]}
          onDone={close}
        />
      ),
    },
    {
      id: "budget",
      name: "Budget section",
      word: "Under",
      joiner: "under",
      text: display.budget,
      set: state.budget.length > 0,
      width: "30rem",
      focusSelector: "[data-popover-search]",
      content: (close) => (
        <BudgetChooser
          selected={state.budget}
          tree={filter.budgetTree}
          counts={filter.counts.budget.map}
          total={filter.counts.budget.total}
          onToggle={(key) => filter.toggleBudget(key, { commit: false })}
          matches={filter.matches.length}
          noun={["result", "results"]}
          onDone={close}
        />
      ),
    },
  ];
  // The achieved/planned split is no longer the main structure; only views
  // that ask for it (statusChoice) show the "Show [all results]" blank.
  // Views whose chapters are the topics have no topic blank (topicChoice).
  return specs.filter(
    (blank) =>
      (blank.id !== "kind" || filter.statusChoice) &&
      (blank.id !== "topic" || filter.topicChoice),
  );
}

/** The blanks with the words between them (hero, compact). */
function Sentence({
  filter,
  look,
}: {
  filter: Filter;
  look: "hero" | "compact";
}) {
  return (
    <>
      {blankSpecs(filter, look).map((blank) => (
        <Fragment key={blank.id}>
          {look === "hero"
            ? ` ${blank.joiner ?? ""} `
            : blank.joiner && (
                <span className="shrink-0 px-0.5 text-[13px] text-muted-foreground">
                  {blank.joiner}
                </span>
              )}
          <Blank
            name={blank.name}
            word={blank.word}
            text={blank.text}
            set={blank.set}
            color={blank.color}
            look={look}
            width={blank.width}
            focusSelector={blank.focusSelector}
            onClosed={() => filter.commit(look)}
          >
            {blank.content}
          </Blank>
        </Fragment>
      ))}
    </>
  );
}

function resultsWord(count: number) {
  return count === 1 ? "result" : "results";
}

/** The results filter's search: the shared QuerySearch on the filter's
 * query, as one change per edit (`commit` with its source). */
function FilterSearch({
  filter,
  source,
  size = "hero",
  className,
  inputClassName,
  placeholder,
}: {
  filter: Filter;
  source: CommitSource;
  size?: QuerySearchSize;
  className?: string;
  inputClassName?: string;
  placeholder?: string;
}) {
  return (
    <QuerySearch
      placeholder={placeholder}
      query={filter.state.query}
      onQuery={(text) => filter.set({ query: text }, { commit: false, source })}
      onCommit={() => filter.commit(source)}
      onClear={() => filter.set({ query: "" }, { source })}
      size={size}
      className={className}
      inputClassName={inputClassName}
    />
  );
}

/** Live text for screen readers: count and the plain sentence. */
function LiveSummary({ filter }: { filter: Filter }) {
  const count = filter.matches.length;
  return (
    <p className="sr-only" aria-live="polite" aria-atomic>
      {filter.ready
        ? `${count.toLocaleString("en")} ${resultsWord(count)}. ${filter.description}.`
        : ""}
    </p>
  );
}

function ResetButton({
  filter,
  source,
  iconOnly = false,
}: {
  filter: Filter;
  source: CommitSource;
  iconOnly?: boolean;
}) {
  if (!filter.isSet) return null;
  return (
    <button
      type="button"
      onClick={() => filter.reset({ source })}
      aria-label={iconOnly ? "Reset the filter" : undefined}
      title={iconOnly ? "Reset" : undefined}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full text-sm text-muted-foreground transition-colors hover:bg-un-black/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-un-blue",
        iconOnly ? "size-9" : "h-9 px-3",
      )}
    >
      <RotateCcw aria-hidden className={iconOnly ? "size-4" : "size-3.5"} />
      {!iconOnly && "Reset"}
    </button>
  );
}

// ---- Presentations ----------------------------------------------------------------

const Hero = forwardRef<HTMLDivElement, { filter: Filter; className?: string }>(
  function Hero({ filter, className }, ref) {
    const count = filter.matches.length;
    return (
      <div ref={ref} className={className}>
        <p className="text-[clamp(1.75rem,1.15rem+2.4vw,2.75rem)] leading-[1.32] font-light tracking-[-0.015em] text-pretty text-foreground">
          <Sentence filter={filter} look="hero" />
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
          <p aria-hidden className="flex items-baseline gap-2">
            <AnimatedNumber
              value={filter.ready ? count : null}
              className="text-[2rem] leading-none font-bold tracking-tight text-foreground"
            />
            <span className="text-lg font-light text-muted-foreground">
              {resultsWord(count)}
            </span>
          </p>
          <FilterSearch filter={filter} source="hero" />
          <ResetButton filter={filter} source="hero" />
        </div>
        {filter.queryLabels.length > 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            Your search names{" "}
            <span className="font-medium text-foreground">
              {filter.queryLabels.join(", ")}
            </span>
            ; showing their results.
          </p>
        )}
        <LiveSummary filter={filter} />
      </div>
    );
  },
);

/** Below 1100px, or where the chips do not fit: one button with the count
 * that opens the whole sentence,
 * as labelled rows, in a sheet. */
function MobileSummary({
  filter,
  countExtra,
}: {
  filter: Filter;
  countExtra?: string;
}) {
  const [open, setOpen] = useState(false);
  // Opened from the search icon: the search field gets the focus.
  const [searchFirst, setSearchFirst] = useState(false);
  // The blank being chosen; the sheet shows its list instead of the rows.
  const [panelId, setPanelId] = useState<BlankSpec["id"] | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const lastPanel = useRef<BlankSpec["id"] | null>(null);
  const blanks = blankSpecs(filter, "compact");
  const panel = blanks.find((blank) => blank.id === panelId) ?? null;
  // Closing the sheet completes the change.
  const change = (next: boolean, search = false) => {
    setOpen(next);
    if (next) setSearchFirst(search);
    if (!next) {
      setPanelId(null);
      filter.commit("compact");
    }
  };
  // Move focus into a list when it opens, and back to its row after.
  useEffect(() => {
    if (!open) return;
    if (panelId) {
      lastPanel.current = panelId;
      const root = panelRef.current;
      (
        root?.querySelector<HTMLElement>("[data-popover-search]") ??
        root?.querySelector<HTMLElement>("[aria-selected=true]") ??
        root?.querySelector<HTMLElement>("[role=option], [role=treeitem]")
      )?.focus();
    } else if (lastPanel.current)
      document
        .querySelector<HTMLElement>(`[data-blank="${lastPanel.current}"]`)
        ?.focus();
  }, [panelId, open]);
  const count = filter.matches.length;
  const chosen =
    [
      filter.state.kind,
      filter.state.topic,
      filter.state.who,
      filter.state.where,
    ].filter(Boolean).length +
    (filter.state.offices.length > 0 ? 1 : 0) +
    (filter.state.budget.length > 0 ? 1 : 0) +
    (filter.state.query.trim() ? 1 : 0);
  return (
    <>
      <SentencePopover
        open={open}
        onOpenChange={(next) => change(next)}
        label="Filter results"
        width="26rem"
        focusSelector={searchFirst ? "[data-query-search]" : "button"}
        trigger={
          <button
            type="button"
            aria-label={`${filter.ready ? `${count} ${resultsWord(count)}${countExtra ? ` ${countExtra}` : ""}: ` : ""}${filter.description}. Edit the filter`}
            className="group/blank flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-un-black/10 bg-white ps-3 pe-2 text-sm shadow-[0_1px_2px_rgb(0_0_0/0.04)] focus-visible:outline-2 focus-visible:outline-un-blue data-[state=open]:border-un-blue/50"
          >
            <SlidersHorizontal
              aria-hidden
              className="size-4 shrink-0 text-un-blue-text"
            />
            <span className="shrink-0">
              <AnimatedNumber
                value={filter.ready ? count : null}
                className="font-semibold"
              />{" "}
              {resultsWord(count)}
              {countExtra && ` ${countExtra}`}
            </span>
            <span className="min-w-0 flex-1 truncate text-start text-muted-foreground">
              {chosen > 0
                ? `· ${chosen} ${chosen === 1 ? "filter" : "filters"}`
                : "· all"}
            </span>
            <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-un-blue-tint-50 px-2.5 py-1 text-[13px] font-medium text-un-blue-shade">
              Edit
              <ChevronDown aria-hidden className={cn("size-3.5", chevron)} />
            </span>
          </button>
        }
      >
        {panel ? (
          <div className="flex min-h-0 flex-1 flex-col" ref={panelRef}>
            <button
              type="button"
              onClick={() => setPanelId(null)}
              className="mx-2 mt-2 inline-flex h-9 items-center gap-1 self-start rounded-full ps-2 pe-3 text-sm font-medium text-un-blue-text hover:bg-un-blue-tint-50 focus-visible:outline-2 focus-visible:outline-un-blue"
            >
              <ChevronLeft aria-hidden className="size-4" />
              All choices
            </button>
            {panel.content(() => setPanelId(null))}
          </div>
        ) : (
          <>
            <PopoverHeading
              aside={
                <span className="text-sm text-muted-foreground">
                  <AnimatedNumber
                    value={filter.ready ? count : null}
                    className="font-semibold text-foreground"
                  />{" "}
                  {resultsWord(count)}
                </span>
              }
            >
              Show results
            </PopoverHeading>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
              <div className="px-1 pt-1 pb-2">
                <FilterSearch filter={filter} source="compact" size="sheet" />
              </div>
              {blanks.map((blank) => (
                <BlankTrigger
                  key={blank.id}
                  data-blank={blank.id}
                  aria-label={`${blank.name}: ${blank.text}`}
                  look="row"
                  word={blank.word}
                  text={blank.text}
                  set={blank.set}
                  color={blank.color}
                  onClick={() => setPanelId(blank.id)}
                />
              ))}
            </div>
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-un-black/5 px-4 py-2.5">
              {filter.isSet ? (
                <ResetButton filter={filter} source="compact" />
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => change(false)}
                className="h-9 rounded-full bg-un-blue-shade px-5 text-sm font-medium text-white hover:bg-un-blue-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
              >
                Show {count.toLocaleString("en")} {resultsWord(count)}
              </button>
            </div>
          </>
        )}
      </SentencePopover>
      <button
        type="button"
        aria-label="Search results"
        title="Search results"
        onClick={() => change(true, true)}
        className={cn(
          "ms-1 grid size-10 shrink-0 place-items-center rounded-full border text-foreground transition-colors focus-visible:outline-2 focus-visible:outline-un-blue",
          filter.state.query.trim()
            ? "border-transparent bg-un-blue-tint-50 text-un-blue-shade"
            : "border-un-black/10 bg-white hover:bg-un-blue-surface",
        )}
      >
        <Search aria-hidden className="size-4" />
      </button>
    </>
  );
}

/** Width the row needs beyond what it has before it gives way to the
 * summary button, and the free width it needs before it comes back: the
 * gap between the two keeps it from switching to and fro (the count
 * counts up and changes its width a little). */
const rowSlack = 24;

/** The one-line row of chips (at 1100px and wider) or the summary button.
 * The row must fit on one line: it gives way to the summary button when
 * its natural width is more than the bar has, also above 1100px (long
 * values, a narrow window). The width it needs is measured while it
 * shows, before paint, and kept while the summary shows; the row comes
 * back when the bar is wider than that by `rowSlack`, or when the values
 * change (then it is measured again, before paint). */
function useRowFits(contentKey: string) {
  const rowRef = useRef<HTMLDivElement>(null);
  // The row did not fit: for which values, and the width it needed. Other
  // values show the row again, to be measured (before paint).
  const [tooWide, setTooWide] = useState<{
    key: string;
    needed: number;
  } | null>(null);
  const fits = tooWide?.key !== contentKey;

  // While the row shows: measure it now and at each change of size.
  useLayoutEffect(() => {
    if (!fits) return;
    const row = rowRef.current;
    const bar = row?.parentElement;
    if (!row || !bar) return;
    const check = () => {
      // Below 1100px the row is not shown: nothing to measure.
      if (row.getClientRects().length === 0) return;
      // The parts in the flow (not the screen-reader text, not a hairline).
      const parts = [...bar.children].filter(
        (child): child is HTMLElement =>
          child instanceof HTMLElement &&
          child.getClientRects().length > 0 &&
          !["absolute", "fixed"].includes(getComputedStyle(child).position),
      );
      // Each part at its own width (the search, which takes the free
      // width, at its least) and the gaps.
      const width = parts.reduce((sum, part) => {
        if (part === row) return sum + row.scrollWidth;
        if (part.querySelector("[data-query-search]"))
          return sum + Number.parseFloat(getComputedStyle(part).minWidth);
        return sum + part.offsetWidth;
      }, 0);
      const gap = Number.parseFloat(getComputedStyle(bar).columnGap) || 0;
      const needed = width + gap * (parts.length - 1);
      if (needed > innerWidth(bar)) setTooWide({ key: contentKey, needed });
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(bar);
    observer.observe(row);
    return () => observer.disconnect();
  }, [fits, contentKey]);

  // While the summary shows: back to the row once the bar has room.
  useEffect(() => {
    if (!tooWide || tooWide.key !== contentKey) return;
    const bar = rowRef.current?.parentElement;
    if (!bar) return;
    const observer = new ResizeObserver(() => {
      if (innerWidth(bar) >= tooWide.needed + rowSlack) setTooWide(null);
    });
    observer.observe(bar);
    return () => observer.disconnect();
  }, [tooWide, contentKey]);

  return { rowRef, fits };
}

/** Width of an element's content box. */
function innerWidth(element: HTMLElement) {
  const style = getComputedStyle(element);
  return (
    element.clientWidth -
    Number.parseFloat(style.paddingLeft) -
    Number.parseFloat(style.paddingRight)
  );
}

/** Chips with the sentence words on one line; one summary button below
 * 1100px, or wider when the chips would not fit (useRowFits). `aside`: a
 * control after the count (e.g. "By budget section"); `countExtra`: words
 * after the count for results the page shows beyond the matches (e.g. "+
 * 318 global"). */
function CompactRow({
  filter,
  aside,
  countExtra,
}: {
  filter: Filter;
  aside?: ReactNode;
  countExtra?: string;
}) {
  const count = filter.matches.length;
  const blanks = blankSpecs(filter, "compact");
  const { rowRef, fits } = useRowFits(
    [
      ...blanks.map((blank) => `${blank.id}=${blank.text}`),
      filter.isSet,
      countExtra ?? "",
      String(count).length,
    ].join("\u0000"),
  );
  // Classes of the parts of the row: shown at 1100px and wider while the
  // chips fit, else not at all.
  const wide = {
    flex: fits ? "hidden min-[1100px]:flex" : "hidden",
    block: fits ? "hidden min-[1100px]:block" : "hidden",
    inline: fits ? "hidden min-[1100px]:inline" : "hidden",
  };
  return (
    <>
      <div
        className={cn(
          "min-w-0 flex-1 items-center",
          fits ? "flex min-[1100px]:hidden" : "flex",
        )}
      >
        <MobileSummary filter={filter} countExtra={countExtra} />
      </div>
      <div
        ref={rowRef}
        className={cn("shrink-0 items-center gap-1 py-2", wide.flex)}
      >
        <Sentence filter={filter} look="compact" />
      </div>
      <FilterSearch
        filter={filter}
        source="compact"
        size="bar"
        placeholder="Search"
        // Takes the free width up to 15rem, at least 7rem; it never grows
        // over the chips (it does not widen on focus). Search and count sit
        // at the right end of the row (ms-auto takes the space left over).
        className={cn("ms-auto max-w-60 min-w-28 flex-1 shrink", wide.block)}
        inputClassName="w-full focus:w-full xl:w-full xl:focus:w-full"
      />
      <div
        className={cn(
          "flex shrink-0 items-center gap-1",
          fits && "min-[1100px]:ps-2",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "text-sm whitespace-nowrap text-muted-foreground",
            wide.inline,
          )}
        >
          <AnimatedNumber
            value={filter.ready ? count : null}
            className="font-semibold text-foreground"
          />{" "}
          {resultsWord(count)}
          {countExtra && ` ${countExtra}`}
        </span>
        {aside}
        <ResetButton filter={filter} source="compact" iconOnly />
      </div>
    </>
  );
}

function Compact({
  filter,
  className,
  aside,
  countExtra,
}: {
  filter: Filter;
  className?: string;
  aside?: ReactNode;
  countExtra?: string;
}) {
  return (
    <div
      role="group"
      aria-label="Filter results"
      className={cn(
        "flex h-14 items-center gap-2 rounded-2xl border border-un-black/10 bg-white px-2 md:ps-3",
        className,
      )}
    >
      <CompactRow filter={filter} aside={aside} countExtra={countExtra} />
      <LiveSummary filter={filter} />
    </div>
  );
}

/** Height of the sticky band in px (h-14 plus the hairline). */
export const sentenceBarHeight = 57;

/**
 * The sentence filter.
 *
 * - `variant="hero"`: the large sentence with count, search and Reset.
 * - `variant="compact"`: a slim bar with the same blanks as chips (one
 *   summary button that opens a sheet below 1100px). Position it yourself
 *   and show it with `useScrolledPast` if needed.
 * - `variant="hero" stickyCompact`: the hero, plus a full-width band under
 *   the site header once the hero has scrolled out of view. It renders a
 *   fragment with a zero-height sticky element after the hero, so put it
 *   directly in the element that wraps the whole view. While it is mounted,
 *   `--sentence-sticky-offset` on <html> is the header plus band height:
 *   use it as `scroll-margin-top` for headings you scroll to.
 */
export function SentenceFilter({
  filter,
  variant = "hero",
  stickyCompact = false,
  className,
  aside,
  countExtra,
}: {
  filter: Filter;
  variant?: "hero" | "compact";
  stickyCompact?: boolean;
  className?: string;
  /** Compact only: a control after the count, before Reset. */
  aside?: ReactNode;
  /** Compact only: words after the count, e.g. "+ 318 global". */
  countExtra?: string;
}) {
  if (variant === "compact")
    return (
      <Compact
        filter={filter}
        className={className}
        aside={aside}
        countExtra={countExtra}
      />
    );
  if (!stickyCompact) return <Hero filter={filter} className={className} />;
  return <HeroWithStickyBar filter={filter} className={className} />;
}

/** Paints a colour across the full viewport width behind an element,
 * without widening the page (border-image outset does not overflow). */
const fullBleed = (color: string): CSSProperties => ({
  borderImage: `linear-gradient(${color}, ${color}) fill 0 / / 0 100vmax`,
});

function HeroWithStickyBar({
  filter,
  className,
}: {
  filter: Filter;
  className?: string;
}) {
  const heroRef = useRef<HTMLDivElement>(null);
  const past = useScrolledPast(heroRef);
  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty(
      "--sentence-sticky-offset",
      `calc(var(--site-header-height, 0px) + ${sentenceBarHeight}px)`,
    );
    return () => {
      root.removeProperty("--sentence-sticky-offset");
    };
  }, []);
  return (
    <>
      <Hero ref={heroRef} filter={filter} className={className} />
      <div
        className="sticky z-30 h-0"
        style={{ top: "var(--site-header-height, 0px)" }}
      >
        <div
          inert={!past}
          role="group"
          aria-label="Filter results"
          className={cn(
            "absolute inset-x-0 top-0 flex h-14 items-center gap-2 backdrop-blur-md backdrop-saturate-150 transition-[opacity,transform,visibility] duration-300 ease-out motion-reduce:transition-none",
            past
              ? "visible translate-y-0 opacity-100"
              : "invisible -translate-y-2 opacity-0",
          )}
          style={fullBleed("rgb(255 255 255 / 0.92)")}
        >
          <CompactRow filter={filter} />
          <span
            aria-hidden
            className="absolute inset-x-0 -bottom-px h-px"
            style={fullBleed("rgb(0 0 0 / 0.08)")}
          />
        </div>
      </div>
    </>
  );
}
