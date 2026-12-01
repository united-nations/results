"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { typography } from "@un-eosg/ui/typography";
import type { VariantProps } from "../types";
import {
  beneficiaryLabel,
  buildChapters,
  type Chapter as ChapterData,
} from "./chapters";
import { Chapter } from "./Chapter";
import type { ChaptersData } from "./data";

const navHeight = "3rem";

function scrollToChapter(id: string) {
  const element = document.getElementById(id);
  if (!element) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({
    behavior: reduce ? "auto" : "smooth",
    block: "start",
  });
  history.replaceState(null, "", `#${id}`);
}

function ChapterCard({ chapter }: { chapter: ChapterData }) {
  const top = chapter.beneficiaries
    .slice(0, 2)
    .map(({ value }) => beneficiaryLabel(value));
  return (
    <a
      href={`#${chapter.id}`}
      onClick={(event) => {
        event.preventDefault();
        scrollToChapter(chapter.id);
      }}
      className="group block h-full border-t-[3px] pt-3 pb-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      style={{ borderTopColor: chapter.color }}
    >
      <span
        className={`${typography.subTitle} block group-hover:text-un-blue-text group-hover:underline group-hover:underline-offset-4`}
      >
        {chapter.shortName}
      </span>
      <span className={`${typography.meta} mt-1 block`}>
        {chapter.units.length}{" "}
        {chapter.units.length === 1 ? "programme" : "programmes"} ·{" "}
        {chapter.results.length}{" "}
        {chapter.results.length === 1 ? "result" : "results"}
      </span>
      {top.length > 0 && (
        <span
          className={`${typography.meta} mt-1 block truncate`}
          title={`Mostly for: ${top.join(" · ")}`}
        >
          Mostly for: {top.join(" · ")}
        </span>
      )}
    </a>
  );
}

function ChapterNav({
  chapters,
  visible,
  active,
}: {
  chapters: ChapterData[];
  visible: boolean;
  active: string | null;
}) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!visible || !active) return;
    // Scroll only the list, never the page, so a running smooth scroll to a
    // chapter is not interrupted.
    const element = list.current;
    const item = element?.querySelector<HTMLElement>(
      `[data-target="${active}"]`,
    );
    if (!element || !item) return;
    const box = element.getBoundingClientRect();
    const target = item.getBoundingClientRect();
    const margin = 48;
    if (target.left < box.left + margin)
      element.scrollBy({
        left: target.left - box.left - margin,
        behavior: "smooth",
      });
    else if (target.right > box.right - margin)
      element.scrollBy({
        left: target.right - box.right + margin,
        behavior: "smooth",
      });
  }, [active, visible]);
  // Fade the edge where more chapters are hidden, so the reader can see that
  // the list scrolls.
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const update = () => {
      const start = Math.abs(element.scrollLeft);
      setEdges({
        start: start > 1,
        end: start + element.clientWidth < element.scrollWidth - 1,
      });
    };
    update();
    element.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      element.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);
  const mask = `linear-gradient(to right, ${edges.start ? "transparent" : "black"}, black 3rem, black calc(100% - 3rem), ${edges.end ? "transparent" : "black"})`;
  return (
    <nav
      aria-label="Chapters"
      aria-hidden={!visible}
      inert={!visible}
      className={`fixed inset-x-0 z-30 border-b bg-background/95 backdrop-blur-sm transition duration-200 ${
        visible
          ? "translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-2 opacity-0"
      }`}
      style={{ top: "var(--site-header-height, 0px)", height: navHeight }}
    >
      <div className="mx-auto h-full max-w-6xl px-4 sm:px-8 lg:px-16">
        <ul
          ref={list}
          style={{ maskImage: mask, WebkitMaskImage: mask }}
          className="flex h-full [scrollbar-width:none] items-stretch gap-5 overflow-x-auto"
        >
          {chapters.map((chapter) => {
            const current = chapter.id === active;
            return (
              <li key={chapter.id} className="flex shrink-0">
                <a
                  href={`#${chapter.id}`}
                  data-target={chapter.id}
                  aria-current={current ? "location" : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    scrollToChapter(chapter.id);
                  }}
                  className={`${typography.body} flex items-center border-b-2 whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                    current
                      ? "border-un-blue text-un-blue-text"
                      : "border-transparent text-foreground hover:text-un-blue-text"
                  }`}
                >
                  {chapter.shortName}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

export default function View(props: VariantProps) {
  const { results, context, edition, budget, mandates } = props;
  const data = (props.data as ChaptersData | undefined) ?? null;
  const chapters = useMemo(
    () => buildChapters(results, context),
    [results, context],
  );
  const grid = useRef<HTMLElement>(null);
  const [navVisible, setNavVisible] = useState(false);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const element = grid.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) =>
      setNavVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const update = () => {
      const offset =
        (Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--site-header-height",
          ),
        ) || 0) +
        window.innerHeight * 0.3;
      let current: string | null = null;
      for (const section of document.querySelectorAll<HTMLElement>(
        "[data-chapter]",
      )) {
        if (section.getBoundingClientRect().top <= offset + 1)
          current = section.id;
        else break;
      }
      setActive(current);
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
    <div style={{ "--chapter-nav-height": navHeight } as CSSProperties}>
      <ChapterNav chapters={chapters} visible={navVisible} active={active} />
      <section ref={grid} aria-labelledby="chapters-heading" className="pb-10">
        <h2 id="chapters-heading" className={typography.sectionTitle}>
          {chapters.length === 9 ? "Nine areas of work" : "Areas of work"}
        </h2>
        <ul className="mt-5 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {chapters.map((chapter) => (
            <li key={chapter.id}>
              <ChapterCard chapter={chapter} />
            </li>
          ))}
        </ul>
      </section>
      {chapters.map((chapter) => (
        <Chapter
          key={chapter.id}
          chapter={chapter}
          data={data}
          edition={edition}
          budget={budget}
          mandates={mandates}
        />
      ))}
    </div>
  );
}
