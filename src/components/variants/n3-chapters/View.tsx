"use client";

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { typography } from "@un-eosg/ui/typography";
import { unclassified } from "@/lib/result-explorer";
import type { VariantProps } from "../types";
import { buildChapters, type Chapter as ChapterData } from "./chapters";
import { Chapter } from "./Chapter";
import Image from "next/image";
import { withBasePath } from "@/lib/paths";
import type { ChapterPhoto, ChaptersData } from "./data";
import { ChapterNav, ReaderBar } from "./ReaderBar";
import {
  emptyReaderFilter,
  entityCodeIndex,
  matchResults,
  parseStructuredQuery,
  unitMatchesText,
  type ReaderFilter,
} from "./search";

/** General groups that say little about whom a chapter serves. */
const generalGroups = new Set(["International community", "Enabling"]);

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

export type ChapterMatch = {
  results: ChapterData["results"];
  units: ChapterData["units"];
};

function ChapterCard({
  chapter,
  match,
  filtered,
  onJump,
  photo,
  overall,
}: {
  chapter: ChapterData;
  match: ChapterMatch;
  filtered: boolean;
  onJump: (id: string) => void;
  photo?: ChapterPhoto;
  overall: { shares: Map<string, number> };
}) {
  // Groups this area serves more than the Secretariat does on average
  // (share of tags here ÷ share of tags overall), from at least 3 results.
  const tagged = chapter.beneficiaries.reduce(
    (sum, { count }) => sum + count,
    0,
  );
  const top = chapter.beneficiaries
    .filter(({ value, count }) => !generalGroups.has(value) && count >= 3)
    .map(({ value, count }) => ({
      value,
      lift: count / tagged / (overall.shares.get(value) ?? 1),
    }))
    .filter(({ lift }) => lift >= 1.3)
    .sort((a, b) => b.lift - a.lift)
    .slice(0, 2)
    .map(({ value }) => value);
  const empty = filtered && !match.results.length && !match.units.length;
  const programmes = match.units.length;
  const results = match.results.length;
  return (
    <a
      href={`#${chapter.id}`}
      onClick={(event) => {
        event.preventDefault();
        onJump(chapter.id);
      }}
      className="group block h-full rounded-sm pb-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {photo ? (
        <span className="mb-3 block aspect-[16/9] overflow-hidden rounded-sm bg-secondary">
          <Image
            src={withBasePath(photo.src)}
            alt=""
            width={photo.width}
            height={photo.height}
            sizes="(min-width: 1024px) 22rem, (min-width: 640px) 50vw, 100vw"
            className={`size-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${empty ? "opacity-40 grayscale" : ""}`}
          />
        </span>
      ) : (
        <span className="mb-3 block border-t" />
      )}
      <span
        className={`${typography.subTitle} block group-hover:text-un-blue-text group-hover:underline group-hover:underline-offset-4 ${empty ? "text-muted-foreground" : ""}`}
      >
        {chapter.shortName}
      </span>
      <span className={`${typography.meta} mt-1 block`}>
        {empty
          ? "No matching results"
          : `${programmes} ${programmes === 1 ? "programme" : "programmes"} · ${results} ${results === 1 ? "result" : "results"}${filtered ? " match" : ""}`}
      </span>
      {top.length > 0 && (
        <span
          className={`${typography.meta} mt-1 block truncate`}
          title={`Notably for: ${top.join(" · ")}`}
        >
          Notably for: {top.join(" · ")}
        </span>
      )}
    </a>
  );
}

