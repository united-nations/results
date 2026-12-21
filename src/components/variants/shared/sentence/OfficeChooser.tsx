"use client";

import { useState } from "react";
import { normalizeSearchText } from "@/lib/search-text";
import { NoMatches, OptionRow, PopoverSearch } from "./ChoiceList";
import { PopoverHeading, moveFocus } from "./SentencePopover";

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

/** Body of the "by any entity" popover of a filter: the flat list of
 * entities, with a search, several choices. The budget structure, with
 * the entities in it, is the "under any section" popover (BudgetChooser;
 * owner, 21 Dec 2026). */
export function OfficeChooser({
  selected,
  offices,
  total,
  onToggle,
  matches,
  noun,
  onDone,
}: {
  /** Chosen keys ("entity:<id>"). */
  selected: string[];
  offices: OfficeChoice[];
  /** Count of "Any entity". */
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
      <PopoverHeading>Entity</PopoverHeading>
      <PopoverSearch
        value={term}
        onChange={setTerm}
        label="Search entities"
        onEnter={() => {
          // Enter chooses the only (or first) match.
          if (!terms) return;
          const first = visible[0]?.value;
          if (first && !selected.includes(first)) onToggle(first);
        }}
        placeholder="Search an acronym or a name"
      />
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
