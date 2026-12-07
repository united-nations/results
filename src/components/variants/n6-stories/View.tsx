"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { DisplayTitle, Eyebrow } from "@/components/look";
import { cn } from "@/lib/utils";
import { belowHeader, headerHeight } from "@/components/site/header-offset";
import type { VariantProps } from "../types";
import { SentenceFilter, useSentenceFilter } from "../shared/sentence";
import { slugify } from "../shared/sentence/sentence-filter";
import {
  updateUrlParams,
  urlChangeEvent,
  useUrlSearch,
} from "../shared/sentence/url-state";
import { areaShortName } from "@/components/look/area";
import { allSecretariatMoney, resultsScopeNote } from "../shared/money";
import { ActionPill } from "@/components/look";
import { buildProgrammeUnits } from "../shared/units";
import { BudgetPanel, Trail, resultTrail } from "./BudgetPanel";
import { BackLink } from "./Drawer";
import { ResultNavProvider, type OpenResult } from "./ResultNav";
import { ResultDetailPanel } from "../shared/card";
import { programmeUnitKey } from "@/lib/secretariat-context";
import { budgetTree, buildStories, type BudgetLevel } from "./model";
import { chapterAbout, landedUrl, landingChapter } from "./landing";
import { setPageCarry } from "@/components/site/page-carry";
import {
  fallbackFocusId,
  panelFromSearch,
  panelOnPopstate,
  panelPatch,
} from "./panel-url";
import { AreaStrip } from "./AreaStrip";
import { OldResultLink } from "./OldResultLink";
import { budgetDocumentSymbol } from "@/lib/budget-citation";
import { Story, type StoryMatch } from "./Story";
import { StoryNav } from "./StoryNav";
import styles from "./stories.module.css";

/** Space under the site header taken by the sticky sentence bar (0.5rem +
 * 3.5rem + 0.5rem). Chapters use it as scroll-margin-top (4.5rem). */
const barHeight = 72;

const numberWords = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
];

type NavEntry = {
  level: BudgetLevel;
  /** The row this level was left from (its data-nav-key). */
  focus?: string;
};

function sameLevel(a: BudgetLevel, b: BudgetLevel) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** The row (data-nav-key) that holds the focused element, if any. */
function rowKey() {
  const active = document.activeElement;
  return active instanceof HTMLElement
    ? (active.closest<HTMLElement>("[data-nav-key]")?.dataset.navKey ??
        undefined)
    : undefined;
}

function focusRow(key: string) {
  const row = document.querySelector<HTMLElement>(
    `[role="dialog"] [data-nav-key="${CSS.escape(key)}"]`,
  );
  const target =
    row?.matches("button, a") === true
      ? row
      : row?.querySelector<HTMLElement>("button, a[href]");
  target?.focus();
}

const noSubscribe = () => () => {};

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Width of the page without a classic scrollbar (the root element keeps a
 * stable scrollbar gutter), for the full-bleed photo blocks. */
function useBleedWidth(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () =>
      element.style.setProperty(
        "--bleed-width",
        `${document.body.clientWidth}px`,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, [ref]);
}

