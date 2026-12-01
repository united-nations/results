"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { typography } from "@un-eosg/ui/typography";
import {
  emptyExplorerFilters,
  filterExplorerResults,
  type ExplorerResult,
} from "@/lib/result-explorer";
import { formatBudget } from "@un-eosg/ui/format-budget";
import { formatExpenditure, resultGroupBudget } from "@/lib/secretariat-budget";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { searchTerms } from "@/lib/search-text";
import type { VariantProps } from "../types";
import {
  buildProgrammeUnits,
  entityLabel,
  shortEntityName,
  type ProgrammeUnit,
} from "../shared/units";
import { Navigator, type SearchState } from "./Navigator";
import {
  NoMatches,
  NodePane,
  OverviewPane,
  readingLabel,
  type PaneShared,
} from "./ReadingPane";
import {
  ancestors,
  buildReading,
  readings,
  resultsNode,
  walk,
  type KindFilter,
  type Reading,
  type TreeNode,
} from "./tree";

/** Reads a query as budget structure where it fits: entity acronyms (several
 * mean "any of them"), "section 3", "part II". */
function structuredQuery(
  query: string,
  results: ExplorerResult[],
  context: SecretariatContext,
) {
  const text = query.trim();
  if (!text) return null;
  const exists = (key: string) =>
    results.find((result) => result.budgetKeys.includes(key));
  const section = text.match(/^section\s+(\d+[a-z]?)$/i);
  if (section) {
    const key = `section:${section[1].toUpperCase()}`;
    const result = exists(key);
    return result
      ? {
          keys: new Set([key]),
          label: `Section ${result.budgetSection?.number} · ${result.budgetSection?.name}`,
        }
      : null;
  }
  const part = text.match(/^part\s+([ivx]+)$/i);
  if (part) {
    const key = `part:${part[1].toUpperCase()}`;
    const result = exists(key);
    return result
      ? {
          keys: new Set([key]),
          label: `Part ${result.budgetPart?.number} · ${result.budgetPart?.title}`,
        }
      : null;
  }
  const codes = new Map(
    Object.values(context.entities)
      .filter((entity) => entity.code)
      .map((entity) => [entity.code!.toLowerCase(), entity]),
  );
  const tokens = text.split(/[\s,]+/).filter(Boolean);
  const entities = tokens.map((token) => codes.get(token.toLowerCase()));
  if (!entities.every(Boolean)) return null;
  const found = entities.filter((entity) => exists(`entity:${entity!.id}`));
  if (!found.length) return null;
  return {
    keys: new Set(found.map((entity) => `entity:${entity!.id}`)),
    label: found
      .map(
        (entity) =>
          `${entityLabel(entity!)} · ${shortEntityName(entity!.name)}`,
      )
      .join(", "),
  };
}

function siteHeaderHeight() {
  return (
    Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--site-header-height",
      ),
    ) || 0
  );
}

const kinds: KindFilter[] = ["all", "performance", "planned"];

/** Changes URL parameters. A `push` makes a history entry, so Back returns
 * to the previous node; a `replace` (kind filter, typing) does not. The
 * native History API is integrated with the Next.js router (useSearchParams
 * follows it) and avoids a server round trip for each click. */
function setUrl(
  changes: Record<string, string | null>,
  mode: "push" | "replace",
) {
  const next = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) next.delete(key);
    else next.set(key, value);
  }
  const url = `${window.location.pathname}?${next}`;
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

