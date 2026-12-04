"use client";

import { useLayoutEffect, useRef, type CSSProperties } from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { withBasePath } from "@/lib/paths";
import { cn } from "@/lib/utils";
import type { Story } from "./model";
import styles from "./stories.module.css";

/** Tiles that the editorial grid shows large (see stories.module.css). */
const large = new Set([0, 4]);

/** A tile lead shows only when it fits whole: a lead cut by the line
 * clamp can stop mid-number ("… and 11…"), S4. The chapter repeats it. */
function useWholeLeads() {
  const list = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    const check = () => {
      for (const lead of element.querySelectorAll<HTMLElement>(
        "[data-tile-lead]",
      )) {
        lead.style.display = "";
        // A clamped box keeps its height; the text inside is taller.
        const cut = lead.scrollHeight > lead.clientHeight + 1;
        // The tile is too short for the lead: the content (bottom aligned)
        // would start in the top fifth, where the shade is too light for
        // white text.
        const link = lead.parentElement!;
        const number = link.querySelector("[data-tile-number]");
        const box = link.getBoundingClientRect();
        const over =
          !!number &&
          number.getBoundingClientRect().top < box.top + box.height * 0.2;
        if (cut || over) lead.style.display = "none";
      }
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return list;
}

/** The opening: one photo tile per priority area, in an editorial grid. */
export function Mosaic({
  stories,
  muted,
  onJump,
}: {
  stories: Story[];
  /** Areas without results for the current filter. */
  muted?: Set<string>;
  onJump: (id: string) => void;
}) {
  const list = useWholeLeads();
  return (
    <ul ref={list} className={styles.mosaic} aria-label="Priority areas">
      {stories.map((story, index) => {
        const big = large.has(index);
        const dim = muted?.has(story.id) ?? false;
        return (
          <li
            key={story.id}
            className={cn(styles.tile, "transition-opacity duration-300")}
            style={
              {
                "--area": story.color,
                opacity: dim ? 0.45 : undefined,
              } as CSSProperties
            }
          >
            <a
              href={`#${story.id}`}
              onClick={(event) => {
                event.preventDefault();
                onJump(story.id);
              }}
              className={styles.tileLink}
            >
              {story.photo && (
                <Image
                  src={withBasePath(story.photo.src)}
                  alt=""
                  width={story.photo.width}
                  height={story.photo.height}
                  sizes={
                    big
                      ? "(min-width: 1024px) 44rem, 100vw"
                      : "(min-width: 1024px) 22rem, (min-width: 640px) 50vw, 100vw"
                  }
                  loading={index < 5 ? "eager" : undefined}
                  fetchPriority={index < 3 ? "high" : undefined}
                  className={cn(styles.tileImage, dim && "grayscale")}
                />
              )}
              <span className={styles.tileShade} aria-hidden="true" />
              <span
                data-tile-number
                className="text-xs font-medium tracking-[0.18em] text-white/75 tabular-nums"
              >
                {String(story.number).padStart(2, "0")}
              </span>
              <span
                className={cn(
                  "mt-1 flex items-center gap-2 font-bold tracking-tight",
                  big
                    ? cn(
                        index === 0 ? "text-2xl" : "text-lg",
                        "leading-tight sm:text-4xl lg:text-[2.75rem] lg:leading-none",
                      )
                    : index === 8
                      ? "text-lg leading-tight sm:text-[1.75rem]"
                      : "text-lg leading-tight sm:text-[1.375rem]",
                )}
              >
                <span className="[text-wrap:balance]">{story.title}</span>
                <ArrowRight
                  aria-hidden="true"
                  className={cn(
                    styles.tileArrow,
                    big ? "size-7" : "size-5 max-sm:hidden",
                    "shrink-0",
                  )}
                />
              </span>
              {story.headline && (
                <span
                  data-tile-lead
                  className={cn(
                    "mt-2 font-light text-white/90 max-sm:hidden",
                    big
                      ? "line-clamp-3 max-w-[34rem] text-base sm:text-lg lg:text-xl lg:leading-snug"
                      : "line-clamp-4 text-[0.9375rem] leading-snug",
                  )}
                >
                  {story.headline}
                </span>
              )}
              {dim && (
                <span className="mt-2 text-xs font-medium text-white/85">
                  Nothing matches the filter
                </span>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** With a filter: one compact row of the areas that have matches, most
 * matches first, so the first chapter starts close to the top. */
export function MosaicStrip({
  stories,
  counts,
  onJump,
}: {
  stories: Story[];
  /** Null while the filter is not ready: no count flash. */
  counts: Map<string, number> | null;
  onJump: (id: string) => void;
}) {
  return (
    <ul
      aria-label="Priority areas with matching results"
      className="-mx-4 flex [scrollbar-width:none] gap-3 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
    >
      {stories.map((story) => (
        <li key={story.id} className="shrink-0">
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
            {story.photo ? (
              <Image
                src={withBasePath(story.photo.src)}
                alt=""
                width={story.photo.width}
                height={story.photo.height}
                sizes="3rem"
                className="size-10 rounded-full object-cover"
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
              {counts && (
                <span className="block text-foreground/70 tabular-nums">
                  {counts.get(story.id) ?? 0}{" "}
                  {counts.get(story.id) === 1 ? "result" : "results"}
                </span>
              )}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
