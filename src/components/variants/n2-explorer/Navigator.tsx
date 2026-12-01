"use client";

import { useEffect, useRef } from "react";
import { ChevronRight } from "lucide-react";
import { SearchInput } from "@un-eosg/ui/components/search-input";
import { SegmentedControl } from "@un-eosg/ui/components/segmented-control";
import { typography } from "@un-eosg/ui/typography";
import type { Reading, TreeNode } from "./tree";

export const readingOptions = [
  {
    value: "topic",
    label: "Topic",
    description: "Priority areas and their programmes",
  },
  {
    value: "beneficiary",
    label: "Beneficiary",
    description: "Who the results serve",
  },
  {
    value: "place",
    label: "Place",
    description: "Regions, subregions and countries named in the results",
  },
  {
    value: "budget",
    label: "Budget",
    description:
      "Parts, sections, entities and subprogrammes of the programme budget",
  },
  {
    value: "entity",
    label: "Entity",
    description: "Departments and offices from A to Z",
  },
] as const satisfies readonly {
  value: Reading;
  label: string;
  description: string;
}[];

export type SearchState = {
  active: boolean;
  keep: Set<string>;
  open: Set<string>;
};

type NavigatorProps = {
  reading: Reading;
  onReadingChange: (reading: Reading) => void;
  nodes: TreeNode[];
  selectedPath: string | null;
  onSelect: (path: string) => void;
  expanded: Set<string>;
  /** Toggles a key in `expanded`; "-path" closes a node opened by search. */
  onToggle: (key: string) => void;
  query: string;
  onQueryChange: (query: string) => void;
  search: SearchState;
  /** Results of a node under the current filters. */
  countOf: (node: TreeNode) => number;
  /** 2025 expenditure of a row, as { short, full } text, where shown. */
  moneyOf: (node: TreeNode) => { short: string; full: string } | null;
  /** A quiet line under the search, e.g. "Showing Section 3 · Political affairs". */
  searchNote: string | null;
};

export function Navigator(props: NavigatorProps) {
  const treeRef = useRef<HTMLDivElement>(null);
  const { selectedPath } = props;

  // Keep the selected row visible inside the tree's own scroll area,
  // without moving the page.
  useEffect(() => {
    const container = treeRef.current;
    if (!container || !selectedPath) return;
    const row = container.querySelector<HTMLElement>(
      `[data-path="${CSS.escape(selectedPath)}"]`,
    );
    if (!row) return;
    const top = row.offsetTop - container.offsetTop;
    if (top < container.scrollTop + 8)
      container.scrollTo({ top: Math.max(0, top - 40), behavior: "smooth" });
    else if (
      top + row.offsetHeight >
      container.scrollTop + container.clientHeight - 8
    )
      container.scrollTo({
        top: top - container.clientHeight + row.offsetHeight + 40,
        behavior: "smooth",
      });
  }, [selectedPath, props.reading]);

  const isOpen = (node: TreeNode) =>
    props.search.active
      ? props.search.open.has(node.path)
        ? !props.expanded.has(`-${node.path}`)
        : props.expanded.has(node.path)
      : props.expanded.has(node.path);

  const renderNodes = (nodes: TreeNode[]) =>
    nodes
      .filter(
        (node) => !props.search.active || props.search.keep.has(node.path),
      )
      .map((node) => ({ node, count: props.countOf(node) }))
      // A kind filter hides rows without results (but never the selection).
      .filter(({ node, count }) => count > 0 || node.path === selectedPath)
      .map(({ node, count }) => {
        const open = isOpen(node);
        const selected = node.path === selectedPath;
        const hasChildren = node.children.length > 0;
        const money = props.moneyOf(node);
        return (
          <li key={node.path}>
            <div
              data-path={node.path}
              className={`flex items-center rounded-sm transition-colors ${
                selected
                  ? "bg-un-blue/10 text-un-blue-text"
                  : "text-foreground hover:bg-secondary"
              }`}
            >
              <button
                type="button"
                onClick={() => props.onSelect(node.path)}
                aria-current={selected ? "true" : undefined}
                title={
                  node.caption && node.caption !== node.title
                    ? `${node.title} · ${node.caption}`
                    : node.title
                }
                className={`${typography.body} flex min-w-0 flex-1 items-baseline gap-2 rounded-sm py-1.5 pe-2 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue ${
                  node.depth === 0 ? "font-medium" : ""
                }`}
                style={{ paddingInlineStart: `${0.5 + node.depth * 0.875}rem` }}
              >
                <span className="min-w-0 shrink truncate">{node.label}</span>
                {node.caption && (
                  <span
                    className={`${typography.caption} min-w-0 flex-1 truncate font-normal ${
                      selected ? "text-un-blue-text/80" : ""
                    }`}
                  >
                    {node.caption}
                  </span>
                )}
              </button>
              {money && (
                <span
                  className={`${typography.caption} me-3 shrink-0 tabular-nums ${
                    selected ? "text-un-blue-text" : ""
                  }`}
                  title={`${money.full}: 2025 expenditure`}
                >
                  <span aria-hidden>{money.short}</span>
                  <span className="sr-only">{money.full} in 2025</span>
                </span>
              )}
              <span
                className={`${typography.caption} shrink-0 tabular-nums ${
                  selected ? "text-un-blue-text" : ""
                }`}
                aria-label={`${count} results`}
              >
                {count}
              </span>
              {hasChildren ? (
                <button
                  type="button"
                  aria-expanded={open}
                  aria-label={`${open ? "Collapse" : "Expand"} ${node.label}`}
                  onClick={() =>
                    props.onToggle(
                      props.search.active && props.search.open.has(node.path)
                        ? `-${node.path}`
                        : node.path,
                    )
                  }
                  className="ms-1 inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue"
                >
                  <ChevronRight
                    aria-hidden
                    className={`size-4 transition-transform duration-150 rtl:-scale-x-100 ${
                      open ? "rotate-90" : ""
                    }`}
                  />
                </button>
              ) : (
                <span aria-hidden className="ms-1 size-7 shrink-0" />
              )}
            </div>
            {hasChildren && open && (
              <ul className="motion-safe:animate-in motion-safe:duration-150 motion-safe:fade-in-0">
                {renderNodes(node.children)}
              </ul>
            )}
          </li>
        );
      });

  const visible = renderNodes(props.nodes);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 space-y-2 pb-2">
        <SegmentedControl
          label="Read the Secretariat by"
          value={props.reading}
          onValueChange={(value) => props.onReadingChange(value as Reading)}
          options={readingOptions}
        />
        <SearchInput
          variant="border-bottom"
          aria-label="Filter the list"
          placeholder={`Filter ${readingOptions
            .find((option) => option.value === props.reading)!
            .label.toLowerCase()}`}
          value={props.query}
          onChange={(event) => props.onQueryChange(event.target.value)}
          showClear
          onClear={() => props.onQueryChange("")}
        />
        {props.searchNote && (
          <p className={`${typography.caption} truncate px-2`} title={props.searchNote}>
            {props.searchNote}
          </p>
        )}
      </div>
      <div
        ref={treeRef}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain pe-1"
      >
        {visible.length ? (
          <ul aria-label="Navigation" className="pb-4">
            {visible}
          </ul>
        ) : (
          <p className={`${typography.meta} px-2 py-3`}>
            Nothing matches “{props.query}”.
          </p>
        )}
      </div>
    </div>
  );
}