export default function View(props: VariantProps) {
  const { results, context, edition, budget, mandates } = props;
  const stories = useMemo(
    () => buildStories(results, context),
    [results, context],
  );

  const { filterOptions } = props;

  // The budget browser (D4): every programme unit with results.
  const allUnits = useMemo(
    () => buildProgrammeUnits(results, context),
    [results, context],
  );
  const tree = useMemo(() => budgetTree(allUnits, budget), [allUnits, budget]);
  const unitByKey = useMemo(
    () => new Map(allUnits.map((unit) => [unit.key, unit])),
    [allUnits],
  );
  const resultById = useMemo(
    () => new Map(results.map((result) => [result.id, result])),
    [results],
  );
  // One path of panels for the whole view (F6): budget levels and results.
  // Each entry keeps the row it was left from, so Back puts focus there.
  // `leave` closes a chapter panel the first result was opened from.
  const [nav, setNav] = useState<{
    stack: NavEntry[];
    opener: HTMLElement | null;
    leave?: () => void;
  } | null>(null);
  const navRef = useRef(nav);
  useEffect(() => {
    navRef.current = nav;
  }, [nav]);
  // Forward to a level, or back to it when it is already on the path.
  const go = useCallback((level: BudgetLevel) => {
    const from = rowKey();
    navRef.current?.leave?.();
    setNav((value) => {
      if (!value) return value;
      const known = value.stack.findIndex((entry) =>
        sameLevel(entry.level, level),
      );
      if (known >= 0)
        return {
          ...value,
          leave: undefined,
          stack: value.stack.slice(0, known + 1),
        };
      const stack = value.stack.map((entry, index) =>
        index === value.stack.length - 1 ? { ...entry, focus: from } : entry,
      );
      return { ...value, leave: undefined, stack: [...stack, { level }] };
    });
  }, []);
  const back = useCallback(
    () =>
      setNav((value) =>
        value && value.stack.length > 1
          ? { ...value, stack: value.stack.slice(0, -1) }
          : value,
      ),
    [],
  );
  const openResult = useCallback<OpenResult>(
    (result, opener, leave) => {
      const level: BudgetLevel = { kind: "result", id: result.id };
      if (navRef.current) go(level);
      else setNav({ stack: [{ level }], opener, leave });
    },
    [go],
  );
  /** A result named by id (a Section 23 result's link to the result it
   * contributes to). */
  const openResultId = useCallback(
    (id: string) => {
      const next = resultById.get(id);
      if (!next) throw new Error(`Unknown result ${id}`);
      openResult(next, null);
    },
    [resultById, openResult],
  );
  const openBudget = useCallback(
    (level: BudgetLevel, opener: HTMLElement | null) =>
      setNav({ stack: [{ level }], opener }),
    [],
  );
  // The panel on top is in the URL (?result=<id>, or ?programme=<unitKey>
  // for a programme in the budget panel), written with replace like ?org
  // and ?country elsewhere. A shared link opens it on load; an unknown id
  // or key fails below, as any unknown result or programme does.
  const search = useUrlSearch();
  const hydrated = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const [urlRead, setUrlRead] = useState(false);
  // A `?result=` id this data does not have: a link from an earlier
  // import (F7). It opens through the alias table, or the page says that
  // the link is out of date (never a silent empty page).
  const [oldLink, setOldLink] = useState<string | null>(null);
  if (hydrated && !urlRead) {
    setUrlRead(true);
    const level = panelFromSearch(search);
    if (level?.kind === "result" && !resultById.has(level.id))
      setOldLink(level.id);
    else if (level) setNav({ stack: [{ level }], opener: null });
  }
  const top = nav?.stack.at(-1);
  const topLevel = top?.level;
  useEffect(() => {
    if (urlRead) updateUrlParams(panelPatch(topLevel));
  }, [urlRead, topLevel]);
  // Back/Forward: open or close the panel to match the URL. Only popstate,
  // not our own replace writes or the filter's pushes (no popstate), so
  // this does not loop; the write above then finds the URL unchanged.
  useEffect(() => {
    const onPopState = () => {
      const sync = panelOnPopstate(
        window.location.search,
        navRef.current?.stack.at(-1)?.level,
      );
      if (sync.action === "open")
        setNav({ stack: [{ level: sync.level }], opener: null });
      else if (sync.action === "close") setNav(null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  // Without an opener (opened from the URL), focus goes to the chapter
  // heading of the panel's priority area on close, else the main content.
  const fallbackFocus = useCallback(
    (level: BudgetLevel) => {
      const priority =
        level.kind === "result"
          ? resultById.get(level.id)?.priority
          : level.kind === "unit"
            ? unitByKey.get(level.key)?.priority
            : null;
      return document.getElementById(fallbackFocusId(priority, stories));
    },
    [resultById, unitByKey, stories],
  );

  // After Back, focus the row the reader left from (once the new panel
  // has taken focus itself).
  useEffect(() => {
    const key = top?.focus;
    if (!key) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => focusRow(key));
    });
    return () => cancelAnimationFrame(frame);
  }, [top]);
  // The chapters are the topics: `about` is not a filter here, a link
  // with it lands on that chapter (below).
  const filter = useSentenceFilter({
    results,
    filterOptions,
    context,
    edition,
    topicChoice: false,
  });
  // Each chapter shows only what fits the sentence; null: nothing is set.
  const matches = useMemo(() => {
    if (!filter.isSet)
      return new Map<string, StoryMatch | null>(
        stories.map((story) => [story.id, null]),
      );
    const ids = new Set(filter.matches.map((result) => result.id));
    return new Map<string, StoryMatch | null>(
      stories.map((story) => [
        story.id,
        {
          results: story.results.filter((result) => ids.has(result.id)),
          units: story.units.filter((unit) =>
            unit.results.some((result) => ids.has(result.id)),
          ),
        },
      ]),
    );
  }, [stories, filter.isSet, filter.matches]);
  // With a filter: only chapters with matches, still in report order (the
  // strip above them keeps that order too).
  const shown = useMemo(() => {
    if (!filter.isSet) return stories;
    return stories.filter((story) => matches.get(story.id)?.results.length);
  }, [stories, matches, filter.isSet]);
  const counts = useMemo(
    () =>
      new Map(
        stories.map((story) => [
          story.id,
          matches.get(story.id)?.results.length ?? story.results.length,
        ]),
      ),
    [stories, matches],
  );
  const empty = stories.filter((story) => !shown.includes(story));
  // Until the filter has read the URL, nothing is muted (no flash).
  const muted = new Set(
    filter.isSet && filter.ready ? empty.map((story) => story.id) : [],
  );
  const matchIds = useMemo(
    () =>
      filter.isSet ? new Set(filter.matches.map((result) => result.id)) : null,
    [filter.isSet, filter.matches],
  );
  const scopeNote = useMemo(() => {
    const all = allSecretariatMoney(budget);
    return all ? resultsScopeNote(all) : null;
  }, [budget]);
  // Every chapter is a priority area (buildStories stops on another area).
  const photoStories = stories.length;
  const filteredLead =
    shown.length === 0
      ? "No priority area"
      : shown.length === 1
        ? shown[0].title
        : `${numberWords[shown.length] ?? shown.length} priority areas`;

  // A chapter chip changes the whole sentence; keep that chapter where the
  // reader sees it while the chapters above it change.
  // The filter updates in more than one render (the matches are deferred),
  // so the anchor holds for a moment and is applied after each of them.
  const anchor = useRef<{ id: string; top: number; until: number } | null>(
    null,
  );
  const keepInView = useCallback((id: string) => {
    const element = document.getElementById(id);
    if (element)
      anchor.current = {
        id,
        top: element.getBoundingClientRect().top,
        until: performance.now() + 1500,
      };
  }, []);
  useLayoutEffect(() => {
    const saved = anchor.current;
    if (!saved) return;
    if (performance.now() > saved.until) {
      anchor.current = null;
      return;
    }
    const element = document.getElementById(saved.id);
    if (element)
      window.scrollBy({
        top: element.getBoundingClientRect().top - saved.top,
        behavior: "instant",
      });
  });

  const root = useRef<HTMLDivElement>(null);
  useBleedWidth(root);

  // The chapter dots appear once the reader has passed the strip.
  const strip = useRef<HTMLDivElement>(null);
  const [barVisible, setBarVisible] = useState(false);
  useEffect(() => {
    const element = strip.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setBarVisible(
          !entry.isIntersecting && entry.boundingClientRect.top < 0,
        ),
      { rootMargin: "-120px 0px 0px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const [current, setCurrent] = useState<string | null>(null);
  const jumping = useRef<number | null>(null);
  const jump = useCallback((id: string) => {
    const element = document.getElementById(id);
    if (!element) return;
    setCurrent(id);
    // Keep the clicked chapter current while the smooth scroll runs.
    if (jumping.current) window.clearTimeout(jumping.current);
    jumping.current = window.setTimeout(() => (jumping.current = null), 1000);
    element.scrollIntoView({
      behavior: reducedMotion() ? "auto" : "smooth",
      block: "start",
    });
    history.replaceState(null, "", `#${id}`);
  }, []);

  // A link with ?about=<area> (the home tiles) lands on that chapter, once
  // the filter has read the URL; all chapters stay. Then `?about=x` becomes
  // `#chapter` (replace, no history entry). The page pads anchors by the
  // header height (scroll-padding); the chapter's scroll-margin adds only
  // the bar.
  const chapterSlugs = useMemo(
    () =>
      stories.map((story) => ({
        id: story.id,
        slugs: [
          slugify(areaShortName(story.name, context)),
          slugify(story.name),
          // Older links used the previous short names.
          ...context.priorities
            .filter((priority) => priority.name === story.name)
            .map((priority) => slugify(priority.shortName)),
        ],
      })),
    [stories, context],
  );
  const landed = useRef(false);
  useEffect(() => {
    if (landed.current || !filter.ready) return;
    landed.current = true;
    if (!new URLSearchParams(window.location.search).has("about")) return;
    const id = landingChapter(window.location.search, chapterSlugs);
    const element = id ? document.getElementById(id) : null;
    element?.scrollIntoView({ behavior: "instant", block: "start" });
    history.replaceState(
      null,
      "",
      landedUrl(window.location, element ? id : null),
    );
    window.dispatchEvent(new Event(urlChangeEvent));
  }, [filter.ready, chapterSlugs]);

  // The Deliverables tab carries the area of the chapter in view (`about`
  // is not in this view's URL).
  const currentAbout = chapterAbout(current, chapterSlugs);
  useEffect(() => {
    setPageCarry(currentAbout ? { about: currentAbout } : null);
    return () => setPageCarry(null);
  }, [currentAbout]);

  useEffect(() => {
    const update = () => {
      if (jumping.current) return;
      const offset = headerHeight() + barHeight + window.innerHeight * 0.35;
      let found: string | null = null;
      for (const section of document.querySelectorAll<HTMLElement>(
        "[data-story]",
      )) {
        if (section.getBoundingClientRect().top <= offset) found = section.id;
        else break;
      }
      setCurrent(found);
    };
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <ResultNavProvider open={openResult}>
      <div ref={root} className={styles.root}>
        <StoryNav
          stories={shown}
          current={current}
          visible={barVisible}
          onJump={jump}
          context={context}
        />

        <header className="pt-2 pb-6 sm:pt-4 sm:pb-8">
          <Eyebrow>The year in review</Eyebrow>
          {filter.isSet && filter.ready ? (
            // With a filter the title says what is left (F5): the priority
            // areas; one area: its name; none: so.
            <DisplayTitle lead={filteredLead} className="mt-3 max-w-5xl">
              {" "}
              {shown.length === 0
                ? "has results that fit this sentence"
                : `· ${filter.matches.length.toLocaleString("en")} ${shown.length === 1 ? "" : "matching "}${filter.matches.length === 1 ? "result" : "results"}`}
            </DisplayTitle>
          ) : (
            <DisplayTitle
              lead={`${numberWords[photoStories] ?? photoStories} priority areas`}
              className="mt-3 max-w-5xl"
            >
              {/* No break before the dash (S2). */}
              {
                "\u00a0— the results, who they serve, and the programmes behind them"
              }
            </DisplayTitle>
          )}
          {/* The one source of the result texts, figures and tables (e). */}
          <p className="mt-3 max-w-[65ch] text-sm text-muted-foreground">
            Source of the results: the proposed programme budget for {edition} (
            {budgetDocumentSymbol(edition)}), with the programme performance in{" "}
            {edition - 2}. Each text cites its section, paragraphs and page.
          </p>
        </header>

        {/* The compact sentence (C4), sticky under the site header, on a
            full-width band of the page colour with a hairline below, like
            the header (no shadow; see .stickyBar). */}
        <div
          className={cn(styles.stickyBar, "sticky z-30 py-2")}
          style={{ top: belowHeader }}
        >
          <SentenceFilter filter={filter} variant="compact" />
        </div>

        {/* One compact pill per chapter, the same with and without a
            filter; the large photo tiles are on the home page. */}
        <div ref={strip} className="pt-6 pb-10 sm:pt-8">
          <AreaStrip
            stories={stories}
            counts={filter.ready ? counts : null}
            muted={muted}
            onJump={jump}
          />
        </div>

        {shown.map((story, index) => (
          <Story
            key={story.id}
            story={story}
            match={matches.get(story.id) ?? null}
            filter={filter}
            eager={index === 0 && filter.isSet}
            scopeNote={index === 0 ? scopeNote : null}
            onBudget={openBudget}
            onAnchor={keepInView}
            edition={edition}
            budget={budget}
            mandates={mandates}
            context={context}
          />
        ))}

        {filter.isSet && empty.length > 0 && (
          <p className="mt-8 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-foreground/10 pt-5 text-sm text-muted-foreground">
            <span>
              {shown.length === 0
                ? "No area has matching results."
                : `${empty.length} other ${empty.length === 1 ? "area has" : "areas have"} no matching results:`}
            </span>
            {shown.length > 0 && (
              <span className="text-foreground/80">
                {empty.map((story) => story.title).join(" · ")}
              </span>
            )}
            <button
              type="button"
              onClick={() => filter.reset()}
              className="ms-auto rounded-full px-3 py-1 font-medium text-un-blue-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Show all results
            </button>
          </p>
        )}
        <section
          aria-labelledby="budget-entry"
          className="mt-16 border-t border-foreground/20 pt-8"
        >
          <h2
            id="budget-entry"
            className="text-2xl font-bold tracking-tight text-foreground"
          >
            The same results by budget section
          </h2>
          <p className="mt-2 max-w-[65ch] text-base text-foreground/75">
            The programme budget orders the work in parts and sections, then by
            office, programme and subprogramme. Walk down that structure to each
            programme&apos;s objective, strategy, money and results.
          </p>
          <ActionPill
            variant="primary"
            className="mt-5"
            onClick={(event) =>
              openBudget({ kind: "budget" }, event.currentTarget)
            }
          >
            Browse by budget section
          </ActionPill>
        </section>

        {oldLink && (
          <OldResultLink
            id={oldLink}
            known={resultById}
            onFound={(id) => {
              setOldLink(null);
              setNav({
                stack: [{ level: { kind: "result", id } }],
                opener: null,
              });
            }}
            onDismiss={() => setOldLink(null)}
          />
        )}
        {nav &&
          top &&
          (top.level.kind === "result" ? (
            (() => {
              const result = resultById.get(top.level.id);
              if (!result) throw new Error(`Unknown result ${top.level.id}`);
              const unit = unitByKey.get(programmeUnitKey(result));
              if (!unit)
                throw new Error(`No programme unit for result ${result.id}`);
              return (
                <ResultDetailPanel
                  result={result}
                  context={context}
                  edition={edition}
                  query={filter.state.query}
                  related={unit.results}
                  onOpenResult={(next) => openResult(next, null)}
                  onOpenResultId={openResultId}
                  open
                  onOpenChange={(next) => !next && setNav(null)}
                  onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    if (nav.opener?.isConnected) nav.opener.focus();
                    else fallbackFocus(top.level)?.focus();
                  }}
                  trail={
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      {nav.stack.length > 1 && <BackLink onBack={back} />}
                      <Trail steps={resultTrail(unit)} onStep={go} />
                    </div>
                  }
                />
              );
            })()
          ) : (
            <BudgetPanel
              stack={nav.stack.map((entry) => entry.level)}
              tree={tree}
              units={allUnits}
              stories={stories}
              matches={matchIds}
              query={filter.state.query}
              returnFocus={nav.opener ?? (() => fallbackFocus(top.level))}
              onOpen={go}
              onBack={back}
              onClose={() => setNav(null)}
              edition={edition}
              budget={budget}
              mandates={mandates}
              context={context}
            />
          ))}
      </div>
    </ResultNavProvider>
  );
}
