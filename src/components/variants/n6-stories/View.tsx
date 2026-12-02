"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { DisplayTitle, Eyebrow } from "@/components/look";
import { belowHeader, headerHeight } from "@/components/site/header-offset";
import type { VariantProps } from "../types";
import { SentenceFilter, useSentenceFilter } from "../shared/sentence";
import { allSecretariatMoney, resultsScopeNote } from "../shared/money";
import { buildStories } from "./model";
import { Mosaic, MosaicStrip } from "./Mosaic";
import { Story, type StoryMatch } from "./Story";
import { StoryNav } from "./StoryNav";
import styles from "./stories.module.css";

/** Space under the site header taken by the sticky sentence bar (0.5rem +
 * 3.5rem + 0.5rem). Chapters use it as scroll-margin-top (4.5rem). */
const barHeight = 72;

const numberWords = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
];

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Width of the page without a classic scrollbar (the root element keeps a
 * stable scrollbar gutter), for the full-bleed photo blocks. */
function useBleedWidth(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = () =>
      element.style.setProperty(
        "--bleed-width",
        `${document.body.clientWidth}px`,
      );
    update();
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, [ref]);
}

export default function View(props: VariantProps) {
  const { results, context, edition, budget, mandates } = props;
  const stories = useMemo(
    () => buildStories(results, context),
    [results, context],
  );

  const { filterOptions } = props;
  const filter = useSentenceFilter({
    results,
    filterOptions,
    context,
    edition,
  });
  // Each chapter shows only what fits the sentence; null: nothing is set.
  const matches = useMemo(() => {
    if (!filter.isSet)
      return new Map<string, StoryMatch | null>(
        stories.map((story) => [story.id, null]),
      );
    const ids = new Set(filter.matches.map((result) => result.id));
    return new Map<string, StoryMatch | null>(
      stories.map((story) => [
        story.id,
        {
          results: story.results.filter((result) => ids.has(result.id)),
          units: story.units.filter((unit) =>
            unit.results.some((result) => ids.has(result.id)),
          ),
        },
      ]),
    );
  }, [stories, filter.isSet, filter.matches]);
  // With a filter: only chapters with matches, most matches first.
  const shown = useMemo(() => {
    if (!filter.isSet) return stories;
    return stories
      .filter((story) => matches.get(story.id)?.results.length)
      .toSorted(
        (a, b) =>
          matches.get(b.id)!.results.length - matches.get(a.id)!.results.length,
      );
  }, [stories, matches, filter.isSet]);
  const counts = useMemo(
    () =>
      new Map(
        stories.map((story) => [
          story.id,
          matches.get(story.id)?.results.length ?? story.results.length,
        ]),
      ),
    [stories, matches],
  );
  const empty = stories.filter((story) => !shown.includes(story));
  const scopeNote = useMemo(() => {
    const all = allSecretariatMoney(budget);
    return all ? resultsScopeNote(all) : null;
  }, [budget]);
  // "Other work" is a chapter, not a story (no photo, no report chapter).
  const photoStories = stories.filter((story) => story.photo).length;

  // A chapter chip changes the whole sentence; keep that chapter where the
  // reader sees it while the chapters above it change.
  // The filter updates in more than one render (the matches are deferred),
  // so the anchor holds for a moment and is applied after each of them.
  const anchor = useRef<{ id: string; top: number; until: number } | null>(
    null,
  );
  const keepInView = useCallback((id: string) => {
    const element = document.getElementById(id);
    if (element)
      anchor.current = {
        id,
        top: element.getBoundingClientRect().top,
        until: performance.now() + 1500,
      };
  }, []);
  useLayoutEffect(() => {
    const saved = anchor.current;
    if (!saved) return;
    if (performance.now() > saved.until) {
      anchor.current = null;
      return;
    }
    const element = document.getElementById(saved.id);
    if (element)
      window.scrollBy({
        top: element.getBoundingClientRect().top - saved.top,
        behavior: "instant",
      });
  });

  const root = useRef<HTMLDivElement>(null);
  useBleedWidth(root);

  // The chapter bar appears once the reader has passed the mosaic.
  const mosaic = useRef<HTMLDivElement>(null);
  const [barVisible, setBarVisible] = useState(false);
  useEffect(() => {
    const element = mosaic.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setBarVisible(
          !entry.isIntersecting && entry.boundingClientRect.top < 0,
        ),
      { rootMargin: "-120px 0px 0px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const [current, setCurrent] = useState<string | null>(null);
  const jumping = useRef<number | null>(null);
  const jump = useCallback((id: string) => {
    const element = document.getElementById(id);
    if (!element) return;
    setCurrent(id);
    // Keep the clicked chapter current while the smooth scroll runs.
    if (jumping.current) window.clearTimeout(jumping.current);
    jumping.current = window.setTimeout(() => (jumping.current = null), 1000);
    element.scrollIntoView({
      behavior: reducedMotion() ? "auto" : "smooth",
      block: "start",
    });
    history.replaceState(null, "", `#${id}`);
  }, []);

  // A link with ?about=<area> (the home tiles) lands on that chapter, once
  // the filter has read the URL. The page pads anchors by the header height
  // (scroll-padding); the chapter's scroll-margin adds only the bar.
  const landed = useRef(false);
  const topic = filter.state.topic;
  useEffect(() => {
    if (landed.current || !filter.ready) return;
    landed.current = true;
    if (!topic) return;
    const story = stories.find((item) => item.name === topic);
    const element = story && document.getElementById(story.id);
    if (!element) return;
    element.scrollIntoView({ behavior: "instant", block: "start" });
  }, [filter.ready, topic, stories]);

  useEffect(() => {
    const update = () => {
      if (jumping.current) return;
      const offset = headerHeight() + barHeight + window.innerHeight * 0.35;
      let found: string | null = null;
      for (const section of document.querySelectorAll<HTMLElement>(
        "[data-story]",
      )) {
        if (section.getBoundingClientRect().top <= offset) found = section.id;
        else break;
      }
      setCurrent(found);
    };
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div ref={root} className={styles.root}>
      <StoryNav
        stories={shown}
        current={current}
        visible={barVisible}
        onJump={jump}
        context={context}
      />

      <header className="pt-2 pb-6 sm:pt-4 sm:pb-8">
        <Eyebrow>The year in review</Eyebrow>
        {filter.isSet && filter.ready ? (
          // With a filter the title says what is left (one chapter: its
          // name and count; none: so).
          <DisplayTitle
            lead={
              shown.length === 0
                ? "No story"
                : shown.length === 1
                  ? `${shown[0].title}:`
                  : `${numberWords[shown.length] ?? shown.length} stories`
            }
            className="mt-3 max-w-5xl"
          >
            {" "}
            {shown.length === 0
              ? "has results that fit this sentence"
              : `${filter.matches.length.toLocaleString("en")} ${shown.length === 1 ? "" : "matching "}${filter.matches.length === 1 ? "result" : "results"}`}
          </DisplayTitle>
        ) : (
          <DisplayTitle
            lead={`${numberWords[photoStories] ?? photoStories} stories`}
            className="mt-3 max-w-5xl"
          >
            {" "}
            of what was achieved, for whom, and by which programmes
          </DisplayTitle>
        )}
      </header>

      {/* The compact sentence (C4), sticky under the site header. */}
      <div
        className="sticky z-30 py-2"
        style={{
          top: belowHeader,
          borderImage:
            "linear-gradient(var(--background), var(--background)) fill 0 / / 0 100vmax",
        }}
      >
        <SentenceFilter filter={filter} variant="compact" />
      </div>

      <div
        ref={mosaic}
        className={
          filter.isSet ? "pt-6 pb-10 sm:pt-8" : "pt-6 pb-16 sm:pt-8 sm:pb-24"
        }
      >
        {filter.isSet ? (
          shown.length > 0 && (
            <MosaicStrip
              stories={shown}
              counts={filter.ready ? counts : null}
              onJump={jump}
            />
          )
        ) : (
          <>
            <Mosaic
              stories={stories.filter((story) => story.photo)}
              onJump={jump}
            />
            {stories
              .filter((story) => !story.photo)
              .map((story) => (
                <p key={story.id} className="mt-4 text-sm text-foreground/75">
                  And {story.results.length} results without a main priority
                  area:{" "}
                  <a
                    href={`#${story.id}`}
                    onClick={(event) => {
                      event.preventDefault();
                      jump(story.id);
                    }}
                    className="rounded-sm font-medium text-un-blue-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    {story.title}
                  </a>
                </p>
              ))}
          </>
        )}
      </div>

      {shown.map((story, index) => (
        <Story
          key={story.id}
          story={story}
          match={matches.get(story.id) ?? null}
          filter={filter}
          eager={index === 0 && filter.isSet}
          scopeNote={index === 0 ? scopeNote : null}
          onAnchor={keepInView}
          edition={edition}
          budget={budget}
          mandates={mandates}
          context={context}
        />
      ))}

      {filter.isSet && empty.length > 0 && (
        <p className="mt-8 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-foreground/10 pt-5 text-sm text-muted-foreground">
          <span>
            {shown.length === 0
              ? "No area has matching results."
              : `${empty.length} other ${empty.length === 1 ? "area has" : "areas have"} no matching results:`}
          </span>
          {shown.length > 0 && (
            <span className="text-foreground/80">
              {empty.map((story) => story.title).join(" · ")}
            </span>
          )}
          <button
            type="button"
            onClick={() => filter.reset()}
            className="ms-auto rounded-full px-3 py-1 font-medium text-un-blue-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Show all results
          </button>
        </p>
      )}
    </div>
  );
}
