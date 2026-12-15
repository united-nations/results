"use client";

import {
  Fragment,
  forwardRef,
  useEffect,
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
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ChoiceList } from "./ChoiceList";
import { OfficeChooser } from "./OfficeChooser";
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
  id: "kind" | "topic" | "who" | "where" | "office";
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

/** The five blanks of the sentence and the chooser of each. */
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
      name: "Topic",
      word: "About",
      joiner: filter.statusChoice
        ? "about"
        : source === "hero"
          ? "Show results about"
          : "Results about",
      text: display.topic,
      set: Boolean(state.topic),
      color: filter.topicColor,
      width: "24rem",
      content: (close) => (
        <>
          <PopoverHeading>Topic</PopoverHeading>
          <ChoiceList
            name="Topic"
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
      name: "Office",
      word: "By",
      joiner: "by",
      text: display.office,
      set: state.offices.length > 0,
      width: "30rem",
      focusSelector: "[data-popover-search]",
      content: (close) => <OfficeChooser filter={filter} onDone={close} />,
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

/** The five blanks with the words between them (hero, compact). */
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

const searchSizes = {
  hero: "h-11 w-full sm:w-80 text-[15px] ps-11",
  bar: "h-9 w-44 focus:w-64 xl:w-52 xl:focus:w-72 text-sm ps-9",
  sheet: "h-11 w-full text-base ps-11",
};

/** Free-text search: in the hero, directly in the compact bar, and as
 * the first row of the sheet. Typing filters after a short pause (the `q`
 * parameter, one history entry for the whole edit); Enter or leaving the
 * field completes the change at once. */
function QuerySearch({
  filter,
  source,
  size = "hero",
  className,
}: {
  filter: Filter;
  source: CommitSource;
  size?: keyof typeof searchSizes;
  className?: string;
}) {
  // While typing, the field shows the draft; otherwise the filter's query
  // (which also changes on Reset and Back).
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const value = draft ?? filter.state.query;
  const apply = (text: string, commit: boolean) => {
    clearTimeout(timer.current);
    if (text !== filter.state.query)
      filter.set({ query: text }, { commit: false, source });
    if (commit) {
      filter.commit(source);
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
        aria-label="Search results"
        placeholder="Search results"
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
        )}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            setDraft(null);
            clearTimeout(timer.current);
            filter.set({ query: "" }, { source });
          }}
          className="absolute end-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-un-black/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-un-blue"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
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
          <QuerySearch filter={filter} source="hero" />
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

/** Below 1100px: one button with the count that opens the whole sentence,
 * as labelled rows, in a sheet. */
function MobileSummary({ filter }: { filter: Filter }) {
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
            aria-label={`${filter.ready ? `${count} ${resultsWord(count)}: ` : ""}${filter.description}. Edit the filter`}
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
                <QuerySearch filter={filter} source="compact" size="sheet" />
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

/** Chips with the sentence words; one summary button below 1100px, where
 * the chips would not fit. `aside`: a control after the count (e.g. "By
 * budget section"). */
function CompactRow({ filter, aside }: { filter: Filter; aside?: ReactNode }) {
  const count = filter.matches.length;
  return (
    <>
      <div className="flex min-w-0 flex-1 items-center min-[1100px]:hidden">
        <MobileSummary filter={filter} />
      </div>
      <div className="hidden min-w-0 flex-1 [scrollbar-width:none] items-center gap-1.5 overflow-x-auto [mask-image:linear-gradient(to_right,transparent,black_1.5rem,black_calc(100%-1.5rem),transparent)] px-6 py-2 min-[1100px]:-mx-5 min-[1100px]:flex [&::-webkit-scrollbar]:hidden">
        <Sentence filter={filter} look="compact" />
      </div>
      <QuerySearch
        filter={filter}
        source="compact"
        size="bar"
        className="hidden min-[1100px]:block"
      />
      <div className="flex shrink-0 items-center gap-1 min-[1100px]:ps-2">
        <span
          aria-hidden
          className="hidden text-sm whitespace-nowrap text-muted-foreground min-[1100px]:inline"
        >
          <AnimatedNumber
            value={filter.ready ? count : null}
            className="font-semibold text-foreground"
          />{" "}
          {resultsWord(count)}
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
}: {
  filter: Filter;
  className?: string;
  aside?: ReactNode;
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
      <CompactRow filter={filter} aside={aside} />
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
}: {
  filter: Filter;
  variant?: "hero" | "compact";
  stickyCompact?: boolean;
  className?: string;
  /** Compact only: a control after the count, before Reset. */
  aside?: ReactNode;
}) {
  if (variant === "compact")
    return <Compact filter={filter} className={className} aside={aside} />;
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
