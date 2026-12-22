"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { SearchEverywhereButton } from "@/components/search/SearchEverywhereButton";
import { belowHeader, headerHeight } from "@/components/site/header-offset";
import type { VariantProps } from "../types";
import { SentenceFilter, useSentenceFilter } from "../shared/sentence";
import { isSentenceSet, slugify } from "../shared/sentence/sentence-filter";
import {
  customHistoryState,
  updateUrlParams,
  useUrlSearch,
} from "../shared/sentence/url-state";
import { areaShortName } from "@/components/look/area";
import type { PanelBackTarget } from "@/components/look/SidePanel";
import { ActionPill } from "@/components/look";
import {
  buildProgrammeUnits,
  entityLabel,
  shortEntityName,
  type ProgrammeUnit,
} from "../shared/units";
import { BudgetPanel, Trail } from "./BudgetPanel";
import { PanelNav } from "./Drawer";
import { PanelShellProvider } from "@/components/look/SidePanel";
import {
  AllUnitsProvider,
  PanelNavProvider,
  type OpenUnit,
  type ShowArea,
  ResultNavProvider,
  type OpenResult,
} from "./ResultNav";
import { ResultDetailPanel } from "../shared/card";
import { resultTitles } from "../shared/card/describe";
import { formatBudgetHeading } from "@/lib/budget-text";
import { ReachPlaceProvider } from "../shared/card/reach-place";
import { peacekeepingFrom } from "../PeacekeepingBar";
import {
  mergePeacekeepingOptions,
  programmeBudgetRoot,
} from "@/lib/peacekeeping-options";
import { openBudgetEvent } from "@/components/site/BudgetBrowserLink";
import { programmeUnitKey } from "@/lib/secretariat-context";
import { budgetTree, buildStories, type BudgetLevel } from "./model";
import {
  budgetPath,
  canonicalLevel,
  missionPath,
  resultStep,
  subprogrammeLabel,
} from "./office-level";
import { chapterAbout } from "./landing";
import { areaTopic, oldAreaAbout, type AreaRef } from "./area-filter";
import { setPageCarry } from "@/components/site/page-carry";
import {
  fallbackFocusId,
  panelDepth,
  panelDepthKey,
  panelFromSearch,
  panelOnPopstate,
  panelPatch,
  panelStep,
  sameTop,
} from "./panel-url";
import { AreaResults } from "./AreaResults";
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

type BrowseSpot = { id: string | null; offset: number };

/** The chapter in the top quarter below the sticky filters (`top`). */
function chapterInView(sections: NodeListOf<HTMLElement>, top: number) {
  const offset = top + (window.innerHeight - top) * 0.25;
  let found: HTMLElement | null = null;
  for (const section of sections) {
    const y = section.getBoundingClientRect().top;
    if (y > offset) break;
    found = section;
    // A short filtered group may share the top quarter with the next one.
    if (Math.abs(y - top) <= 4) break;
  }
  return found;
}

/** The place in the chapters: the chapter in view and how far the window
 * top is past its top, or the scroll position above the first chapter. */
function spotOf(chapter: HTMLElement | null): BrowseSpot {
  return chapter
    ? { id: chapter.id, offset: -chapter.getBoundingClientRect().top }
    : { id: null, offset: window.scrollY };
}

function spotNow(container: HTMLElement, top: number): BrowseSpot {
  return spotOf(
    chapterInView(container.querySelectorAll<HTMLElement>("[data-story]"), top),
  );
}

type NavEntry = {
  level: BudgetLevel;
  /** The row this level was left from (its data-nav-key). */
  focus?: string;
  /** The panel depth of its history entry, once written. */
  depth?: number;
};

