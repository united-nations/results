"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { withBasePath } from "@/lib/paths";
import { cn } from "@/lib/utils";
import type { Story } from "./model";
import styles from "./stories.module.css";

/** The opening: one compact pill per chapter (photo thumbnail, name, result
 * count), always in report order. The home page has the large photo tiles
 * and each chapter its photo hero, so the pills only lead to the chapters.
 * The strip keeps its shape with and without a filter: a filter changes
 * the counts and mutes the chapters without matches. */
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
  /** One more pill at the end of the strip (the budget browser). */
  after?: ReactNode;
}) {
  return (
    <ul
      aria-label="Priority areas"
      className="-mx-4 flex [scrollbar-width:none] gap-3 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
    >
      {stories.map((story) => {
        const dim = muted.has(story.id);
        const count = counts?.get(story.id) ?? 0;
        const content = (
          <>
            {story.photo ? (
              <Image
                src={withBasePath(story.photo.src)}
                alt=""
                width={story.photo.width}
                height={story.photo.height}
                sizes="3rem"
                style={{ objectPosition: story.photo.focus }}
                className={cn(
                  "size-10 rounded-full object-cover",
                  dim && "grayscale",
                )}
              />
            ) : (
              <span
                className="size-10 rounded-full"
                style={{ background: story.color }}
              />
            )}
            <span className="text-sm leading-tight">
              <span className="block font-semibold text-foreground">
                {story.title}
              </span>
              {/* Kept empty while not ready, so the pill does not jump. */}
              <span className="block min-h-[1.25em] text-foreground/70 tabular-nums">
                {counts &&
                  (dim
                    ? "No matches"
                    : `${count.toLocaleString("en")} ${count === 1 ? "result" : "results"}`)}
              </span>
            </span>
          </>
        );
        return (
          <li key={story.id} className="shrink-0">
            {dim ? (
              // The chapter is not on the page: nothing to jump to.
              <span className="flex items-center gap-3 rounded-full bg-white/60 py-1.5 ps-1.5 pe-4 opacity-55">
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
                  styles.lift,
                  "flex items-center gap-3 rounded-full bg-white py-1.5 ps-1.5 pe-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                )}
              >
                {content}
              </a>
            )}
          </li>
        );
      })}
      {after && <li className="shrink-0">{after}</li>}
    </ul>
  );
}
