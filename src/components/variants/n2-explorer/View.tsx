"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { typography } from "@un-eosg/ui/typography";
import {
  emptyExplorerFilters,
  filterExplorerResults,
  type ExplorerResult,
} from "@/lib/result-explorer";
import { searchTerms } from "@/lib/search-text";
import type { VariantProps } from "../types";
import { buildProgrammeUnits, type ProgrammeUnit } from "../shared/units";
import { Navigator, type SearchState } from "./Navigator";
import {
  NodePane,
  OverviewPane,
  readingLabel,
  type PaneShared,
} from "./ReadingPane";
import {
  ancestors,
  buildReading,
  walk,
  type KindFilter,
  type Reading,
  type TreeNode,
} from "./tree";

const readings: Reading[] = ["topics", "beneficiaries", "budget", "entities"];

function siteHeaderHeight() {
  return (
    Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--site-header-height",
      ),
    ) || 0
  );
}

export default function View(props: VariantProps) {
  const { results, context } = props;
  const units = useMemo(
    () => buildProgrammeUnits(results, context),
    [results, context],
  );
  const trees = useMemo(
    () =>
      Object.fromEntries(
        readings.map((entry) => [entry, buildReading(entry, units, context)]),
      ) as Record<Reading, TreeNode[]>,
    [units, context],
  );
  const tree = (entry: Reading) => trees[entry];

  const [reading, setReading] = useState<Reading>("topics");
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");
  const [browseOpen, setBrowseOpen] = useState(false);
  const paneRef = useRef<HTMLDivElement>(null);

  const nodes = tree(reading);
  const byPath = useMemo(
    () => new Map([...walk(nodes)].map((node) => [node.path, node])),
    [nodes],
  );
  const selected = selectedPath ? (byPath.get(selectedPath) ?? null) : null;

  const terms = useMemo(() => searchTerms(query), [query]);
  const matchedResults = useMemo(
    () =>
      terms.length
        ? new Set(
            filterExplorerResults(results, emptyExplorerFilters, query).map(
              (result) => result.id,
            ),
          )
        : null,
    [results, query, terms],
  );
  const search = useMemo<SearchState & { labels: Set<string> }>(() => {
    const keep = new Set<string>();
    const open = new Set<string>();
    const labels = new Set<string>();
    if (!terms.length || !matchedResults)
      return { active: false, keep, open, labels };
    const visit = (node: TreeNode, inherited: boolean): boolean => {
      const self = terms.every((term) => node.searchText.includes(term));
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
      setSelectedPath(path);
      setBrowseOpen(false);
      if (path) {
        const node = byPath.get(path);
        if (node)
          setExpanded((current) => {
            const next = new Set(current);
            for (const ancestor of ancestors(node)) next.add(ancestor.path);
            if (node.children.length) next.add(node.path);
            return next;
          });
      }
      revealPane();
    },
    [byPath, revealPane],
  );

  const changeReading = (next: Reading) => {
    if (next === reading) return;
    const aliases = new Set(selected?.aliases ?? []);
    const target = selected
      ? [...walk(tree(next))].find((node) =>
          node.aliases.some((alias) => aliases.has(alias)),
        )
      : undefined;
    setReading(next);
    setSelectedPath(target?.path ?? null);
    if (target)
      setExpanded((current) => {
        const nextSet = new Set(current);
        for (const ancestor of ancestors(target)) nextSet.add(ancestor.path);
        return nextSet;
      });
  };

  const toggle = useCallback((key: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const changeQuery = (value: string) => {
    setQuery(value);
    // Forget which search-opened nodes the reader closed.
    setExpanded(
      (current) => new Set([...current].filter((key) => !key.startsWith("-"))),
    );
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
    onKindChange: setKind,
    onSelect: select,
  };

  const navigator = (
    <Navigator
      reading={reading}
      onReadingChange={changeReading}
      nodes={nodes}
      selectedPath={selectedPath}
      onSelect={select}
      expanded={expanded}
      onToggle={toggle}
      query={query}
      onQueryChange={changeQuery}
      search={search}
      countOf={countOf}
    />
  );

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
        {navigator}
      </aside>
      <div ref={paneRef} className="min-w-0 md:pt-2">
        {selected ? (
          <NodePane
            key={selected.path}
            node={selected}
            restrict={restrict}
            query={query}
            shared={shared}
            findUnitPath={findUnitPath}
          />
        ) : (
          <OverviewPane
            reading={reading}
            nodes={
              search.active
                ? nodes.filter((node) => search.keep.has(node.path))
                : nodes
            }
            restrictFor={restrictFor}
            shared={shared}
          />
        )}
      </div>
    </div>
  );
}
