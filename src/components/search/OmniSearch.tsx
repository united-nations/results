"use client";

import {
  BadgeCheck,
  BookOpen,
  Building2,
  ChevronRight,
  FileText,
  Globe2,
  Layers,
  ListChecks,
  ScrollText,
  Search,
  Trophy,
  Users,
  type LucideIcon,
  ShieldCheck,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { filterParamKeys } from "@/components/deliverable-variants/shared/filter";
import { sentenceParamKeys } from "@/components/variants/shared/sentence/sentence-filter";
import { panelParamKeys } from "@/components/variants/n6-stories/panel-url";
import { withBasePath } from "@/lib/paths";
import {
  fold,
  prepare,
  resultsQueryTarget,
  sameRoute,
  SEARCH_EXAMPLES,
  SUBSTRING_MIN,
  targetHref,
  targetParams,
  type IndexTarget,
  type PreparedRecord,
  type SearchIndex,
  type SearchRecord,
  type SearchType,
} from "@/lib/search";
import { dialogGroups, firstHitValue, PER_GROUP } from "@/lib/search/dialog";
import { prepareTexts, type TextHit, type TextIndex } from "@/lib/search/text";
import { OPEN_SEARCH_EVENT, takeOpenRequest } from "./events";

const ICONS: Record<SearchType, LucideIcon> = {
  result: BadgeCheck,
  budget: BookOpen,
  text: ScrollText,
  deliverable: ListChecks,
  organization: Building2,
  orgResult: Trophy,
  mission: ShieldCheck,
  country: Globe2,
  area: Layers,
  who: Users,
  page: FileText,
};

/** Keys that start a fresh filter on the Results page. */
const startsFilter = (key: string) => ["about", "in", "for", "q"].includes(key);

/**
 * The URL keys a search target replaces on its own page: the panel keys,
 * and for a priority area (a chapter of the Results page) the filter too,
 * so the chapters show.
 */
function keysToClear(path: string, key: string): readonly string[] {
  switch (path) {
    case "/secretariat/results/":
      // A chapter, a place, a group or a text query starts a fresh filter.
      return startsFilter(key)
        ? [...panelParamKeys, ...sentenceParamKeys]
        : panelParamKeys;
    case "/secretariat/deliverables/":
      return filterParamKeys;
    case "/system/organizations/":
      return ["org"];
    case "/system/country-teams/":
      return ["country"];
    default:
      return [];
  }
}

/** True when the target's key opens a side panel, which takes focus.
 * Other targets (pages, the Deliverables filter, a chapter, a country in
 * the inline versions) open none: focus goes back to the search button. */
function opensPanel(target: IndexTarget, samePage: boolean) {
  const key = target[1];
  if (
    ["result", "programme", "office", "section", "org", "mission"].includes(key)
  )
    return true;
  if (key !== "country") return false;
  // Country teams: the side panel is the default version (?view=).
  const view = samePage
    ? new URLSearchParams(window.location.search).get("view")
    : null;
  return view !== "full" && view !== "entry";
}

interface HitTarget {
  target: IndexTarget;
  label: string;
  /** True if the target is on the page the reader is on. */
  onPage: boolean;
}

interface Hit {
  record: SearchRecord;
  targets: HitTarget[];
}

/** The views of a record; the ones on the current page come first. */
function hitOf(record: SearchRecord, route: string): Hit {
  const targets = record.targets.map((target) => ({
    target,
    label: target[3],
    onPage: sameRoute(target[0], route),
  }));
  // Stable: the index order stays within each group.
  targets.sort((a, b) => Number(b.onPage) - Number(a.onPage));
  return { record, targets };
}

type Load<T> =
  | { status: "idle" | "loading" }
  | { status: "ready"; data: T }
  | { status: "error"; message: string };

/** Loads one search file once; after an error the next call tries again. */
function useSearchFile<T, P>(path: string, prepareData: (data: T) => P) {
  const [state, setState] = useState<Load<P>>({ status: "idle" });
  const loading = useRef(false);
  const load = useCallback(() => {
    if (loading.current) return;
    loading.current = true;
    setState({ status: "loading" });
    const url = withBasePath(path);
    fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
        return response.json() as Promise<T>;
      })
      .then((data) => setState({ status: "ready", data: prepareData(data) }))
      .catch((error: unknown) => {
        // Shown in the dialog; the next open tries again.
        loading.current = false;
        console.error(error);
        setState({
          status: "error",
          message: error instanceof Error ? error.message : String(error),
        });
      });
  }, [path, prepareData]);
  return [state, load] as const;
}

