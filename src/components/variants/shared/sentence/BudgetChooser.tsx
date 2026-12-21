"use client";

import { useState } from "react";
import { normalizeSearchText } from "@/lib/search-text";
import { BudgetTreeView } from "./BudgetTreeView";
import { OptionRow, PopoverSearch } from "./ChoiceList";
import { ChooserFooter } from "./OfficeChooser";
import { PopoverHeading } from "./SentencePopover";
import {
  searchBudgetTree,
  type BudgetNodeKind,
  type BudgetTree,
} from "./sentence-filter";

// Module-level, so the tree's rows are not rebuilt on every render.
/** Parts open at first, so the sections show. */
const openKinds: readonly BudgetNodeKind[] = ["part"];

/** Body of the "under any section" popover of the results and the
 * deliverables filters: the budget structure open at Part › Section, the
 * hierarchy of the budget side panels (Part › Section › Entity ›
 * Subprogramme; owner, 21 Dec 2026), every level selectable. An entity
 * is listed once, under its own section (not under Sect. 23); choosing it
 * covers all its results, Sect. 23 ones included, as the entity slot and
 * the side panels do. One search, several choices. */
export function BudgetChooser({
  selected,
  tree,
  counts,
  total,
  onToggle,
  matches,
  noun,
  onDone,
}: {
  /** Chosen keys ("part:II", "section:3", "entity:<id>", "programme:<entity>:<id>"). */
  selected: string[];
  tree: BudgetTree;
  /** Results per key with every other choice applied. */
  counts: Map<string, number>;
  /** Count of "Any section". */
  total: number;
  /** Adds or removes one key; null clears the choice. */
  onToggle: (key: string | null) => void;
  /** Count of the filter's matches, with its noun (singular, plural). */
  matches: number;
  noun: [string, string];
  onDone: () => void;
}) {
  const [term, setTerm] = useState("");
  const terms = normalizeSearchText(term).trim();
  return (
    <>
      <PopoverHeading>Budget section</PopoverHeading>
      <PopoverSearch
        value={term}
        onChange={setTerm}
        label="Search the budget"
        onEnter={() => {
          // Enter chooses the best match with results under the other
          // choices.
          if (!terms) return;
          const first = searchBudgetTree(tree, term)?.ranked.find(
            (key) => (counts.get(key) ?? 0) > 0,
          );
          if (first && !selected.includes(first)) onToggle(first);
        }}
        placeholder="Search a part, section, entity or programme"
      />
      {!terms && (
        // The same scrollbar gutter as the tree below, so the marks line
        // up (an empty gutter where the browser shows fixed scrollbars).
        <div
          role="listbox"
          aria-label="Any section"
          className="shrink-0 [scrollbar-gutter:stable] overflow-y-hidden px-2"
        >
          <OptionRow
            selected={selected.length === 0}
            count={total}
            onSelect={() => onToggle(null)}
            label="Any section"
          />
        </div>
      )}
      <BudgetTreeView
        // A new search starts from its own expansion.
        key={terms}
        tree={tree}
        counts={counts}
        selected={selected}
        onToggle={(key) => onToggle(key)}
        term={term}
        openKinds={openKinds}
        label="Budget sections"
      />
      <ChooserFooter
        chosen={selected.length}
        matches={matches}
        noun={noun}
        onClear={() => onToggle(null)}
        onDone={onDone}
      />
    </>
  );
}
