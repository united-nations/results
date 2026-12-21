"use client";

import { useState } from "react";
import { Building2, ListTree } from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizeSearchText } from "@/lib/search-text";
import { BudgetTreeView } from "./BudgetTreeView";
import { NoMatches, OptionRow, PopoverSearch } from "./ChoiceList";
import { PopoverHeading, moveFocus } from "./SentencePopover";
import { searchBudgetTree, type BudgetTree } from "./sentence-filter";

export type OfficeMode = "offices" | "budget";

/** One office in the list: the acronym in bold, the short name after it. */
export type OfficeChoice = {
  /** `entity:<id>`, the same key the budget tree uses. */
  value: string;
  code: string;
  short: string;
  /** Full name: searched, and shown on hover. */
  name: string;
  count: number;
  /** A budget line listed like an office ("Sectoral advisory services"):
   * listed last, under "Other budget lines". */
  budgetLine?: boolean;
  /** A heading before this entry (e.g. its topic), when not searching. */
  group?: string;
};

/** Body of the "by any entity" popover of a filter: the list of offices,
 * with a search, several choices. With `budgetTree` (deliverables), a pill
 * toggle switches to the budget structure, one search for both. Without it
 * (results, which have their own "under any section" slot), offices only. */
export function OfficeChooser({
  selected,
  offices,
  total,
  budgetTree,
  budgetCounts,
  onToggle,
  matches,
  noun,
  onDone,
}: {
  /** Chosen keys ("entity:<id>"; with `budgetTree` also "section:3", …). */
  selected: string[];
  offices: OfficeChoice[];
  /** Count of "Any entity". */
  total: number;
  /** The budget structure as a second mode; leave out for offices only. */
  budgetTree?: BudgetTree;
  budgetCounts?: Map<string, number>;
  /** Adds or removes one key; null clears the choice. */
  onToggle: (key: string | null) => void;
  /** Count of the filter's matches, with its noun (singular, plural). */
  matches: number;
  noun: [string, string];
  onDone: () => void;
}) {
  // Open on the budget tree when a budget node other than an office is set.
  const [chosenMode, setMode] = useState<OfficeMode>(() =>
    selected.some((key) => !key.startsWith("entity:")) ? "budget" : "offices",
  );
  const mode: OfficeMode = budgetTree ? chosenMode : "offices";
  const [term, setTerm] = useState("");
  const terms = normalizeSearchText(term).trim();
  const matching = terms
    ? offices.filter((office) =>
        normalizeSearchText(
          `${office.code} ${office.short} ${office.name}`,
        ).includes(terms),
      )
    : offices;
  // Budget units without an office ("Sectoral advisory services") come
  // last, under their own heading.
  const visible = [
    ...matching.filter((office) => !office.budgetLine),
    ...matching.filter((office) => office.budgetLine),
  ];
  const chosen = selected.length;

  return (
    <>
      <PopoverHeading
        aside={
          budgetTree && (
            <div
              role="radiogroup"
              aria-label="Show"
              className="flex rounded-full bg-[#f0f1f3] p-1"
              onKeyDown={(event) => {
                if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
                  return;
                event.preventDefault();
                const next = mode === "offices" ? "budget" : "offices";
                setMode(next);
                event.currentTarget
                  .querySelector<HTMLElement>(`[data-mode=${next}]`)
                  ?.focus();
              }}
            >
              {(
                [
                  ["offices", "Entities", Building2],
                  ["budget", "Budget structure", ListTree],
                ] as const
              ).map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  data-mode={value}
                  aria-checked={mode === value}
                  tabIndex={mode === value ? 0 : -1}
                  onClick={() => setMode(value)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition-[color,background-color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-un-blue",
                    mode === value
                      ? "bg-white text-un-blue-shade shadow-[0_1px_2px_rgb(0_0_0/0.08),0_2px_8px_-2px_rgb(0_0_0/0.12)]"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon aria-hidden className="size-3.5" />
                  {label}
                </button>
              ))}
            </div>
          )
        }
      >
        Office
      </PopoverHeading>
      <PopoverSearch
        value={term}
        onChange={setTerm}
        label={
          mode === "offices" ? "Search entities" : "Search the budget structure"
        }
        onEnter={() => {
          // Enter chooses the only (or first) match.
          if (!terms) return;
          const first =
            mode === "offices"
              ? visible[0]?.value
              : budgetTree && searchBudgetTree(budgetTree, term)?.ranked[0];
          if (first && !selected.includes(first)) onToggle(first);
        }}
        placeholder={
          mode === "offices"
            ? "Search an acronym or a name"
            : "Search a part, section, entity or programme"
        }
      />
      {mode === "offices" ? (
        <div
          role="listbox"
          aria-label="Entities"
          aria-multiselectable
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2"
          onKeyDown={(event) => moveFocus(event)}
        >
          {!terms && (
            <OptionRow
              selected={chosen === 0}
              count={total}
              onSelect={() => onToggle(null)}
              label="Any entity"
            />
          )}
          {visible.map((office, index) => (
            <div key={office.value}>
              {office.budgetLine && !visible[index - 1]?.budgetLine ? (
                <div className="mx-3 mt-2 border-t border-un-black/5 pt-3 pb-1 text-sm font-semibold text-muted-foreground">
                  Other budget lines
                </div>
              ) : (
                !terms &&
                office.group && (
                  <div className="mx-3 mt-2 border-t border-un-black/5 pt-3 pb-1 text-sm font-semibold text-muted-foreground">
                    {office.group}
                  </div>
                )
              )}
              <OptionRow
                multiple
                selected={selected.includes(office.value)}
                count={office.count}
                onSelect={() => onToggle(office.value)}
                label={
                  <span className="line-clamp-2" title={office.name}>
                    <span className="font-semibold">{office.code}</span>
                    {office.short !== office.code && (
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        {office.short}
                      </span>
                    )}
                  </span>
                }
              />
            </div>
          ))}
          {visible.length === 0 && <NoMatches />}
        </div>
      ) : (
        budgetTree && (
          <BudgetTreeView
            // A new search starts from its own expansion.
            key={terms}
            tree={budgetTree}
            counts={budgetCounts ?? new Map()}
            selected={selected}
            onToggle={(key) => onToggle(key)}
            term={term}
          />
        )
      )}
      <ChooserFooter
        chosen={chosen}
        matches={matches}
        noun={noun}
        onClear={() => onToggle(null)}
        onDone={onDone}
      />
    </>
  );
}

/** The footer of a multiple-choice popover: how many chosen and the
 * count of matches, Clear and Done. */
export function ChooserFooter({
  chosen,
  matches,
  noun,
  onClear,
  onDone,
}: {
  chosen: number;
  matches: number;
  noun: [string, string];
  onClear: () => void;
  onDone: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-t border-un-black/5 px-4 py-2.5">
      <span className="text-sm text-muted-foreground" aria-live="polite">
        {chosen === 0
          ? "Choose one or more"
          : `${chosen} chosen · ${matches.toLocaleString("en")} ${matches === 1 ? noun[0] : noun[1]}`}
      </span>
      <div className="flex items-center gap-1">
        {chosen > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="h-8 rounded-full px-3 text-sm text-muted-foreground hover:bg-un-black/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-un-blue"
          >
            Clear
          </button>
        )}
        <button
          type="button"
          onClick={onDone}
          className="h-8 rounded-full bg-un-blue-shade px-4 text-sm font-medium text-white hover:bg-un-blue-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
        >
          Done
        </button>
      </div>
    </div>
  );
}
