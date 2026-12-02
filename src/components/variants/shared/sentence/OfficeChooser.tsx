"use client";

import { useState } from "react";
import { Building2, ListTree } from "lucide-react";
import { cn } from "@/lib/utils";
import { normalizeSearchText } from "@/lib/search-text";
import { BudgetTreeView } from "./BudgetTreeView";
import { NoMatches, OptionRow, PopoverSearch } from "./ChoiceList";
import { PopoverHeading, moveFocus } from "./SentencePopover";
import { searchBudgetTree } from "./sentence-filter";
import type { SentenceFilter } from "./useSentenceFilter";

export type OfficeMode = "offices" | "budget";

/** Body of the "by any office" popover: a pill toggle between the list of
 * offices and the budget structure, one search for both, several choices. */
export function OfficeChooser({
  filter,
  onDone,
}: {
  filter: SentenceFilter;
  onDone: () => void;
}) {
  const { state, counts, offices, budgetTree, toggleOffice } = filter;
  // Open on the budget tree when a budget node other than an office is set.
  const [mode, setMode] = useState<OfficeMode>(() =>
    state.offices.some((key) => !key.startsWith("entity:"))
      ? "budget"
      : "offices",
  );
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
  const chosen = state.offices.length;

  return (
    <>
      <PopoverHeading
        aside={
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
                ["offices", "Offices", Building2],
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
        }
      >
        Office
      </PopoverHeading>
      <PopoverSearch
        value={term}
        onChange={setTerm}
        label={
          mode === "offices" ? "Search offices" : "Search the budget structure"
        }
        onEnter={() => {
          // Enter chooses the only (or first) match.
          if (!terms) return;
          const first =
            mode === "offices"
              ? visible[0]?.value
              : searchBudgetTree(budgetTree, term)?.ranked[0];
          if (first && !state.offices.includes(first))
            toggleOffice(first, { commit: false });
        }}
        placeholder={
          mode === "offices"
            ? "Search an acronym or a name"
            : "Search a part, section, office or subprogramme"
        }
      />
      {mode === "offices" ? (
        <div
          role="listbox"
          aria-label="Offices"
          aria-multiselectable
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2"
          onKeyDown={(event) => moveFocus(event)}
        >
          {!terms && (
            <OptionRow
              selected={chosen === 0}
              count={counts.offices.total}
              onSelect={() => toggleOffice(null, { commit: false })}
              label="Any office"
            />
          )}
          {visible.map((office, index) => (
            <div key={office.value}>
              {office.budgetLine && !visible[index - 1]?.budgetLine && (
                <div className="mx-3 mt-2 border-t border-un-black/5 pt-3 pb-1 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                  Other budget lines
                </div>
              )}
              <OptionRow
                multiple
                selected={state.offices.includes(office.value)}
                count={office.count}
                onSelect={() => toggleOffice(office.value, { commit: false })}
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
        <BudgetTreeView
          // A new search starts from its own expansion.
          key={terms}
          tree={budgetTree}
          counts={counts.offices.map}
          selected={state.offices}
          onToggle={(key) => toggleOffice(key, { commit: false })}
          term={term}
        />
      )}
      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-un-black/5 px-4 py-2.5">
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {chosen === 0
            ? "Choose one or more"
            : `${chosen} chosen · ${filter.matches.length.toLocaleString("en")} ${filter.matches.length === 1 ? "result" : "results"}`}
        </span>
        <div className="flex items-center gap-1">
          {chosen > 0 && (
            <button
              type="button"
              onClick={() => toggleOffice(null, { commit: false })}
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
    </>
  );
}
