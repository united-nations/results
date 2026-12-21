"use client";

import { PrototypeBar } from "@/components/prototype/PrototypeBar";
import { SHOW_PEACEKEEPING, SHOW_VERSIONS } from "@/lib/site-variant";
import { cn } from "@/lib/utils";
import { updateUrlParams, useUrlSearch } from "./shared/sentence/url-state";

/** The peacekeeping results join the Results page with `?pk=with`: only
 * in a profile with both flags, peacekeeping and versions (extended;
 * docs/peacekeeping/PLAN.md §9). */
const peacekeepingVersionShown = SHOW_VERSIONS && SHOW_PEACEKEEPING;

export function peacekeepingFrom(search: string) {
  return (
    peacekeepingVersionShown && new URLSearchParams(search).get("pk") === "with"
  );
}

const options = [
  {
    on: false,
    label: "Programme budget",
    description: "The results of the programme budget only.",
  },
  {
    on: true,
    label: "With peacekeeping",
    description:
      "Also the results of the peacekeeping missions and support offices in 2024/25 (their budget reports), under Peace and security.",
  },
] as const;

/** "Peacekeeping:" in the bar. It keeps every other parameter (the
 * filter, an open panel). */
function PeacekeepingSwitch() {
  const on = peacekeepingFrom(useUrlSearch());
  return (
    <div
      role="radiogroup"
      aria-label="Peacekeeping"
      className="flex shrink-0 items-center gap-1"
    >
      <span className="me-1.5 text-xs whitespace-nowrap text-white/50">
        Peacekeeping:
      </span>
      {options.map((option) => {
        const selected = option.on === on;
        return (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={selected}
            title={option.description}
            onClick={() => updateUrlParams({ pk: option.on ? "with" : null })}
            className={cn(
              "inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-xs whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue",
              selected
                ? "bg-white font-semibold text-[#1b1a17] shadow-sm"
                : "text-white/80 ring-1 ring-white/15 ring-inset hover:bg-white/10 hover:text-white",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** The prototype bar of the Results page: only this switch (the page has
 * no other version). Nothing without the flags. */
export function PeacekeepingBar() {
  if (!peacekeepingVersionShown) return null;
  return (
    <PrototypeBar options={[]} groups={[]} defaultId="">
      <PeacekeepingSwitch />
    </PrototypeBar>
  );
}