export default function View(props: VariantProps) {
  const { results, context } = props;
  const locationNames = useMemo(
    () =>
      Object.fromEntries(
        props.filterOptions.location.map((option) => [
          option.value,
          option.label,
        ]),
      ),
    [props.filterOptions],
  );
  const units = useMemo(
    () => buildProgrammeUnits(results, context),
    [results, context],
  );
  const trees = useMemo(
    () =>
      Object.fromEntries(
        readings.map((entry) => [
          entry,
          buildReading(entry, units, context, locationNames),
        ]),
      ) as Record<Reading, TreeNode[]>,
    [units, context, locationNames],
  );

  // Reading, node and kind come from the URL, so Back and Forward work and a
  // selection can be shared (?reading=…&node=…&kind=…&q=…).
  const params = useSearchParams();
  const requestedReading = params.get("reading") as Reading | null;
  const reading =
    requestedReading && readings.includes(requestedReading)
      ? requestedReading
      : "topic";
  const requestedKind = params.get("kind") as KindFilter | null;
  const kind =
    requestedKind && kinds.includes(requestedKind) ? requestedKind : "all";
  const nodes = trees[reading];
  const byPath = useMemo(
    () => new Map([...walk(nodes)].map((node) => [node.path, node])),
    [nodes],
  );
  const selectedPath = params.get("node");
  const selected = selectedPath ? (byPath.get(selectedPath) ?? null) : null;

  // The search box keeps its own text while typing; Back/Forward restore it.
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  useEffect(() => {
    const restore = () =>
      setQuery(new URLSearchParams(window.location.search).get("q") ?? "");
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [browseOpen, setBrowseOpen] = useState(false);
  const paneRef = useRef<HTMLDivElement>(null);

  const structured = useMemo(
    () => structuredQuery(query, results, context),
    [query, results, context],
  );
  // A structured query matches no names: it keeps what contains its results.
  const terms = useMemo(
    () => (structured ? [] : searchTerms(query)),
    [query, structured],
  );
  const matchedResults = useMemo(
    () =>
      structured
        ? new Set(
            results
              .filter((result) =>
                result.budgetKeys.some((key) => structured.keys.has(key)),
              )
              .map((result) => result.id),
          )
        : terms.length
          ? new Set(
              filterExplorerResults(results, emptyExplorerFilters, query).map(
                (result) => result.id,
              ),
            )
          : null,
    [results, query, terms, structured],
  );
  const search = useMemo<SearchState>(() => {
    const keep = new Set<string>();
    const open = new Set<string>();
    const labels = new Set<string>();
    if (!matchedResults) return { active: false, keep, open, labels };
    const visit = (node: TreeNode, inherited: boolean): boolean => {
      const self =
        terms.length > 0 &&
        terms.every((term) => node.searchText.includes(term));
      if (self) labels.add(node.path);
      let below = false;
      for (const child of node.children)
        if (visit(child, inherited || self)) below = true;
      const resultHit =
        !node.children.length &&
        node.results.some((result) => matchedResults.has(result.id));
      if (below) open.add(node.path);
      const own = self || below || resultHit;
      if (own || inherited) keep.add(node.path);
      return own;
    };
    for (const node of nodes) visit(node, false);
    return { active: true, keep, open, labels };
  }, [nodes, terms, matchedResults]);

  // With a search, count and show only the matching results of a node,
  // unless the node or one of its ancestors matched by name.
  const restrictFor = useCallback(
    (node: TreeNode) => {
      if (!matchedResults) return null;
      if (
        [node, ...ancestors(node)].some((entry) =>
          search.labels.has(entry.path),
        )
      )
        return null;
      return (result: ExplorerResult) => matchedResults.has(result.id);
    },
    [matchedResults, search],
  );
  const restrict = useMemo(
    () => (selected ? restrictFor(selected) : null),
    [selected, restrictFor],
  );
  const countOf = useCallback(
    (node: TreeNode) => {
      const only = restrictFor(node);
      if (!only) return node.counts[kind];
      return node.results.filter(
        (result) => (kind === "all" || result.kind === kind) && only(result),
      ).length;
    },
    [restrictFor, kind],
  );

  // A search without a selection (or whose matches lie outside it) shows
  // all matching results, grouped by programme like a node.
  const selectionHasMatches =
    !!selected && (!restrict || selected.results.some(restrict));
  const searchNode = useMemo(() => {
    if (!matchedResults || !matchedResults.size) return null;
    return resultsNode(
      units,
      (result) => matchedResults.has(result.id),
      structured ? structured.label : `Results for “${query.trim()}”`,
    );
  }, [units, matchedResults, structured, query]);
  const noMatches =
    !!matchedResults && !matchedResults.size && !search.labels.size;

  // Budget reading: 2025 expenditure on section and entity rows.
  const moneyOf = useCallback(
    (node: TreeNode) => {
      if (
        reading !== "budget" ||
        (node.kind !== "section" && node.kind !== "entity")
      )
        return null;
      const money = resultGroupBudget(props.budget, node.results);
      if (money.amount === null) return null;
      return {
        short: money.chf
          ? formatExpenditure(money.amount, money.chf)
          : formatBudget(money.amount),
        full: formatExpenditure(money.amount, money.chf),
      };
    },
    [reading, props.budget],
  );

  const openPaths = useMemo(() => {
    const open = new Set<string>();
    if (selected) {
      for (const ancestor of ancestors(selected)) open.add(ancestor.path);
      if (selected.children.length) open.add(selected.path);
    }
    return open;
  }, [selected]);
  const isOpen = (node: TreeNode) =>
    !collapsed.has(node.path) &&
    (expanded.has(node.path) ||
      openPaths.has(node.path) ||
      search.open.has(node.path));
  const toggle = (node: TreeNode) => {
    const open = isOpen(node);
    const without = (set: Set<string>) => {
      const next = new Set(set);
      next.delete(node.path);
      return next;
    };
    const plus = (set: Set<string>) => new Set(set).add(node.path);
    setExpanded(open ? without : plus);
    setCollapsed(open ? plus : without);
  };

  const revealPane = useCallback(() => {
    requestAnimationFrame(() => {
      const pane = paneRef.current;
      if (!pane) return;
      const offset = siteHeaderHeight() + 16;
      const top = pane.getBoundingClientRect().top;
      if (top < offset || top > window.innerHeight * 0.6)
        window.scrollTo({
          top: Math.max(0, window.scrollY + top - offset),
          behavior: "smooth",
        });
    });
  }, []);

  const select = useCallback(
    (path: string | null) => {
      setBrowseOpen(false);
      if (path) {
        const node = byPath.get(path);
        // Reopen anything the reader closed on the way to the node.
        if (node)
          setCollapsed((current) => {
            const next = new Set(current);
            for (const entry of [node, ...ancestors(node)])
              next.delete(entry.path);
            return next;
          });
      }
      if (path !== selectedPath)
        setUrl(
          { reading: reading === "topic" ? null : reading, node: path },
          "push",
        );
      revealPane();
    },
    [byPath, revealPane, reading, selectedPath],
  );

  const changeReading = (next: Reading) => {
    if (next === reading) return;
    const aliases = new Set(selected?.aliases ?? []);
    const target = selected
      ? [...walk(trees[next])].find((node) =>
          node.aliases.some((alias) => aliases.has(alias)),
        )
      : undefined;
    setUrl(
      { reading: next === "topic" ? null : next, node: target?.path ?? null },
      "push",
    );
  };

  const changeQuery = (value: string) => {
    setQuery(value);
    setCollapsed(new Set());
    setUrl({ q: value.trim() ? value : null }, "replace");
  };

  /** Path of a programme unit in the current reading, preferring the
   * selected subtree (a unit can appear under several beneficiaries). */
  const findUnitPath = useCallback(
    (unit: ProgrammeUnit) => {
      const id = `unit:${unit.key}`;
      const scope = selected ? [selected] : nodes;
      for (const node of walk(scope))
        if (node.aliases.includes(id)) return node.path;
      for (const node of walk(nodes))
        if (node.aliases.includes(id)) return node.path;
      return null;
    },
    [selected, nodes],
  );

  const shared: PaneShared = {
    edition: props.edition,
    budget: props.budget,
    mandates: props.mandates,
    context,
    kind,
    onKindChange: (next) =>
      setUrl({ kind: next === "all" ? null : next }, "replace"),
    onSelect: select,
  };

  const clearQuery = () => changeQuery("");
  const paneNode =
    selected && (selectionHasMatches || !searchNode) ? selected : searchNode;

  return (
    <div className="md:grid md:grid-cols-[19rem_minmax(0,1fr)] md:gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-8">
      <div className="mb-4 md:hidden">
        <button
          type="button"
          aria-expanded={browseOpen}
          aria-controls="n2-browse"
          onClick={() => setBrowseOpen((open) => !open)}
          className="flex w-full items-center gap-2 border-y border-border py-3 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue"
        >
          <span className={`${typography.body} font-medium`}>Browse</span>
          <span className={`${typography.caption} min-w-0 flex-1 truncate`}>
            {readingLabel(reading)}
            {selected ? ` · ${selected.label}` : ""}
          </span>
          <ChevronDown
            aria-hidden
            className={`size-4 shrink-0 text-muted-foreground transition-transform duration-150 ${
              browseOpen ? "rotate-180" : ""
            }`}
          />
        </button>
      </div>
      <aside
        id="n2-browse"
        aria-label="Browse the Secretariat"
        className={`${browseOpen ? "flex" : "hidden"} mb-6 max-h-[70dvh] flex-col border-b border-border pb-2 md:sticky md:top-(--site-header-height) md:mb-0 md:flex md:h-[calc(100dvh-var(--site-header-height,0px))] md:max-h-none md:self-start md:border-0 md:pt-2 md:pb-0`}
      >
        <Navigator
          reading={reading}
          onReadingChange={changeReading}
          nodes={nodes}
          selectedPath={selected?.path ?? null}
          onSelect={select}
          isOpen={isOpen}
          onToggle={toggle}
          query={query}
          onQueryChange={changeQuery}
          search={search}
          countOf={countOf}
          moneyOf={moneyOf}
          searchNote={structured ? `Showing ${structured.label}` : null}
        />
      </aside>
      <div ref={paneRef} className="min-w-0 md:pt-2">
        {noMatches ? (
          <NoMatches query={query.trim()} onClear={clearQuery} />
        ) : paneNode ? (
          <NodePane
            key={paneNode.path}
            node={paneNode}
            restrict={paneNode === selected ? restrict : null}
            query={query}
            shared={shared}
            findUnitPath={findUnitPath}
            onClearQuery={clearQuery}
          />
        ) : (
          <OverviewPane
            reading={reading}
            nodes={nodes}
            restrictFor={restrictFor}
            shared={shared}
          />
        )}
      </div>
    </div>
  );
}