export default function View(props: VariantProps) {
  const { results, context, edition, budget, mandates, filterOptions } = props;
  const data = (props.data as ChaptersData | undefined) ?? null;
  const chapters = useMemo(
    () => buildChapters(results, context),
    [results, context],
  );
  const codes = useMemo(() => entityCodeIndex(context), [context]);
  const overall = useMemo(() => {
    const counts = new Map<string, number>();
    for (const chapter of chapters)
      for (const { value, count } of chapter.beneficiaries)
        counts.set(value, (counts.get(value) ?? 0) + count);
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    return {
      shares: new Map(
        [...counts].map(([value, count]) => [value, count / (total || 1)]),
      ),
    };
  }, [chapters]);

  const [filter, setFilter] = useState<ReaderFilter>(emptyReaderFilter);
  const deferred = useDeferredValue(filter);
  const structured = useMemo(
    () => parseStructuredQuery(deferred.query, codes, filterOptions),
    [deferred.query, codes, filterOptions],
  );
  const active = Boolean(deferred.query.trim() || deferred.beneficiary);
  const matches = useMemo(() => {
    const matched = new Set(
      matchResults(results, deferred, structured).map((result) => result.id),
    );
    const byName =
      !structured && !deferred.beneficiary && deferred.query.trim()
        ? deferred.query
        : "";
    return new Map<string, ChapterMatch>(
      chapters.map((chapter) => [
        chapter.id,
        active
          ? {
              results: chapter.results.filter((result) =>
                matched.has(result.id),
              ),
              units: chapter.units.filter(
                (unit) =>
                  unit.results.some((result) => matched.has(result.id)) ||
                  (byName !== "" && unitMatchesText(unit, byName)),
              ),
            }
          : { results: chapter.results, units: chapter.units },
      ]),
    );
  }, [chapters, results, deferred, structured, active]);
  const total = useMemo(
    () =>
      [...matches.values()].reduce(
        (sum, match) => sum + match.results.length,
        0,
      ),
    [matches],
  );
  const beneficiaryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const result of results) {
      const values = result.beneficiaries.length
        ? new Set(result.beneficiaries)
        : [unclassified];
      for (const value of values)
        counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return [...counts]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  }, [results]);

  const setBeneficiary = useCallback(
    (beneficiary: string | null) =>
      setFilter((current) => ({ ...current, beneficiary })),
    [],
  );

  // The reader bar's height drives scroll offsets and sticky unit headers.
  const bar = useRef<HTMLDivElement>(null);
  const [barHeight, setBarHeight] = useState(0);
  useEffect(() => {
    const element = bar.current;
    if (!element) return;
    const observer = new ResizeObserver(() =>
      setBarHeight(element.getBoundingClientRect().height),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The chapter links appear once the reader has passed the chapter cards.
  const cards = useRef<HTMLElement>(null);
  const [navVisible, setNavVisible] = useState(false);
  useEffect(() => {
    const element = cards.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) =>
        setNavVisible(
          !entry.isIntersecting && entry.boundingClientRect.top < 0,
        ),
      { rootMargin: "-160px 0px 0px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const [current, setCurrent] = useState<string | null>(null);
  const jumping = useRef<number | null>(null);
  const jump = useCallback((id: string) => {
    setCurrent(id);
    // Keep the clicked chapter active while the smooth scroll runs.
    if (jumping.current) window.clearTimeout(jumping.current);
    jumping.current = window.setTimeout(() => (jumping.current = null), 900);
    scrollToChapter(id);
  }, []);
  // When the filter changes while the reader is inside the chapters, keep
  // the chapter they were reading in view (the chapters above it may have
  // collapsed).
  const anchor = useRef<HTMLDivElement>(null);
  const filterKey = `${deferred.query}\u0000${deferred.beneficiary ?? ""}`;
  const previousKey = useRef(filterKey);
  const reading = useRef(current);
  useEffect(() => {
    reading.current = current;
  }, [current]);
  useEffect(() => {
    if (previousKey.current === filterKey) return;
    previousKey.current = filterKey;
    const element = anchor.current;
    if (!element) return;
    const header =
      Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
          "--site-header-height",
        ),
      ) || 0;
    const top =
      element.getBoundingClientRect().top +
      window.scrollY -
      header -
      (bar.current?.offsetHeight ?? 0);
    if (window.scrollY <= top) return;
    const chapter = reading.current
      ? document.getElementById(reading.current)
      : null;
    if (chapter && !chapter.hasAttribute("data-empty"))
      chapter.scrollIntoView({ block: "start", behavior: "instant" });
    else window.scrollTo({ top, behavior: "instant" });
  }, [filterKey]);

  useEffect(() => {
    const update = () => {
      if (jumping.current) return;
      const header =
        Number.parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue(
            "--site-header-height",
          ),
        ) || 0;
      const offset =
        header +
        (bar.current?.offsetHeight ?? 0) +
        40 +
        window.innerHeight * 0.2;
      let found: string | null = null;
      for (const section of document.querySelectorAll<HTMLElement>(
        "[data-chapter]",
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
    <div
      style={
        {
          "--reader-bar-height": `${barHeight}px`,
          // Reader bar plus the one-row chapter links (h-10).
          "--chapter-nav-height": `${barHeight + 40}px`,
        } as CSSProperties
      }
    >
      <ReaderBar
        ref={bar}
        filter={filter}
        onFilter={setFilter}
        beneficiaries={beneficiaryCounts}
        structured={structured}
        active={active}
        total={total}
        areas={
          [...matches.values()].filter((match) => match.results.length).length
        }
      />
      <ChapterNav
        chapters={chapters}
        current={current}
        onJump={jump}
        visible={navVisible}
      />
      <section
        ref={cards}
        aria-labelledby="chapters-heading"
        className="pt-8 pb-8"
      >
        <h2 id="chapters-heading" className={typography.sectionTitle}>
          {chapters.length === 9 ? "Nine areas of work" : "Areas of work"}
        </h2>
        <ul className="mt-5 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {chapters.map((chapter) => (
            <li key={chapter.id}>
              <ChapterCard
                chapter={chapter}
                match={matches.get(chapter.id)!}
                filtered={active}
                onJump={jump}
                photo={data?.photos[chapter.name]}
                overall={overall}
              />
            </li>
          ))}
        </ul>
      </section>
      <div ref={anchor} aria-hidden="true" />
      {chapters.map((chapter) => (
        <Chapter
          key={chapter.id}
          chapter={chapter}
          match={matches.get(chapter.id)!}
          filtered={active}
          beneficiary={filter.beneficiary}
          onBeneficiary={setBeneficiary}
          data={data}
          edition={edition}
          budget={budget}
          mandates={mandates}
        />
      ))}
    </div>
  );
}
