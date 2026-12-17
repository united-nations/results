"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Landmark } from "lucide-react";
import { cn } from "@/lib/utils";
import { SearchEverywhereButton } from "@/components/search/SearchEverywhereButton";
import { belowHeader, headerHeight } from "@/components/site/header-offset";
import type { VariantProps } from "../types";
import { SentenceFilter, useSentenceFilter } from "../shared/sentence";
import { isSentenceSet, slugify } from "../shared/sentence/sentence-filter";
import {
  updateUrlParams,
  urlChangeEvent,
  useUrlSearch,
} from "../shared/sentence/url-state";
import { areaShortName } from "@/components/look/area";
import { ActionPill, beneficiaryLabel } from "@/components/look";
import { buildProgrammeUnits } from "../shared/units";
import { BudgetPanel, Trail, resultTrail } from "./BudgetPanel";
import { PanelNav } from "./Drawer";
import {
  AllUnitsProvider,
  ResultNavProvider,
  type OpenResult,
} from "./ResultNav";
import { ResultDetailPanel } from "../shared/card";
import { ReachPlaceProvider } from "../shared/card/reach-place";
import { placeVersionFrom } from "../ResultsPrototypeBar";
import { openBudgetEvent } from "@/components/site/BudgetBrowserLink";
import { programmeUnitKey } from "@/lib/secretariat-context";
import { budgetTree, buildStories, type BudgetLevel } from "./model";
import { officeLevelFor } from "./office-level";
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
import { Story } from "./Story";
import { MatchList, listCountText, type AreaMatch } from "./MatchList";
import {
  focusAfterSwitch,
  listChanged,
  matchKey,
  pillAreaFor,
  scrollsToListStart,
  type PendingPill,
} from "./mode-switch";
import { StoryNav } from "./StoryNav";
import styles from "./stories.module.css";

/** Space under the site header taken by the sticky sentence bar (0.5rem +
 * 3.5rem + 0.5rem). Chapters use it as scroll-margin-top (4.5rem). */
const barHeight = 72;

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

/** The control in the sentence bar that takes focus when the focused one
 * went away (Reset): the search field, or on phones the summary button. */
