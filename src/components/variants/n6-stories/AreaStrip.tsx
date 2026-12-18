"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Story } from "./model";

/** The pill of transcripts.un.org (components/category-pill.tsx there):
 * label, colour dot, count; grey, no border. The same classes here, so the
 * sister sites look alike (owner, 18 Dec 2026). */
export const areaPill =
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors";
const idle = "bg-gray-100 text-gray-700 hover:bg-gray-200";

/** The areas of work at a glance, between the page lead and the filter bar
 * (owner, 18 Dec 2026), with the label "Areas of work" in the row. One
 * pill per chapter
 * in report order, each jumping to its chapter; then the budget browser.
 * A filter changes the counts and mutes the chapters without matches. */
export function AreaStrip({
  stories,
  counts,
  muted,
  onJump,
  after,
}: {
  stories: Story[];
  /** Results per chapter; null while the filter is not ready (no flash). */
  counts: Map<string, number> | null;
  /** Chapters without matches for the filter: not on the page. */
  muted: Set<string>;
  onJump: (id: string) => void;
  /** One more item at the end of the row (the budget browser). */
  after?: ReactNode;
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
        const dim = muted.has(story.id);
        const count = counts?.get(story.id) ?? 0;
        const content = (
          <>
            {story.title}
            <span
              aria-hidden
              className="size-1.5 rounded-full"
              style={{ background: story.color }}
            />
            {/* Empty while not ready, so the pill does not flash. */}
            {counts && (
              <span className="ml-0.5 tabular-nums opacity-50">
                {dim ? 0 : count.toLocaleString("en")}
                <span className="sr-only">
                  {!dim && count === 1 ? " result" : " results"}
                </span>
              </span>
            )}
          </>
        );
        return (
          <li key={story.id}>
            {dim ? (
              // The chapter is not on the page: nothing to jump to.
              <span
                className={cn(areaPill, "bg-gray-100 text-gray-700 opacity-45")}
              >
                {content}
              </span>
            ) : (
              <a
                href={`#${story.id}`}
                onClick={(event) => {
                  event.preventDefault();
                  onJump(story.id);
                }}
                className={cn(
                  areaPill,
                  idle,
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                )}
              >
                {content}
              </a>
            )}
          </li>
        );
      })}
      {after && <li>{after}</li>}
    </ul>
  );
}