const prepareIndex = (data: SearchIndex) => prepare(data.records);
const prepareTextIndex = (data: TextIndex) => prepareTexts(data.records);

/** "briefings and …" → "Briefings and …" (deliverable texts often start
 * in lower case after their heading; the row reads as a title). */
function sentenceStart(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "…with <mark>match</mark> in it…". */
function Snippet({ hit }: { hit: TextHit }) {
  return (
    <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
      <span className="text-foreground/80">{hit.heading}: </span>
      {hit.before}
      <mark className="rounded-xs bg-un-blue-tint px-0.5 font-semibold text-foreground">
        {hit.match}
      </mark>
      {hit.after}
    </span>
  );
}

/**
 * The site search dialog, ported from Open UN's OmniSearch (round-1 plan
 * S6 there). One instance, in the site header. Opens with "/",
 * Ctrl/Cmd+K or the header button; loads /data/search-index.json on first
 * open, then the deliverables, and the programme texts on the first query
 * with SUBSTRING_MIN characters. Enter opens the default view; Right
 * arrow (touch: the chips) shows the other views. A hit on the current
 * page sets its URL key with pushState and a popstate event, which the
 * page reads to open the panel; another page opens through the router.
 */
export function OmniSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [value, setValue] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [allGroups, setAllGroups] = useState<Set<SearchType>>(new Set());
  const [core, loadCore] = useSearchFile(
    "/data/search-index.json",
    prepareIndex,
  );
  const [deliverables, loadDeliverables] = useSearchFile(
    "/data/search-deliverables.json",
    prepareIndex,
  );
  const [texts, loadTexts] = useSearchFile(
    "/data/search-texts.json",
    prepareTextIndex,
  );
  const opener = useRef<HTMLElement | null>(null);
  /** True after a hit was opened: the page (or its panel) takes focus. */
  const navigated = useRef(false);
  /** True until the reader moves the selection (see onValueChange). */
  const autoSelect = useRef(true);
  const input = useRef<HTMLInputElement>(null);
  const route = (usePathname() ?? "/").replace(/\/+$/, "");

  const show = useCallback(
    (initial = "") => {
      opener.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      navigated.current = false;
      autoSelect.current = true;
      setQuery(initial);
      setExpanded(null);
      setAllGroups(new Set());
      setOpen(true);
      loadCore();
    },
    [loadCore],
  );

  // The deliverables come right after the core file.
  useEffect(() => {
    if (open && core.status === "ready") loadDeliverables();
  }, [open, core.status, loadDeliverables]);
  // The programme texts only when a query can match inside words.
  const longQuery = fold(query).length >= SUBSTRING_MIN;
  useEffect(() => {
    if (open && longQuery) loadTexts();
  }, [open, longQuery, loadTexts]);

  useEffect(() => {
    const onOpen = () => {
      const request = takeOpenRequest();
      if (request) show(request.query);
    };
    // A click before this chunk loaded left its request waiting.
    const frame = requestAnimationFrame(onOpen);
    const onKey = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if (
        (event.key === "k" || event.key === "K") &&
        (event.metaKey || event.ctrlKey)
      ) {
        event.preventDefault();
        show();
      } else if (
        event.key === "/" &&
        !typing &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        event.preventDefault();
        show();
      }
    };
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, [show]);

  const prepared = useMemo<PreparedRecord[]>(
    () => [
      ...(core.status === "ready" ? core.data : []),
      ...(deliverables.status === "ready" ? deliverables.data : []),
    ],
    [core, deliverables],
  );
  const budgetById = useMemo(
    () =>
      new Map(
        prepared
          .filter((item) => item.record.type === "budget")
          .map((item) => [item.record.id, item.record]),
      ),
    [prepared],
  );
  const visible = useMemo(
    () =>
      core.status === "ready"
        ? dialogGroups({
            prepared,
            texts: texts.status === "ready" ? texts.data : null,
            query,
            all: allGroups,
            budgetById,
          })
        : [],
    [core.status, prepared, texts, query, allGroups, budgetById],
  );
  const total = visible.reduce((sum, group) => sum + group.total, 0);

  // A new query selects its first hit, not a grey ancestor above it
  // (cmdk selects the first row). Until the reader moves the selection
  // (a key or the pointer), every selection cmdk makes on its own goes to
  // the first hit.
  const firstHit = firstHitValue(visible);
  const firstHitRef = useRef(firstHit);
  useLayoutEffect(() => {
    firstHitRef.current = firstHit;
    if (autoSelect.current && firstHit) setValue(firstHit);
  }, [firstHit]);
  const onValueChange = (next: string) =>
    setValue(
      autoSelect.current && firstHitRef.current ? firstHitRef.current : next,
    );

  /** Opens a view: on this page through its URL key and a popstate event
   * (the page opens the panel), else through the router. */
  const go = (target: IndexTarget) => {
    setOpen(false);
    const [path, key] = target;
    // /secretariat/ shows the Results page: a hit opens in place there.
    const samePage = sameRoute(path, route);
    // A side panel takes focus; else focus goes back to the opener.
    navigated.current = opensPanel(target, samePage);
    if (!samePage) {
      router.push(targetHref(target));
      return;
    }
    // This page itself: nothing opens.
    if (!key) return;
    const params = new URLSearchParams(window.location.search);
    for (const name of keysToClear(path, key)) params.delete(name);
    for (const [name, value] of targetParams(target)) params.set(name, value);
    // A chapter (about) lands as its own hash; a new filter (in, for, q)
    // starts the list at its top; panels keep the hash.
    const hash = startsFilter(key) ? "" : window.location.hash;
    window.history.pushState(
      null,
      "",
      `${window.location.pathname}?${params}${hash}`,
    );
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  const hitsById = new Map<string, Hit>();
  for (const group of visible)
    if (group.kind === "records")
      for (const row of group.rows)
        hitsById.set(row.record.id, hitOf(row.record, route));
  const selectedId = value.startsWith("hit:") ? value.slice(4) : null;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Right and Left move the caret, except at the end of the query.
    const field = event.target;
    if (
      field instanceof HTMLInputElement &&
      (field.selectionStart !== field.value.length ||
        field.selectionEnd !== field.value.length)
    )
      return;
    if (event.key === "ArrowRight" && selectedId) {
      const hit = hitsById.get(selectedId);
      if (hit && hit.targets.length > 1) {
        event.preventDefault();
        setExpanded(selectedId);
        setValue(`sub:${selectedId}:1`);
      }
    } else if (event.key === "ArrowLeft" && expanded) {
      event.preventDefault();
      setValue(`hit:${expanded}`);
      setExpanded(null);
    }
  };

  /** A file that is still loading or failed (shown under the groups). */
  const chunkNote = (
    name: string,
    state: { status: string; message?: string },
  ) =>
    state.status === "loading"
      ? { error: false, text: `Loading ${name}…` }
      : state.status === "error"
        ? {
            error: true,
            text: `Search in ${name} is not available: ${state.message}`,
          }
        : null;
  const pending = query.trim()
    ? [
        chunkNote("deliverables", deliverables),
        longQuery ? chunkNote("programme texts", texts) : null,
      ].filter((note) => note !== null)
    : [];

  // No hit yet, but a file that may hold some is still loading.
  const waiting = (state: { status: string }) =>
    state.status !== "ready" && state.status !== "error";
  const searching =
    Boolean(query.trim()) &&
    total === 0 &&
    (waiting(deliverables) || (longQuery && waiting(texts)));
  const status =
    core.status === "loading"
      ? "Loading the search index"
      : core.status === "error"
        ? "Search is not available"
        : !query.trim()
          ? ""
          : searching
            ? "Searching"
            : total === 0
              ? "No results"
              : `${total} ${total === 1 ? "result" : "results"}`;

  const moreItem = (type: SearchType, count: number) =>
    !allGroups.has(type) &&
    count > PER_GROUP && (
      <CommandItem
        value={`more:${type}`}
        onSelect={() => setAllGroups((current) => new Set(current).add(type))}
        className="min-h-11 px-3 py-2 text-sm text-un-blue-text"
      >
        Show all {count.toLocaleString("en")}
      </CommandItem>
    );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton
        onCloseAutoFocus={(event) => {
          // After a hit, the page or its panel takes focus.
          if (navigated.current) {
            event.preventDefault();
            return;
          }
          if (opener.current?.isConnected) {
            event.preventDefault();
            opener.current.focus();
          }
        }}
        className="top-0 left-0 flex h-dvh max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none p-0 sm:top-[12vh] sm:left-1/2 sm:h-auto sm:max-h-[76vh] sm:max-w-2xl sm:-translate-x-1/2 sm:rounded-lg"
      >
        <DialogTitle className="sr-only">Search</DialogTitle>
        <DialogDescription className="sr-only">
          Search UN Secretariat results, the budget structure, programme texts,
          deliverables, UN System organizations and their results, countries and
          regions, beneficiary groups and pages. Use the arrow keys to move,
          Enter to open, and the right arrow to see more views of a result.
        </DialogDescription>
        <Command
          shouldFilter={false}
          value={value}
          onValueChange={onValueChange}
          onKeyDown={onKeyDown}
          onKeyDownCapture={() => {
            autoSelect.current = false;
          }}
          onPointerMoveCapture={() => {
            autoSelect.current = false;
          }}
          loop
          className="min-h-0 flex-1 rounded-none [&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground"
        >
          <div className="pe-10 [&_[data-slot=command-input-wrapper]]:h-14">
            <CommandInput
              value={query}
              onValueChange={(next) => {
                autoSelect.current = true;
                setQuery(next);
                setExpanded(null);
                setAllGroups(new Set());
              }}
              placeholder="Search results, offices, deliverables, organizations…"
              aria-label="Search"
              ref={input}
              className="text-base"
            />
          </div>
          <p aria-live="polite" role="status" className="sr-only">
            {status}
          </p>
          <CommandList className="max-h-none min-h-0 flex-1 overscroll-contain pb-2 sm:max-h-[calc(76vh-3.5rem)]">
            {core.status === "error" && (
              <p role="alert" className="px-4 py-6 text-sm text-red-700">
                Search is not available: {core.message}
              </p>
            )}
            {core.status === "loading" && (
              <p className="px-4 py-6 text-sm text-muted-foreground">
                Loading…
              </p>
            )}
            {core.status === "ready" && !query.trim() && (
              <div className="px-4 py-5 text-sm text-muted-foreground">
                <p>
                  Find a UN Secretariat result, an office or programme, a
                  deliverable, an organization, a country or region, or a
                  beneficiary group. From three characters, the search also
                  looks in the programme texts.
                </p>
                <p className="mt-3 flex flex-wrap items-center gap-2">
                  <span>Try:</span>
                  {SEARCH_EXAMPLES.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => {
                        autoSelect.current = true;
                        setQuery(example);
                        input.current?.focus();
                      }}
                      className="rounded-full border px-3 py-1 text-foreground hover:bg-accent focus-visible:ring-2 focus-visible:ring-un-blue focus-visible:outline-none"
                    >
                      {example}
                    </button>
                  ))}
                </p>
              </div>
            )}
            {searching && (
              <p className="px-4 py-6 text-sm text-muted-foreground">
                Searching…
              </p>
            )}
            {core.status === "ready" && query.trim() && !searching && (
              <CommandEmpty className="px-4 py-6 text-sm">
                No results for “{query.trim()}”. Try an office, an organization,
                a country or a topic, for example DPPA, UNICEF, Ghana or
                climate.
              </CommandEmpty>
            )}
            {visible.map((group) =>
              group.kind === "texts" ? (
                <CommandGroup key="text" heading={group.title}>
                  {group.hits.map((hit) => (
                    <CommandItem
                      key={hit.record.id}
                      value={`text:${hit.record.id}`}
                      onSelect={() => go(hit.record.target)}
                      className="min-h-11 items-start gap-3 px-3 py-2"
                    >
                      <ScrollText aria-hidden className="mt-0.5 size-4" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">
                          {hit.record.label}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {hit.record.context}
                        </span>
                        <Snippet hit={hit} />
                      </span>
                    </CommandItem>
                  ))}
                  {moreItem("text", group.total)}
                </CommandGroup>
              ) : (
                <CommandGroup key={group.type} heading={group.title}>
                  {group.rows.map(({ record, depth, hit: isHit, path }) => {
                    const hit = hitsById.get(record.id)!;
                    const Icon = ICONS[record.type];
                    const isOpen = expanded === record.id;
                    const more = hit.targets.length > 1;
                    const single = hit.targets[0];
                    // Budget rows: indented under their section and office.
                    const indent = {
                      paddingInlineStart: `${0.75 + depth * 1.25}rem`,
                    };
                    return (
                      <div key={record.id} className="contents">
                        <CommandItem
                          value={`hit:${record.id}`}
                          onSelect={() => go(single.target)}
                          className="min-h-11 gap-3 px-3 py-2"
                          style={indent}
                        >
                          <Icon aria-hidden className="size-4" />
                          <span className="min-w-0 flex-1">
                            {path.length > 0 && (
                              <span className="sr-only">
                                {`In ${path.join(", ")}: `}
                              </span>
                            )}
                            <span
                              className={`block truncate ${isHit ? "" : "text-muted-foreground"}`}
                            >
                              {record.type === "deliverable"
                                ? sentenceStart(record.label)
                                : record.label}
                              {record.code && record.code !== record.label && (
                                <span className="ms-2 text-xs text-muted-foreground">
                                  {record.code}
                                </span>
                              )}
                            </span>
                            {record.context && (
                              <span className="block truncate text-xs text-muted-foreground">
                                {record.context}
                              </span>
                            )}
                          </span>
                          {more && (
                            <span className="sr-only">
                              {`Opens ${single.label}. Right arrow: ${hit.targets.length} views.`}
                            </span>
                          )}
                        </CommandItem>
                        {more && !isOpen && (
                          // Pointer and touch; keyboard users press →.
                          <div
                            className="me-3 mb-1.5 flex flex-wrap gap-1.5"
                            style={{
                              marginInlineStart: `${2.5 + depth * 1.25}rem`,
                            }}
                          >
                            {hit.targets.map((item, position) => (
                              <button
                                key={`${record.id}:chip:${position}`}
                                type="button"
                                tabIndex={-1}
                                onClick={() => go(item.target)}
                                className="rounded-full border px-2.5 py-0.5 text-xs text-foreground hover:bg-accent"
                              >
                                {item.label}
                                {item.onPage && (
                                  <span className="ms-1 text-muted-foreground">
                                    · this page
                                  </span>
                                )}
                              </button>
                            ))}
                          </div>
                        )}
                        {isOpen &&
                          hit.targets.map((item, position) => (
                            <CommandItem
                              key={`${record.id}:${position}`}
                              value={`sub:${record.id}:${position}`}
                              onSelect={() => go(item.target)}
                              className="min-h-11 gap-2 px-3 py-2 text-sm"
                              style={{
                                marginInlineStart: `${1.75 + depth * 1.25}rem`,
                              }}
                            >
                              <ChevronRight aria-hidden className="size-3.5" />
                              <span className="flex-1">{item.label}</span>
                              {(item.onPage || position === 0) && (
                                <span className="text-xs text-muted-foreground">
                                  {item.onPage ? "this page" : "default"}
                                </span>
                              )}
                            </CommandItem>
                          ))}
                      </div>
                    );
                  })}
                  {moreItem(group.type, group.total)}
                </CommandGroup>
              ),
            )}
            {total > 0 && (
              // The Results page's own filter (?q=) lists every result
              // that matches, in its cards. Last, so Enter
              // opens the first hit (firstHitValue).
              <CommandGroup>
                <CommandItem
                  value="all:results"
                  onSelect={() => go(resultsQueryTarget(query))}
                  className="min-h-11 gap-3 px-3 py-2 text-sm text-un-blue-text"
                >
                  <Search aria-hidden className="size-4" />
                  <span className="min-w-0 flex-1 truncate">
                    See all results for “{query.trim()}” on the Results page
                  </span>
                </CommandItem>
              </CommandGroup>
            )}
            {pending.map((note) => (
              <p
                key={note.text}
                role={note.error ? "alert" : undefined}
                className={`px-4 py-2 text-xs ${note.error ? "text-red-700" : "text-muted-foreground"}`}
              >
                {note.text}
              </p>
            ))}
          </CommandList>
          <p className="hidden border-t px-4 py-2 text-xs text-muted-foreground sm:block">
            <kbd className="font-sans">↑↓</kbd> move ·{" "}
            <kbd className="font-sans">Enter</kbd> open ·{" "}
            <kbd className="font-sans">→</kbd> all views ·{" "}
            <kbd className="font-sans">Esc</kbd> close
          </p>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
