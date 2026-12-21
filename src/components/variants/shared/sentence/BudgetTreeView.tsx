"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  budgetPath,
  searchBudgetTree,
  type BudgetNode,
  type BudgetNodeKind,
  type BudgetTree,
} from "./sentence-filter";
import { NoMatches, SelectionMark } from "./ChoiceList";

type Row = { node: BudgetNode; expanded: boolean; match: boolean };

// A stable default, so the rows are not built again on every render.
const noKinds: readonly BudgetNodeKind[] = [];

/** Part → Section → Entity → Subprogramme with counts. Every node is
 * selectable, except nodes of `pathKinds`: these are only steps on the
 * way (no count, no mark; a click opens or closes them). Keyboard: arrows
 * move and open/close, Enter or Space selects. */
export function BudgetTreeView({
  tree,
  counts,
  selected,
  onToggle,
  term,
  pathKinds = noKinds,
  openKinds = noKinds,
  label = "Budget structure",
}: {
  tree: BudgetTree;
  counts: Map<string, number>;
  selected: string[];
  onToggle: (key: string) => void;
  term: string;
  /** Node kinds that cannot be chosen, e.g. offices in the budget slot.
   * Give a module-level constant: a new array each render rebuilds the rows. */
  pathKinds?: readonly BudgetNodeKind[];
  /** Node kinds open at first, e.g. parts, so the sections show. Give a
   * module-level constant: a new array each render rebuilds the rows. */
  openKinds?: readonly BudgetNodeKind[];
  label?: string;
}) {
  // Open the path to each chosen node, and nodes of `openKinds`, at first.
  const [initial] = useState(
    () =>
      new Set([
        ...selected.flatMap((key) => budgetPath(tree, key).slice(0, -1)),
        ...[...tree.nodes.values()]
          .filter((node) => openKinds.includes(node.kind))
          .map((node) => node.key),
      ]),
  );
  const isPath = (node: BudgetNode) => pathKinds.includes(node.kind);
  // Nodes the reader opened or closed, relative to the base set; reset
  // whenever the search changes (see the key on this component).
  const [toggled, setToggled] = useState<Set<string>>(() => new Set());
  const [focusKey, setFocusKey] = useState<string | null>(
    () => selected[0] ?? null,
  );
  const search = useMemo(() => searchBudgetTree(tree, term), [tree, term]);
  // The children a node shows: a path step with nothing to choose below
  // it is left out, so a node whose children are all such steps (Sect. 1:
  // offices without subprogrammes) is a leaf, with no chevron.
  const shownChildren = useMemo(() => {
    const shown = new Map<string, string[]>();
    const visit = (key: string): boolean => {
      const node = tree.nodes.get(key)!;
      const kids = node.children.filter(visit);
      shown.set(key, kids);
      return !pathKinds.includes(node.kind) || kids.length > 0;
    };
    tree.roots.forEach(visit);
    return shown;
  }, [tree, pathKinds]);
  const childrenOf = (node: BudgetNode) => shownChildren.get(node.key) ?? [];

  const rows = useMemo(() => {
    const base = search?.expand ?? initial;
    const list: Row[] = [];
    const walk = (keys: string[]) => {
      for (const key of keys) {
        if (search && !search.visible.has(key)) continue;
        const node = tree.nodes.get(key)!;
        const children = shownChildren.get(key) ?? [];
        // A path step with nothing below it offers nothing to choose.
        if (pathKinds.includes(node.kind) && !children.length) continue;
        const expanded =
          children.length > 0 && base.has(key) !== toggled.has(key);
        list.push({ node, expanded, match: search?.matches.has(key) ?? false });
        if (expanded) walk(children);
      }
    };
    walk(tree.roots);
    return list;
  }, [tree, search, initial, toggled, shownChildren, pathKinds]);

  const toggleOpen = (key: string) =>
    setToggled((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  // A path step opens or closes; any other node is chosen.
  const activate = (node: BudgetNode) => {
    if (!isPath(node)) onToggle(node.key);
    else if (childrenOf(node).length) toggleOpen(node.key);
  };

  const tabKey = rows.some((row) => row.node.key === focusKey)
    ? focusKey
    : (rows[0]?.node.key ?? null);

  const focusRow = (key: string, root: HTMLElement) => {
    setFocusKey(key);
    root
      .querySelector<HTMLElement>(`[data-tree-key="${CSS.escape(key)}"]`)
      ?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const root = event.currentTarget;
    const current = (document.activeElement as HTMLElement | null)?.dataset
      .treeKey;
    const position = rows.findIndex((row) => row.node.key === current);
    if (position < 0) return;
    const row = rows[position];
    const go = (index: number) => {
      const target = rows[Math.max(0, Math.min(index, rows.length - 1))];
      if (target) focusRow(target.node.key, root);
    };
    switch (event.key) {
      case "ArrowDown":
        go(position + 1);
        break;
      case "ArrowUp":
        go(position - 1);
        break;
      case "Home":
        go(0);
        break;
      case "End":
        go(rows.length - 1);
        break;
      case "ArrowRight":
        if (!childrenOf(row.node).length) return;
        if (!row.expanded) toggleOpen(row.node.key);
        else go(position + 1);
        break;
      case "ArrowLeft":
        if (row.expanded) toggleOpen(row.node.key);
        else if (row.node.parent) focusRow(row.node.parent, root);
        break;
      case "Enter":
      case " ":
        activate(row.node);
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  return (
    <div
      role="tree"
      aria-label={label}
      aria-multiselectable
      onKeyDown={onKeyDown}
      // The gutter: with a fixed scrollbar, the marks stay in line with
      // the "Any section" row above the tree (it keeps the same gutter).
      className="min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto overscroll-contain px-2 pb-2"
    >
      {rows.map(({ node, expanded, match }) => {
        const path = isPath(node);
        const isSelected = !path && selected.includes(node.key);
        const count = counts.get(node.key) ?? 0;
        const empty = !path && count === 0 && !isSelected;
        return (
          <div
            key={node.key}
            role="treeitem"
            data-tree-key={node.key}
            aria-level={node.depth + 1}
            aria-expanded={childrenOf(node).length ? expanded : undefined}
            aria-selected={path ? undefined : isSelected}
            tabIndex={node.key === tabKey ? 0 : -1}
            onFocus={() => setFocusKey(node.key)}
            onClick={() => activate(node)}
            className={cn(
              "group/row flex cursor-pointer items-center gap-2 rounded-xl py-2 pe-3 transition-colors duration-150 select-none",
              "hover:bg-[#f3f4f6] focus-visible:bg-[#f3f4f6] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue",
              isSelected && "bg-un-blue-tint-50 hover:bg-un-blue-tint-50",
              node.depth === 0 && "mt-1 first:mt-0",
            )}
            style={{ paddingInlineStart: `${0.25 + node.depth * 1.125}rem` }}
          >
            {childrenOf(node).length ? (
              <span
                aria-hidden
                onClick={(event) => {
                  event.stopPropagation();
                  toggleOpen(node.key);
                }}
                className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-un-black/5 hover:text-foreground"
              >
                <ChevronRight
                  className={cn(
                    "size-4 transition-transform duration-200 motion-reduce:transition-none",
                    expanded && "rotate-90",
                  )}
                />
              </span>
            ) : (
              <span aria-hidden className="size-7 shrink-0" />
            )}
            <NodeLabel
              node={node}
              selected={isSelected}
              empty={empty}
              match={match}
            />
            {!path && (
              <>
                <span
                  className={cn(
                    "shrink-0 text-sm tabular-nums",
                    empty
                      ? "text-muted-foreground/50"
                      : "text-muted-foreground",
                    isSelected && "text-un-blue-shade",
                  )}
                >
                  {count.toLocaleString("en")}
                </span>
                <SelectionMark selected={isSelected} multiple />
              </>
            )}
          </div>
        );
      })}
      {rows.length === 0 && <NoMatches />}
    </div>
  );
}

function NodeLabel({
  node,
  selected,
  empty,
  match,
}: {
  node: BudgetNode;
  selected: boolean;
  empty: boolean;
  match: boolean;
}) {
  const tone = cn(
    selected ? "text-un-blue-shade" : "text-foreground",
    empty && "text-muted-foreground/70",
  );
  if (node.kind === "part")
    return (
      <span className="min-w-0 flex-1 py-0.5">
        <span className="block text-xs font-semibold text-muted-foreground">
          {node.number}
        </span>
        <span
          className={cn(
            "block text-[15px] leading-snug font-semibold",
            tone,
            match && "underline decoration-un-blue/40 underline-offset-4",
          )}
        >
          {node.title}
        </span>
      </span>
    );
  if (node.kind === "entity")
    return (
      <span
        className={cn(
          "line-clamp-2 min-w-0 flex-1 text-[15px] leading-snug",
          tone,
        )}
        title={node.title || node.number}
      >
        <span
          className={cn(
            "font-semibold",
            match && "underline decoration-un-blue/40 underline-offset-4",
          )}
        >
          {node.number}
        </span>
        {node.title && (
          <span className="text-muted-foreground"> {node.title}</span>
        )}
      </span>
    );
  const number =
    node.kind === "section"
      ? node.number.replace(/^Section\s+/, "")
      : node.number.replace(/^Subprogramme\s+/, "SP ");
  return (
    <span className="flex min-w-0 flex-1 items-baseline gap-2">
      <span
        className={cn(
          "shrink-0 rounded-md px-1.5 py-px text-[11px] font-semibold tabular-nums",
          node.kind === "section"
            ? "bg-un-blue-tint-50 text-un-blue-shade"
            : "bg-[#f3f4f6] text-muted-foreground",
        )}
        title={node.number}
      >
        {node.kind === "section" ? `Sec. ${number}` : number}
      </span>
      <span
        className={cn(
          "line-clamp-2 min-w-0 text-[15px] leading-snug",
          node.kind === "section" && "font-medium",
          tone,
          match && "underline decoration-un-blue/40 underline-offset-4",
        )}
        title={node.title}
      >
        {node.title || node.number}
      </span>
    </span>
  );
}