function barFocusTarget(bar: HTMLElement | null) {
  const visible = [
    ...(bar?.querySelectorAll<HTMLElement>(
      "input[data-query-search], button",
    ) ?? []),
  ].filter((element) => element.getClientRects().length > 0);
  return (
    visible.find((element) => element.matches("input")) ?? visible[0] ?? null
  );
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
  // The lead link "by budget section" (BudgetBrowserLink) opens the
  // browser in place; the panel effect below writes ?budget=1 and keeps
  // the rest of the query.
  useEffect(() => {
    const onOpen = (event: Event) => {
      event.preventDefault();
      openBudget(
        { kind: "budget" },
        (event as CustomEvent<HTMLElement>).detail ?? null,
      );
    };
    window.addEventListener(openBudgetEvent, onOpen);
    return () => window.removeEventListener(openBudgetEvent, onOpen);
  }, [openBudget]);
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
  // Two modes (owner, 7 Dec 2026): the priority area is the scroll
  // structure, the other blanks and the search are filters.
  // - Browse (nothing set): one photo chapter per area.
  // - List (a filter or a search): one compact list of the matches,
  //   grouped by area in report order (MatchList.tsx).
  // The mode follows a deferred copy of the choices, the copy that
  // filter.matches follows, so the list never shows the matches of the
  // choices before (from browse: every result).
  const settled = useDeferredValue(filter.state);
  const listMode = filter.ready && isSentenceSet(settled);
  const settledWho = useRef(settled.who);
  useLayoutEffect(() => {
    settledWho.current = settled.who;
  });
  const groups = useMemo<AreaMatch[]>(() => {
    if (!listMode) return [];
    const ids = new Set(filter.matches.map((result) => result.id));
    return stories
      .map((story) => ({
        story,
        results: story.results.filter((result) => ids.has(result.id)),
        units: story.units.filter((unit) =>
          unit.results.some((result) => ids.has(result.id)),
        ),
      }))
      .filter((group) => group.results.length > 0);
  }, [listMode, stories, filter.matches]);
  // The areas on the page: all chapters, or the groups with matches (the
  // strip and the dots keep report order).
  const shown = listMode ? groups.map((group) => group.story) : stories;
  const counts = useMemo(() => {
    const matched = new Map(
      groups.map((group) => [group.story.id, group.results.length]),
    );
    return new Map(
      stories.map((story) => [
        story.id,
        listMode ? (matched.get(story.id) ?? 0) : story.results.length,
      ]),
    );
  }, [stories, groups, listMode]);
  const empty = stories.filter((story) => !shown.includes(story));
  const muted = new Set(empty.map((story) => story.id));
  const matchIds = useMemo(
    () =>
      listMode ? new Set(filter.matches.map((result) => result.id)) : null,
    [listMode, filter.matches],
  );
  // One country as the place (ISO2 code): the list starts with the
  // results for it (MatchList.tsx).
  const listPlace = useMemo(() => {
    const code = settled.where;
    if (!code || !/^[A-Z]{2}$/.test(code)) return null;
    const name = filterOptions.location.find(
      (option) => option.value === code,
    )?.label;
    if (!name) throw new Error(`No name for the place ${code}`);
    return { code, name };
  }, [settled.where, filterOptions.location]);
  const listTotal = groups.reduce(
    (sum, group) => sum + group.results.length,
    0,
  );
  // One country in the list by reach (country filter V1; the extended
  // profile also has the layout before, ?view=areas): two sections
  // instead of the area groups, so the strip, the dots and the "other
  // areas" line have nothing to point to.
  const reachList =
    listMode && listPlace !== null && placeVersionFrom(search) === "reach";
  // The global results under the list by reach show on request, for one
  // country: another country starts without them.
  const [globalFor, setGlobalFor] = useState<string | null>(null);
  const showGlobal = reachList && globalFor === listPlace.code;
  const globalExtra =
    showGlobal && filter.globalMatches.length > 0
      ? `+ ${filter.globalMatches.length.toLocaleString("en")} global`
      : undefined;

  const root = useRef<HTMLDivElement>(null);
  useBleedWidth(root);

  // The chapter dots appear once the reader has passed the strip; above
  // the first chapter title they show the area names (expanded).
  const listStart = useRef<HTMLDivElement>(null);
  const [pastStrip, setPastStrip] = useState(false);
  useEffect(() => {
    const element = listStart.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setPastStrip(
          !entry.isIntersecting && entry.boundingClientRect.top < 0,
        ),
      { rootMargin: "-120px 0px 0px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const firstArea = shown[0]?.id;
  const [navState, setNavState] = useState<"hidden" | "expanded" | "compact">(
    "hidden",
  );
  useLayoutEffect(() => {
    const heading = root.current?.querySelector("[data-story] h2");
    if (!heading) return;
    const update = () => {
      // On tall screens the first title can already be visible at load.
      // Keep the names through the initial scroll in that case.
      const compact =
        window.scrollY >= 160 &&
        heading.getBoundingClientRect().bottom <= window.innerHeight;
      setNavState(
        window.scrollY <= 0 ? "hidden" : compact ? "compact" : "expanded",
      );
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    const observer = new IntersectionObserver(update);
    observer.observe(heading);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [firstArea, listMode, reachList]);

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
  // Back/Forward or the site search to `?about=` on this page lands again,
  // once the chapters show (the search clears the filter).
  const [landing, setLanding] = useState(0);
  useEffect(() => {
    const onPopState = () => {
      if (!new URLSearchParams(window.location.search).has("about")) return;
      landed.current = false;
      setLanding((count) => count + 1);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  useEffect(() => {
    if (landed.current || !filter.ready || (landing > 0 && listMode)) return;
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
  }, [filter.ready, chapterSlugs, landing, listMode]);

  // The Deliverables tab carries the area of the chapter in view (`about`
  // is not in this view's URL).
  const currentAbout = chapterAbout(current, chapterSlugs);
  useEffect(() => {
    setPageCarry(currentAbout ? { about: currentAbout } : null);
    return () => setPageCarry(null);
  }, [currentAbout]);

  // Mode switch (below): the place in the chapters to come back to, kept
  // by the scroll spy while the chapters show: the chapter in view and how
  // far the window top is past its top (or the scroll position above the
  // first chapter). Next.js leaves scroll restoration to the browser, which
  // on Back restores a position of the shorter list, so the view does it.
  const browseSpot = useRef<{ id: string | null; offset: number } | null>(null);
  const listModeRef = useRef(listMode);

  useEffect(() => {
    const update = () => {
      if (jumping.current) return;
      const offset = headerHeight() + barHeight + window.innerHeight * 0.35;
      let found: HTMLElement | null = null;
      for (const section of document.querySelectorAll<HTMLElement>(
        "[data-story]",
      )) {
        if (section.getBoundingClientRect().top <= offset) found = section;
        else break;
      }
      setCurrent(found?.id ?? null);
      if (!listModeRef.current)
        browseSpot.current = found
          ? { id: found.id, offset: -found.getBoundingClientRect().top }
          : { id: null, offset: window.scrollY };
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

  // The last focused element, and whether it was in the sentence bar: a
  // switch can remove it (Reset, Back), and focus must not fall to <body>.
  const bar = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<{ element: Element; inBar: boolean } | null>(null);
  useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      if (event.target instanceof Element)
        lastFocus.current = {
          element: event.target,
          inBar: bar.current?.contains(event.target) ?? false,
        };
    };
    // A click on plain text (or a Safari click on a button) moves no
    // focus: an older focused element must not count after it.
    const onPointer = (event: PointerEvent) => {
      if (
        !(event.target instanceof Element) ||
        !event.target.closest(
          "a[href], button, input, select, textarea, [tabindex]",
        )
      )
        lastFocus.current = null;
    };
    document.addEventListener("focusin", onFocus);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  // A "Who it serves" pill sets "for" for the whole page (the sentence
  // shows it); the list then opens at the pill's area.
  const pendingPill = useRef<PendingPill | null>(null);
  const setFilter = filter.set;
  const chooseWho = useCallback(
    (storyId: string, value: string) => {
      pendingPill.current = { area: storyId, who: value };
      setFilter({ who: value });
    },
    [setFilter],
  );
  // A pill whose click ended in the chapters (Back before the list showed,
  // or a value the filter cleaned out) must not act at a later switch.
  useEffect(() => {
    if (filter.ready && !listMode && settled === filter.state)
      pendingPill.current = null;
  }, [filter.ready, listMode, settled, filter.state]);
  // A hash on load can name a group of a shared list link; after the load,
  // a hash is a place in the chapters (landing, dots, strip).
  const atLoad = useRef(true);
  useEffect(() => {
    if (filter.ready) atLoad.current = false;
  }, [filter.ready]);

  // Each switch, whatever its source (typing, a blank, a pill, the phone
  // sheet, Reset, Back): place the reader at once, after the new mode has
  // rendered and before it paints.
  // - To the list: a pill goes to its area's group and focuses its
  //   heading; any other source goes to the list start (the count and the
  //   strip) when the reader is further down. Focus stays in the field.
  // - To the chapters: back to the place the reader left.
  useLayoutEffect(() => {
    if (listModeRef.current === listMode) return;
    listModeRef.current = listMode;
    const loading = atLoad.current;
    const active = document.activeElement;
    const last = lastFocus.current;
    const area = listMode
      ? pillAreaFor(pendingPill.current, settledWho.current)
      : null;
    pendingPill.current = null;
    const focus = focusAfterSwitch({
      pill: area !== null,
      lost:
        (active === null || active === document.body) &&
        last !== null &&
        !last.element.isConnected,
      lastInBar: last?.inBar ?? false,
      dialogOpen: document.querySelector('[role="dialog"]') !== null,
    });
    let heading: HTMLElement | null = null;
    if (area) {
      const group = document.getElementById(area);
      heading = document.getElementById(`${area}-heading`);
      // pillAreaFor checked that the list has the pill's group, and every
      // result of a pill's group is in its area: a missing group is a
      // data error, so it fails loudly (also in production).
      if (!group || !heading)
        throw new Error(`The result list has no group for ${area}`);
      group.scrollIntoView({ block: "start", behavior: "instant" });
    } else if (listMode) {
      // A shared link of the list with an area (`?q=water#story-x`, the
      // strip writes the hash) opens at that group. Later, a hash left by
      // the chapters names no place in the list: it goes.
      const hash = window.location.hash.startsWith("#story-")
        ? window.location.hash.slice(1)
        : null;
      const linked = loading && hash ? hash : null;
      const group = linked ? document.getElementById(linked) : null;
      const start = listStart.current;
      if (group) group.scrollIntoView({ block: "start", behavior: "instant" });
      else if (
        start &&
        scrollsToListStart(
          start.getBoundingClientRect().top,
          headerHeight() + barHeight,
        )
      )
        start.scrollIntoView({ block: "start", behavior: "instant" });
      // The "For <country>" heading leads when the list has it.
      heading =
        document.getElementById("place-heading") ??
        document.querySelector<HTMLElement>("[data-story] h2");
      if (hash && !group)
        history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search,
        );
    } else {
      const spot = browseSpot.current;
      const chapter = spot?.id ? document.getElementById(spot.id) : null;
      if (spot && chapter) {
        window.scrollTo({
          top:
            chapter.getBoundingClientRect().top + window.scrollY + spot.offset,
          behavior: "instant",
        });
        heading = document.getElementById(`${chapter.id}-heading`);
      } else if (spot)
        window.scrollTo({ top: spot.offset, behavior: "instant" });
    }
    if (focus === "group" || focus === "heading")
      (heading ?? barFocusTarget(bar.current))?.focus({ preventScroll: true });
    else if (focus === "bar") barFocusTarget(bar.current)?.focus();
  }, [listMode]);

  // Further changes in the list (another blank, more words): the new first
  // matches are in view.
  const matchesKey = useMemo(
    () => matchKey(filter.matches.map((result) => result.id)),
    [filter.matches],
  );
  const listKey = listMode ? matchesKey : null;
  const seenListKey = useRef(listKey);
  useLayoutEffect(() => {
    const before = seenListKey.current;
    seenListKey.current = listKey;
    if (!listChanged(before, listKey)) return;
    const start = listStart.current;
    if (
      start &&
      scrollsToListStart(
        start.getBoundingClientRect().top,
        headerHeight() + barHeight,
      )
    )
      start.scrollIntoView({
        block: "start",
        behavior: reducedMotion() ? "instant" : "smooth",
      });
  }, [listKey]);

  return (
    <ResultNavProvider open={openResult}>
      <AllUnitsProvider units={allUnits}>
        {/* The reach badge of every card names the place filter's country
            ("Argentina + 4 others"), also in the side panels. */}
        <ReachPlaceProvider place={listMode ? listPlace : null}>
          <div ref={root} className={styles.root}>
            <StoryNav
              stories={reachList ? [] : shown}
              current={current}
              muted={muted}
              visible={pastStrip && navState !== "hidden"}
              expanded={navState === "expanded"}
              onJump={jump}
              context={context}
            />

            {/* The compact sentence (C4), sticky under the site header, on a
            full-width band of the page colour with a hairline below, like
            the header (no shadow; see .stickyBar). */}
            <div
              ref={bar}
              className={cn(styles.stickyBar, "sticky z-30 py-2")}
              style={{ top: belowHeader }}
            >
              <SentenceFilter
                filter={filter}
                variant="compact"
                countExtra={globalExtra}
              />
            </div>

            {/* One compact pill per area, the same in both modes; the large
            photo tiles are on the home page. In the list, the strip is
            its index and the count line its total. The list start: the
            page scrolls here after a change. */}
            <div
              ref={listStart}
              className="pt-6 pb-10 sm:pt-8"
              style={{ scrollMarginTop: "4.5rem" }}
            >
              {listMode && listTotal > 0 && (
                <p
                  className={cn(
                    "text-sm text-foreground/75 tabular-nums",
                    !reachList && "mb-4",
                  )}
                >
                  {listCountText(
                    listTotal,
                    groups.length,
                    reachList ? listPlace.name : null,
                  )}
                  {globalExtra && ` ${globalExtra}`}
                </p>
              )}
              {!reachList && (
                <AreaStrip
                  stories={stories}
                  counts={filter.ready ? counts : null}
                  muted={muted}
                  onJump={jump}
                  // The budget browser, after the nine areas (owner, 16 Dec
                  // 2026: not in the filter bar, not at the page end).
                  after={
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={(event) =>
                        openBudget({ kind: "budget" }, event.currentTarget)
                      }
                      className={cn(
                        styles.lift,
                        "flex items-center gap-3 rounded-full bg-white py-1.5 ps-1.5 pe-4 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      )}
                    >
                      <span className="grid size-10 place-items-center rounded-full bg-un-blue text-white">
                        <Landmark aria-hidden className="size-5" />
                      </span>
                      <span className="text-sm leading-tight">
                        <span className="block font-semibold text-un-blue-text">
                          Or browse by budget section
                        </span>
                        <span className="block text-foreground/70">
                          The same results
                        </span>
                      </span>
                    </button>
                  }
                />
              )}
            </div>

            {listMode && groups.length === 0 ? (
              // Nothing matches: say so plainly, with the way out.
              <div className="border-t border-foreground/15 pt-8">
                <p className="text-2xl font-light text-foreground">
                  {settled.query.trim()
                    ? `No results for “${settled.query.trim()}”.`
                    : "No results match this sentence."}
                </p>
                <p className="mt-2 text-base text-foreground/75">
                  Try other words, or change a blank in the sentence above.
                </p>
                <ActionPill
                  variant="primary"
                  className="mt-5"
                  onClick={() => filter.reset()}
                >
                  Show all results
                </ActionPill>
                {settled.query.trim() && (
                  <p className="mt-5 text-base">
                    <SearchEverywhereButton query={settled.query} />
                  </p>
                )}
              </div>
            ) : listMode ? (
              <MatchList
                groups={groups}
                place={listPlace}
                layout={placeVersionFrom(search)}
                globals={filter.globalMatches}
                showGlobal={showGlobal}
                onShowGlobal={() => setGlobalFor(listPlace?.code ?? null)}
                query={settled.query.trim()}
                // The settled group (the list's); the bar's label only when
                // the bar shows the same group.
                forWhom={
                  settled.who === null
                    ? null
                    : settled.who === filter.state.who
                      ? filter.display.who
                      : beneficiaryLabel(settled.who)
                }
                onBudget={openBudget}
                edition={edition}
                budget={budget}
                mandates={mandates}
                context={context}
              />
            ) : (
              stories.map((story) => (
                <Story
                  key={story.id}
                  story={story}
                  ready={filter.ready}
                  onChooseWho={chooseWho}
                  onBudget={openBudget}
                  edition={edition}
                  budget={budget}
                  mandates={mandates}
                  context={context}
                />
              ))
            )}

            {listMode && !reachList && shown.length > 0 && empty.length > 0 && (
              <p className="mt-8 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-foreground/10 pt-5 text-sm text-muted-foreground">
                <span>
                  {`${empty.length} other ${empty.length === 1 ? "area has" : "areas have"} no matching results:`}
                </span>
                <span className="text-foreground/80">
                  {empty.map((story) => story.title).join(" · ")}
                </span>
                <button
                  type="button"
                  onClick={() => filter.reset()}
                  className="ms-auto rounded-full px-3 py-1 font-medium text-un-blue-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  Show all results
                </button>
              </p>
            )}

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
                  if (!result)
                    throw new Error(`Unknown result ${top.level.id}`);
                  const unit = unitByKey.get(programmeUnitKey(result));
                  if (!unit)
                    throw new Error(
                      `No programme unit for result ${result.id}`,
                    );
                  return (
                    <ResultDetailPanel
                      result={result}
                      context={context}
                      edition={edition}
                      query={filter.state.query}
                      related={unit.results}
                      onOpenResult={(next) => openResult(next, null)}
                      onOpenResultId={openResultId}
                      onOpenProgramme={go}
                      open
                      onOpenChange={(next) => !next && setNav(null)}
                      onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        if (nav.opener?.isConnected) nav.opener.focus();
                        else fallbackFocus(top.level)?.focus();
                      }}
                      trail={
                        <PanelNav
                          onBack={nav.stack.length > 1 ? back : undefined}
                          trail={
                            <Trail
                              steps={resultTrail(
                                unit,
                                officeLevelFor(unit, allUnits),
                              )}
                              onStep={go}
                            />
                          }
                        />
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
        </ReachPlaceProvider>
      </AllUnitsProvider>
    </ResultNavProvider>
  );
}
