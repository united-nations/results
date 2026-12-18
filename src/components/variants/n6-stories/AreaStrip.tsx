"use client";

import { cn } from "@/lib/utils";
import { areaPill, type AreaRef } from "./area-filter";
import type { Story } from "./model";

/** The pill of transcripts.un.org (components/category-pill.tsx there):
 * label, colour dot, count; grey, no border; filled when selected. The
 * same classes here, so the sister sites look alike (owner, 18 Dec 2026). */
const pillBase =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const idle = "bg-gray-100 text-gray-700 hover:bg-gray-200";
const selectedPill = "bg-primary text-white";

/** The areas of work as filter pills, between the page lead and the filter
 * bar (owner, 18 Dec 2026, option B), with the label "Areas of work" in the
 * row. One pill per chapter in report order. A pill sets the sentence's
 * topic (the view then shows the area's results); a second click on the
 * active pill clears it. Counts are the results of each area under the
 * other filters; an area without any is dimmed and disabled, unless it is
 * the active one. */
export function AreaStrip({
  stories,
  active,
  counts,
  onToggle,
}: {
  stories: Story[];
  /** The topic set in the filter (a priority name), or null. */
  active: string | null;
  /** Results per priority name under the other filters; null while the
   * filter is not ready (no flash). */
  counts: ReadonlyMap<string, number> | null;
  onToggle: (area: AreaRef) => void;
}) {
  return (
    <ul
      aria-label="Areas of work"
      className="flex flex-wrap items-center gap-1.5"
    >
      {/* The label sits in the row, before the first pill (owner, 18 Dec
          2026); the list carries the same name for screen readers. */}
      <li aria-hidden className="me-1 text-xs font-semibold text-foreground">
        Areas of work
      </li>
      {stories.map((story) => {
        const { selected, count, disabled } = areaPill(story, {
          active,
          counts,
        });
        return (
          <li key={story.id}>
            <button
              type="button"
              aria-pressed={selected}
              aria-disabled={disabled || undefined}
              onClick={() => {
                if (!disabled) onToggle(story);
              }}
              className={cn(
                pillBase,
                selected ? selectedPill : idle,
                disabled && "cursor-default opacity-45 hover:bg-gray-100",
              )}
            >
              {story.title}
              {/* Selected: a solid white dot, clearly visible on bg-primary
                  (the area colour can be as dark as the pill). */}
              <span
                aria-hidden
                className={cn("size-1.5 rounded-full", selected && "bg-white")}
                style={selected ? undefined : { background: story.color }}
              />
              {/* Empty while not ready, so the pill does not flash. */}
              {count !== null && (
                <span
                  className={cn(
                    "ml-0.5 tabular-nums",
                    selected ? "opacity-75" : "opacity-50",
                  )}
                >
                  {count.toLocaleString("en")}
                  <span className="sr-only">
                    {count === 1 ? " result" : " results"}
                  </span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