type NavState = {
  stack: NavEntry[];
  opener: HTMLElement | null;
  leave?: () => void;
  /** The panel took the place of another one (no slide-in). */
  handover: boolean;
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

/** An entity by its acronym (a short name when it has none). */
const entityTarget = (entity: ProgrammeUnit["entity"]): PanelBackTarget => ({
  label: shortEntityName(entityLabel(entity)),
  title: entity.name,
});

export default function View(props: VariantProps) {
  const { context, edition, budget, mandates, peacekeeping } = props;
  // The panel on top is in the URL (?result=<id>, ?programme=<unitKey>,
  // ?office=, ?section=, ?budget=1). A link with it opens the panel; an
  // unknown programme fails below, as any unknown one does.
  const search = useUrlSearch();
  // Version "With peacekeeping" (?pk=with, preview only): the mission
  // results join the page, the budget filter gets two first levels.
  const withPk = !!peacekeeping && peacekeepingFrom(search);
  const results = useMemo(
    () =>
      withPk && peacekeeping
        ? [
            ...props.results.map((result) => ({
              ...result,
              budgetKeys: [programmeBudgetRoot, ...result.budgetKeys],
            })),
            ...peacekeeping.results,
          ]
        : props.results,
    [withPk, peacekeeping, props.results],
  );
  const filterOptions = useMemo(
    () =>
      withPk && peacekeeping
        ? mergePeacekeepingOptions(props.filterOptions, peacekeeping)
        : props.filterOptions,
    [withPk, peacekeeping, props.filterOptions],
  );
  const stories = useMemo(
    () => buildStories(results, context),
    [results, context],
  );

  // The budget browser (D4): every programme unit with results. The
  // budget panels show the programme budget only (missions have no
  // section or money there).
  const allUnits = useMemo(
    () => buildProgrammeUnits(results, context),
    [results, context],
  );
  const tree = useMemo(
    () =>
      budgetTree(
        allUnits.filter((unit) => !unit.headline.peacekeeping),
        budget,
      ),
    [allUnits, budget],
  );
  // A one-office section is its office (canonicalLevel): the path, Back
  // and the URL hold that level, never the section (review, 21 Dec 2026).
  const sectionMap = useMemo(
    () => new Map(tree.flatMap((part) => part.sections).map((s) => [s.id, s])),
    [tree],
  );
  const canon = useCallback(
    (level: BudgetLevel) => canonicalLevel(level, sectionMap),
    [sectionMap],
  );
  const sectionOf = (unit: ProgrammeUnit) => {
    const section = tree
      .flatMap((part) => part.sections)
      .find((entry) => entry.id === unit.section?.id);
    if (!section)
      throw new Error(`No budget section for programme unit ${unit.key}`);
    return section;
  };
  // Units and results of both lists always, so a shared link to a
  // peacekeeping result opens in either version.
  const unitByKey = useMemo(
    () =>
      new Map(
        (peacekeeping && !withPk
          ? [...allUnits, ...buildProgrammeUnits(peacekeeping.results, context)]
          : allUnits
        ).map((unit) => [unit.key, unit]),
      ),
    [allUnits, peacekeeping, withPk, context],
  );
  const panelUnits = useMemo(() => [...unitByKey.values()], [unitByKey]);
  const resultById = useMemo(
    () =>
      new Map(
        [...props.results, ...(peacekeeping?.results ?? [])].map((result) => [
          result.id,
          result,
        ]),
      ),
    [props.results, peacekeeping],
  );
  // One path of panels for the whole view (F6): budget levels and results.
  // Each entry keeps the row it was left from, so Back puts focus there.
  // `leave` closes a chapter panel the first result was opened from.
  // `handover`: the panel took the place of another one (no slide-in).
  const [nav, setNavState] = useState<NavState | null>(null);
  const navRef = useRef(nav);
  const setNav = useCallback((next: NavState | null) => {
    navRef.current = next;
    setNavState(next);
  }, []);
  // Browser history (A1): each step into a panel is a history entry with
  // `panelDepth` (panel-url.ts), so browser Back is the panel's Back and
  // the first Back after opening a panel closes it. The depth of the
  // current entry; a step back (path, "Back", close) goes back in the
  // history, and popstate then shows the panel (`pending`: what the step
  // asked for, and what runs after it).
  const depth = useRef(0);
  const pending = useRef<{
    stack: NavEntry[] | null;
    then?: () => void;
    /** performance.now() of the step. */
    at: number;
  } | null>(null);
  // Show the stack `stack` (null: no panel), writing the history step.
  const navigate = useCallback(
    (
      asked: NavEntry[] | null,
      options: {
        opener?: HTMLElement | null;
        leave?: () => void;
        then?: () => void;
      } = {},
    ) => {
      const stack =
        asked?.map((entry) => ({ ...entry, level: canon(entry.level) })) ??
        null;
      // A step back is under way (a second click on close or "Back"
      // before the popstate): going back again would overshoot, maybe
      // off the page. A popstate that never came stops blocking after 1 s.
      if (pending.current && performance.now() - pending.current.at < 1000)
        return;
      const current = navRef.current;
      const step = panelStep(
        current?.stack.map((entry) => entry.level) ?? [],
        stack?.map((entry) => entry.level) ?? [],
        depth.current,
        stack?.at(-1)?.depth,
      );
      if (step.kind === "go") {
        pending.current = {
          stack,
          then: options.then,
          at: performance.now(),
        };
        window.history.go(step.by);
        return;
      }
      const top = stack?.at(-1)?.level;
      const nextDepth = !stack
        ? 0
        : step.kind === "push"
          ? depth.current + 1
          : Math.max(depth.current, 1);
      const written = updateUrlParams(panelPatch(top), {
        push: step.kind === "push",
        state: { [panelDepthKey]: nextDepth },
      });
      if (written || step.kind === "replace") depth.current = nextDepth;
      setNav(
        stack
          ? {
              stack: stack.map((entry, index) =>
                index === stack.length - 1
                  ? { ...entry, depth: depth.current }
                  : entry,
              ),
              opener: current ? current.opener : (options.opener ?? null),
              leave: options.leave,
              handover: current !== null,
            }
          : null,
      );
      options.then?.();
    },
    [setNav, canon],
  );
  // Forward to a level, or back to it when it is already on the path.
  const go = useCallback(
    (asked: BudgetLevel) => {
      const level = canon(asked);
      const from = rowKey();
      navRef.current?.leave?.();
      const value = navRef.current;
      if (!value) {
        navigate([{ level }]);
        return;
      }
      const known = value.stack.findIndex((entry) =>
        sameLevel(entry.level, level),
      );
      if (known >= 0) {
        navigate(value.stack.slice(0, known + 1));
        return;
      }
      const stack = value.stack.map((entry, index) =>
        index === value.stack.length - 1 ? { ...entry, focus: from } : entry,
      );
      navigate([...stack, { level }]);
    },
    [navigate, canon],
  );
  const back = useCallback(() => {
    const value = navRef.current;
    if (value && value.stack.length > 1) navigate(value.stack.slice(0, -1));
  }, [navigate]);
  // Back names the panel it goes to (as on Open UN), by the short name of
  // the budget path ("Section 3", "DPPA", "Subprogramme 2", "Result 1");
  // the full title is in the tooltip (owner, 22 Dec 2026).
  const backTarget = (level: BudgetLevel): PanelBackTarget => {
    switch (level.kind) {
      case "budget":
        return { label: "Budget sections", title: "Browse by budget section" };
      case "section": {
        const section = sectionMap.get(level.id);
        if (!section) throw new Error(`No budget section ${level.id}`);
        return { label: `Section ${section.number}`, title: section.name };
      }
      case "office": {
        const unit = allUnits.find((entry) => entry.entity.id === level.entity);
        if (!unit) throw new Error(`No office ${level.entity}`);
        return entityTarget(unit.entity);
      }
      case "unit": {
        const unit = unitByKey.get(level.key);
        if (!unit) throw new Error(`No programme unit ${level.key}`);
        const number = subprogrammeLabel(unit);
        return number
          ? { label: number, title: unit.name }
          : entityTarget(unit.entity);
      }
      case "result": {
        const result = resultById.get(level.id);
        if (!result) throw new Error(`No result ${level.id}`);
        return {
          label: resultLabel(result),
          // As the result panel prints its title.
          title: formatBudgetHeading(resultTitles(result).title),
        };
      }
    }
  };
  /** The result as the last step of its path names it. */
  const resultLabel = (result: ProgrammeUnit["results"][number]) =>
    result.peacekeeping
      ? `Expected accomplishment ${result.peacekeeping.accomplishment.id}`
      : resultStep(result, edition);
  const before = nav?.stack.at(-2);
  const backTo = before ? backTarget(before.level) : undefined;
  // × and Escape: back to the page as it was before the panel.
  const close = useCallback(
    (then?: () => void) => navigate(null, { then }),
    [navigate],
  );
  // A level from the page (no panel shows, or a new path).
  const openLevel = useCallback(
    (level: BudgetLevel, opener: HTMLElement | null, leave?: () => void) => {
      if (navRef.current) go(level);
      else navigate([{ level }], { opener, leave });
    },
    [go, navigate],
  );
  const openResult = useCallback<OpenResult>(
    (result, opener, leave) =>
      openLevel({ kind: "result", id: result.id }, opener, leave),
    [openLevel],
  );
  const openUnit = useCallback<OpenUnit>(
    (unit, opener) => openLevel({ kind: "unit", key: unit.key }, opener),
    [openLevel],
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
      navigate([{ level }], { opener }),
    [navigate],
  );
  // The lead link "by budget section" (BudgetBrowserLink) opens the
  // browser in place (?budget=1, a history entry; the rest of the query
  // stays).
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
  // The panel on top is in the URL (?result=<id>, ?programme=<unitKey>,
  // ?office=, ?section=, ?budget=1). A link with it opens the panel; an
  // unknown programme fails below, as any unknown one does.
  // A `?result=` id this data does not have: a link from an earlier
  // import (F7). It opens through the alias table, or the page says that
  // the link is out of date (never a silent empty page).
  const [oldLink, setOldLink] = useState<string | null>(null);
  // Read the URL after mount, not during render (A2): on a client-side
  // navigation to this page (the site search) the address is not yet the
  // new one while the view renders. A panel link becomes two entries,
  // the page and the panel above it, so Back and close stay on the page.
  useEffect(() => {
    const here = window.location.search;
    const named = panelFromSearch(here);
    const level = named && named.kind !== "result" ? canon(named) : named;
    const known = panelDepth(window.history.state, here);
    if (level?.kind === "result" && !resultById.has(level.id)) {
      updateUrlParams(panelPatch(undefined), {
        state: { [panelDepthKey]: 0 },
      });
      depth.current = 0;
      // Once, after mount: the URL is only right then (see above).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOldLink(level.id);
      return;
    }
    if (!level) {
      // The whole state, Next.js keys included: this effect runs before
      // the router patches replaceState (which copies them), and an entry
      // without `__NA` makes Back to it reload the page.
      const state: unknown = window.history.state;
      window.history.replaceState(
        {
          ...(state && typeof state === "object" ? state : {}),
          [panelDepthKey]: 0,
        },
        "",
      );
      depth.current = 0;
      return;
    }
    if (typeof customHistoryState()[panelDepthKey] === "number") {
      depth.current = known;
      // An old link (?section= of a one-office section): the address of
      // the panel that shows.
      updateUrlParams(panelPatch(level));
    } else {
      updateUrlParams(panelPatch(undefined), {
        state: { [panelDepthKey]: 0 },
      });
      updateUrlParams(panelPatch(level), {
        push: true,
        state: { [panelDepthKey]: 1 },
      });
      depth.current = 1;
    }
    setNav({
      stack: [{ level, depth: depth.current }],
      opener: null,
      handover: false,
    });
    // Once, on mount: later changes come through popstate.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Back/Forward (and the site search on this page, which pushes and
  // sends popstate): show the panel the URL names, keeping the path.
  useEffect(() => {
    const onPopState = () => {
      const here = window.location.search;
      const from = depth.current;
      const to = panelDepth(window.history.state, here);
      depth.current = to;
      // An entry without a depth (the site search): keep it with it.
      if (typeof customHistoryState()[panelDepthKey] !== "number")
        window.history.replaceState(
          { ...customHistoryState(), [panelDepthKey]: to },
          "",
        );
      const asked = pending.current;
      pending.current = null;
      const current = navRef.current;
      const named = panelFromSearch(here);
      const level = named && named.kind !== "result" ? canon(named) : named;
      if (level?.kind === "result" && !resultById.has(level.id)) {
        setNav(null);
        setOldLink(level.id);
        return;
      }
      const askedTop = asked?.stack?.at(-1)?.level;
      if (
        asked &&
        (asked.stack === null
          ? level === null
          : level !== null &&
            askedTop !== undefined &&
            sameTop(askedTop, level))
      ) {
        setNav(
          asked.stack && current
            ? { ...current, stack: asked.stack, handover: true }
            : null,
        );
        asked.then?.();
        return;
      }
      const sync = panelOnPopstate(
        here,
        current?.stack.map((entry) => entry.level) ?? [],
        from,
        to,
      );
      // A one-office section (the site search links ?section=): the
      // office level on the stack, and its address in the URL.
      const synced =
        "level" in sync && sync.level.kind !== "result"
          ? canon(sync.level)
          : "level" in sync
            ? sync.level
            : null;
      if (synced && "level" in sync && synced !== sync.level)
        updateUrlParams(panelPatch(synced));
      if (sync.action === "close") setNav(null);
      else if (sync.action === "keep") {
        if (current && sync.length !== current.stack.length)
          setNav({
            ...current,
            stack: current.stack.slice(0, sync.length),
            handover: true,
          });
      } else if (sync.action === "push" && current)
        setNav({
          ...current,
          stack: [...current.stack, { level: synced!, depth: to }],
          handover: true,
        });
      else
        setNav({
          stack: [{ level: synced!, depth: to }],
          opener: current?.opener ?? null,
          handover: current !== null,
        });
      asked?.then?.();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [resultById, setNav, canon]);
  const top = nav?.stack.at(-1);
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
  // One area filter (owner, 18 Dec 2026, option B): the sentence's topic
  // (`about`) is the only area state. The bar offers it, the area pills
  // and "See all" set it, and a link with it (the home tiles) opens the
  // area's results.
  const filter = useSentenceFilter({
    results,
    filterOptions,
    context,
    edition,
    topicChoice: true,
    otherTopics: false,
  });
  const setFilter = filter.set;
  const activeTopic = filter.state.topic;

  // Mode switch (below): the place in the chapters to come back to, kept
  // by the scroll spy while the chapters show: the chapter in view and how
  // far the window top is past its top (or the scroll position above the
  // first chapter). Next.js leaves scroll restoration to the browser, which
  // on Back restores a position of the shorter list, so the view does it.
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const browseSpot = useRef<BrowseSpot | null>(null);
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
  const listModeRef = useRef(listMode);
  // The spot at the moment an area is chosen from the chapters (a pill or
  // "See all"). The spy's spot can move between the click and the list
  // (the deferred render); Back, which clears the area, returns here.
  const topicSpot = useRef<BrowseSpot | null>(null);
  const keepTopicSpot = useCallback(() => {
    if (listModeRef.current || !root.current) return;
    topicSpot.current = spotNow(
      root.current,
      headerHeight() + (bar.current?.offsetHeight ?? barHeight),
    );
  }, []);
  // A pill: the area as the topic, or none on a second click. One history
  // entry, as every other filter change.
  const toggleArea = useCallback(
    (area: AreaRef) => {
      keepTopicSpot();
      setFilter({ topic: areaTopic(area, activeTopic, { toggle: true }) });
    },
    [setFilter, activeTopic, keepTopicSpot],
  );
  // "See all" under a chapter: the same action, never a toggle.
  const showArea = useCallback<ShowArea>(
    (storyId) => {
      const story = stories.find((entry) => entry.id === storyId);
      if (!story) throw new Error(`Unknown area of work ${storyId}`);
      keepTopicSpot();
      setFilter({ topic: areaTopic(story, activeTopic, { toggle: false }) });
    },
    [stories, setFilter, activeTopic, keepTopicSpot],
  );
  // The area filter set: the area's results in place of the chapters or
  // the list (AreaResults), with every other filter applied.
  const topicStory = listMode
    ? (stories.find((story) => story.name === settled.topic) ?? null)
    : null;
  const topicId = topicStory?.id ?? null;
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
  // dots keep report order).
  const shown = listMode ? groups.map((group) => group.story) : stories;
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
  // One country in the list by reach (country filter V1): two sections
  // instead of the area groups, so the strip, the dots and the "other
  // areas" line have nothing to point to.
  const reachList = listMode && !topicStory && listPlace !== null;
  // The global results under the list by reach show on request, for one
  // country: another country starts without them.
  const [globalFor, setGlobalFor] = useState<string | null>(null);
  const showGlobal = reachList && globalFor === listPlace.code;
  const globalExtra =
    showGlobal && filter.globalMatches.length > 0
      ? `+ ${filter.globalMatches.length.toLocaleString("en")} global`
      : undefined;

  useBleedWidth(root);

  // The chapter dots appear once the chapters reach the sticky filters
  // (the area strip is above them).
  const listStart = useRef<HTMLDivElement>(null);
  const [navVisible, setNavVisible] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const jumping = useRef<string | null>(null);
  const jumpIdle = useRef(0);
  const jump = useCallback((id: string) => {
    const element = document.getElementById(id);
    if (!element) return;
    setCurrent(id);
    window.clearTimeout(jumpIdle.current);
    jumping.current = reducedMotion() ? null : id;
    element.scrollIntoView({
      behavior: jumping.current ? "smooth" : "instant",
      block: "start",
    });
    history.replaceState(null, "", `#${id}`);
  }, []);

  // The `about` slugs of each chapter (the first: the current form).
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

  // An old link with `?area=<chapter id>` (the area view before the area
  // filter) becomes `?about=<slug>` (replace, no history entry).
  useEffect(() => {
    const about = oldAreaAbout(window.location.search, stories, (name) =>
      slugify(areaShortName(name, context)),
    );
    if (about !== null) updateUrlParams({ area: null, about });
    // Once, on mount (a link from before the area filter).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The Deliverables tab carries the area of the chapter in view.
  const currentAbout = chapterAbout(current, chapterSlugs);
  useEffect(() => {
    setPageCarry(currentAbout ? { about: currentAbout } : null);
    return () => setPageCarry(null);
  }, [currentAbout]);

  useEffect(() => {
    const container = root.current;
    if (!container) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const top = headerHeight() + (bar.current?.offsetHeight ?? barHeight);
      const sections = container.querySelectorAll<HTMLElement>("[data-story]");
      // Only reveal the rail once the chapters reach the sticky filters.
      setNavVisible(
        sections.length > 0 &&
          sections[0].getBoundingClientRect().top <= top + 2 &&
          sections[sections.length - 1].getBoundingClientRect().bottom > top,
      );

      const found = chapterInView(sections, top);
      if (jumping.current && found?.id !== jumping.current) return;
      jumping.current = null;
      setCurrent(found?.id ?? null);
      if (!listModeRef.current) browseSpot.current = spotOf(found);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const settle = () => {
      jumping.current = null;
      schedule();
    };
    const onScroll = () => {
      // Keep the destination highlighted through intermediate chapters.
      // Recheck after the last scroll event if the jump was interrupted.
      if (jumping.current) {
        window.clearTimeout(jumpIdle.current);
        jumpIdle.current = window.setTimeout(settle, 140);
      }
      schedule();
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(container);
    settle();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("wheel", settle, { passive: true });
    window.addEventListener("touchstart", settle, { passive: true });
    return () => {
      observer.disconnect();
      window.clearTimeout(jumpIdle.current);
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("wheel", settle);
      window.removeEventListener("touchstart", settle);
    };
  }, [groups, reachList, topicId]);

  // The last focused element, and whether it was in the sentence bar: a
  // switch can remove it (Reset, Back), and focus must not fall to <body>.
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
    if (filter.ready && !listMode && settled === filter.state) {
      pendingPill.current = null;
      topicSpot.current = null;
    }
  }, [filter.ready, listMode, settled, filter.state]);
  // A hash on load can name a group of a shared list link; after the load,
  // a hash is a place in the chapters (the dots).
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
      // dots write the hash) opens at that group. Later, a hash left by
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
      // Back to the place the area was chosen from, else to the last
      // place the spy kept.
      const spot = topicSpot.current ?? browseSpot.current;
      topicSpot.current = null;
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

  // The area filter set, changed or cleared while the list stays (another
  // filter is set): the mode switch above does not run. When the control
  // that was clicked went away ("See all", "All areas of work"), focus goes
  // to the area's heading or the first group's, not to <body>; the page
  // does not scroll for it (the list scroll below places it).
  const topicRef = useRef(topicId);
  useLayoutEffect(() => {
    if (topicRef.current === topicId) return;
    topicRef.current = topicId;
    if (!listModeRef.current) return;
    const active = document.activeElement;
    const last = lastFocus.current;
    const lost =
      (active === null || active === document.body) &&
      last !== null &&
      !last.element.isConnected;
    if (!lost) return;
    (
      (topicId
        ? document.getElementById(`${topicId}-heading`)
        : document.querySelector<HTMLElement>("[data-story] h2")) ??
      barFocusTarget(bar.current)
    )?.focus({ preventScroll: true });
  }, [topicId]);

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
      <PanelNavProvider openUnit={openUnit} showArea={showArea}>
        <AllUnitsProvider units={allUnits}>
          {/* The reach badge of every card names the place filter's country
            ("Argentina + 4 others"), also in the side panels. */}
          <ReachPlaceProvider place={listMode ? listPlace : null}>
            <div ref={root} className={styles.root}>
              <StoryNav
                stories={reachList || topicStory ? [] : shown}
                current={current}
                muted={muted}
                visible={navVisible}
                onJump={jump}
                context={context}
              />

              {/* The areas of work at a glance, between the page lead and
                the filter bar (owner, 18 Dec 2026). */}
              {!reachList && (
                <div className="pb-3">
                  <AreaStrip
                    stories={stories}
                    active={activeTopic}
                    counts={filter.ready ? filter.counts.topic.map : null}
                    onToggle={toggleArea}
                    // No budget pill here: the page lead links to the
                    // budget browser (owner, 18 Dec 2026).
                  />
                </div>
              )}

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

              {/* The list start: the page scrolls here after a change. In
            the list, the count line of all matches. */}
              <div
                ref={listStart}
                className="pt-6 pb-4"
                style={{ scrollMarginTop: "4.5rem" }}
              >
                {/* The area's own head counts its results. */}
                {listMode && !topicStory && listTotal > 0 && (
                  <p className={cn("text-sm text-foreground/75 tabular-nums")}>
                    {listCountText(
                      listTotal,
                      groups.length,
                      reachList ? listPlace.name : null,
                    )}
                    {globalExtra && ` ${globalExtra}`}
                  </p>
                )}
              </div>

              {topicStory ? (
                // The area filter: the area's results that every other
                // filter keeps, by programme. "All areas of work" clears
                // only the area.
                <AreaResults
                  story={topicStory}
                  results={
                    groups.find((group) => group.story.id === topicStory.id)
                      ?.results ?? []
                  }
                  query={settled.query.trim()}
                  edition={edition}
                  context={context}
                  onClear={() => setFilter({ topic: null })}
                />
              ) : listMode && groups.length === 0 ? (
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
                  globals={filter.globalMatches}
                  showGlobal={showGlobal}
                  onShowGlobal={() => setGlobalFor(listPlace?.code ?? null)}
                  query={settled.query.trim()}
                  edition={edition}
                  context={context}
                />
              ) : (
                stories.map((story) => (
                  <Story
                    key={story.id}
                    story={story}
                    ready={filter.ready}
                    onChooseWho={chooseWho}
                    edition={edition}
                    context={context}
                  />
                ))
              )}

              {listMode &&
                !reachList &&
                !topicStory &&
                shown.length > 0 &&
                empty.length > 0 && (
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
                    navigate([{ level: { kind: "result", id } }]);
                  }}
                  onDismiss={() => setOldLink(null)}
                />
              )}
              <PanelShellProvider
                value={{ docked: true, handover: nav?.handover ?? false }}
              >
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
                      const story = stories.find(
                        (entry) => entry.name === unit.priority,
                      );
                      if (!story)
                        throw new Error(
                          `No chapter for priority ${unit.priority}`,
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
                          onBack={nav.stack.length > 1 ? back : undefined}
                          backTo={backTo}
                          open
                          onOpenChange={(next) => !next && close()}
                          onCloseAutoFocus={(event) => {
                            event.preventDefault();
                            if (nav.opener?.isConnected) nav.opener.focus();
                            else fallbackFocus(top.level)?.focus();
                          }}
                          // The budget path: Part › Section › Office ›
                          // Subprogramme (owner, 21 Dec 2026); the area is
                          // the line above the title.
                          trail={
                            <PanelNav
                              trail={
                                <Trail
                                  steps={
                                    result.peacekeeping
                                      ? missionPath(unit, {
                                          result: resultLabel(result),
                                        })
                                      : budgetPath(unit, sectionOf(unit), {
                                          result: resultLabel(result),
                                        })
                                  }
                                  onStep={go}
                                />
                              }
                            />
                          }
                          docked
                          handover={nav.handover}
                        />
                      );
                    })()
                  ) : (
                    <BudgetPanel
                      stack={nav.stack.map((entry) => entry.level)}
                      tree={tree}
                      // Mission units too, so a shared link to a mission
                      // or its result opens with the switch off.
                      units={panelUnits}
                      stories={stories}
                      matches={matchIds}
                      query={filter.state.query}
                      returnFocus={
                        nav.opener ?? (() => fallbackFocus(top.level))
                      }
                      onOpen={go}
                      onBack={back}
                      backTo={backTo}
                      onClose={() => close()}
                      edition={edition}
                      budget={budget}
                      mandates={mandates}
                      context={context}
                    />
                  ))}
              </PanelShellProvider>
            </div>
          </ReachPlaceProvider>
        </AllUnitsProvider>
      </PanelNavProvider>
    </ResultNavProvider>
  );
}
