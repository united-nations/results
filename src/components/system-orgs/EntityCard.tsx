"use client";

/* eslint-disable @next/next/no-img-element -- Local logos. */
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Target,
} from "lucide-react";
import type { ExtractedResult, OrgResults } from "@/lib/system-results";
import { srcAttrs } from "@/lib/sources/attrs";
import {
  cardResult,
  orderedForCard,
  resultText,
  resultTextAttrs,
} from "./ResultItem";
import { HighlightText } from "./HighlightText";
import type { CardVersion } from "./OrganizationsSwitcher";
import {
  firstSlide,
  slideStep,
  useRotatingCard,
  type SlideState,
} from "./Rotation";
import { withBasePath } from "@/lib/paths";
import {
  entityColor,
  entityTitle,
  logoOf,
  monogram,
  placeholderText,
  plainName,
  secretariatLinks,
  toneStyle,
  year,
  type Entity,
} from "./model";
import styles from "./orgs.module.css";

/** The organization's logo (UN System Chart, or researched: see
 * data/sources/org-logos.json); the acronym monogram on the tint of its
 * largest Goal where no logo is known. */
export function EntityLogo({
  entity,
  size = "md",
}: {
  entity: Entity;
  size?: "sm" | "md" | "lg";
}) {
  const logo = logoOf(entity);
  const text = monogram(entity);
  return (
    <span
      className={styles.logo}
      data-size={size}
      data-image={logo ? "" : undefined}
      style={toneStyle(entityColor(entity))}
    >
      {logo ? (
        <img
          src={withBasePath(logo)}
          alt=""
          width={72}
          height={72}
          loading="lazy"
        />
      ) : (
        <span
          aria-hidden
          className={styles.monogram}
          data-long={text.length > 4 || undefined}
        >
          {text}
        </span>
      )}
    </span>
  );
}

/** Link buttons of an organization: its annual report (only a verified
 * URL), strategic plan and results framework. */
export const documentLinks = (entity: Entity, results?: OrgResults) => [
  ...(results?.annualReportUrl
    ? [
        {
          href: results.annualReportUrl,
          label: "Annual report",
          icon: BookOpen,
          /** Citation for the Sources overlay. */
          from: "data/annual-reports-2025.json → reports[].url (checked by hand)",
        },
      ]
    : []),
  ...(
    [
      ["strategicPlan", "Strategic plan", FileText],
      ["resultsFramework", "Results framework", Target],
    ] as const
  ).flatMap(([field, label, icon]) =>
    entity[field]
      ? [
          {
            href: entity[field] as string,
            label,
            icon,
            from: `data/system-entities.json → entities[].${field}`,
          },
        ]
      : [],
  ),
];

/** One organization, in the same three rows on every card (the rows line
 * up across a grid row, see .card in orgs.module.css):
 * 1. logo, acronym and plain name;
 * 2. the result frame (a tinted box): version "one" shows one result and
 *    "All results"; version "browse" shows the results one at a time with
 *    Previous and Next buttons. Organizations without 2025 results show
 *    their 2024 highlight, marked as a placeholder;
 * 3. quiet grey link pills.
 * No money and no count on the card. The acronym opens the panel; the
 * whole card is its click target. */
export function EntityCard({
  entity,
  goal,
  results,
  version,
  onOpen,
}: {
  entity: Entity;
  /** The chosen Goal: the card shows a result tagged with it first. */
  goal: number | null;
  results?: OrgResults;
  version: CardVersion;
  /** `focus: "results"`: the panel opens at its results heading. */
  onOpen: (entity: Entity, focus?: "results") => void;
}) {
  const name = plainName(entity);
  const docs = documentLinks(entity, results);
  const internal = secretariatLinks[entity.code] ?? [];
  const own = results?.results2025 ?? [];
  const browse = version !== "one" && own.length > 1;
  // Version "live": the whole card holds the rotation on hover and focus.
  const stepRef = useRef<() => void>(null);
  const { rotating, stop, cardProps } = useRotatingCard(
    version === "live" && browse,
    () => stepRef.current?.(),
  );
  return (
    <article
      {...cardProps}
      className={styles.card}
      style={toneStyle(entityColor(entity))}
    >
      <div className={styles.cardHead}>
        <EntityLogo entity={entity} />
        <div className="min-w-0">
          <h3 className={styles.cardTitle}>
            <button
              type="button"
              className={styles.cardOpen}
              onClick={() => onOpen(entity)}
              aria-haspopup="dialog"
            >
              {entityTitle(entity)}
            </button>
          </h3>
          {name !== entityTitle(entity) && (
            <p className={styles.cardName}>{name}</p>
          )}
        </div>
      </div>

      {own.length === 0 ? (
        <Placeholder entity={entity} results={results} />
      ) : browse ? (
        <BrowseResults
          // A new Goal starts again at its first result.
          key={goal ?? "all"}
          entity={entity}
          results={orderedForCard(own, goal)}
          live={version === "live"}
          rotating={rotating}
          stepRef={stepRef}
          onUserStep={stop}
        />
      ) : (
        <OneResult
          result={cardResult(own, goal)!}
          more={own.length > 1}
          onAll={() => onOpen(entity, "results")}
        />
      )}

      <div className={styles.cardDocs}>
        {internal.map((link) => (
          <Link key={link.href} href={link.href} className={styles.docPill}>
            {link.label}
            <ChevronRight aria-hidden className={styles.docArrow} />
          </Link>
        ))}
        {docs.map((doc) => (
          <a
            key={doc.label}
            href={doc.href}
            target="_blank"
            rel="noreferrer"
            className={styles.docPill}
            aria-label={`${doc.label} of ${entity.code} (opens in a new tab)`}
          >
            {doc.label}
            <ArrowUpRight aria-hidden className={styles.docArrow} />
          </a>
        ))}
      </div>
    </article>
  );
}

function ResultText({ result }: { result: ExtractedResult }) {
  return (
    <p className={styles.frameText} {...resultTextAttrs(result)}>
      {resultText(result)}
    </p>
  );
}

/** Version "one": the best result, then a quiet "All results" that opens
 * the panel at its results. The title button already opens the panel, so
 * this is a pointer target only (no second tab stop, hidden from screen
 * readers). */
function OneResult({
  result,
  more,
  onAll,
}: {
  result: ExtractedResult;
  more: boolean;
  onAll: () => void;
}) {
  return (
    <div className={styles.frame}>
      <ResultText result={result} />
      {more && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          className={styles.frameMore}
          onClick={onAll}
        >
          All results
          <ChevronRight aria-hidden />
        </button>
      )}
    </div>
  );
}

/** Most dots the frame shows; with more results it shows a "3 / 14"
 * counter instead (no silent cut). Both only mark the position; they are
 * not buttons. */
const maxDots = 12;

/** Version "browse": the WAI-ARIA APG basic carousel. A group ("Results of
 * WFP", roledescription carousel) with one slide per result ("3 of 11");
 * Previous and Next buttons (wrap around; no arrow keys, no swipe, no
 * automatic change). All slides sit in one grid cell, so the frame is as
 * tall as the longest one and never jumps; hidden slides are invisible
 * and inert. A step moves the text: the old one slides out to the left,
 * the new one slides in from the right ("Previous": the reverse), in a clipped
 * cell (transform and opacity only); the dot moves on. A polite live
 * region names the new slide after a button press only, with the position
 * and the text. Version "live" uses the same carousel; the page clock
 * steps it too (a slower slide), and its live region is off while it
 * rotates. */
function BrowseResults({
  entity,
  results,
  live,
  rotating,
  stepRef,
  onUserStep,
}: {
  entity: Entity;
  results: ExtractedResult[];
  /** Version "live": the page clock also steps it through `stepRef`
   * (Rotation.tsx, held by the card); an automatic step is never
   * announced. */
  live: boolean;
  /** It may change by itself now: its live region is off. */
  rotating: boolean;
  stepRef: RefObject<(() => void) | null>;
  /** A reader's own step: the card stops rotating (APG). */
  onUserStep: () => void;
}) {
  const [slide, setSlide] = useState<SlideState>(firstSlide);
  const [announce, setAnnounce] = useState("");
  const id = useId();
  const count = results.length;
  const index = slide.index;
  useEffect(() => {
    stepRef.current = () => {
      setSlide((state) => slideStep(state, 1, count, "auto"));
      setAnnounce("");
    };
    return () => {
      stepRef.current = null;
    };
  }, [stepRef, count]);
  const title = entityTitle(entity);
  const go = (step: 1 | -1) => {
    const next = slideStep(slide, step, count, "user");
    if (live) onUserStep();
    setSlide(next);
    // The position and the text, so that no one must move back to read it.
    setAnnounce(
      `Result ${next.index + 1} of ${count}: ${resultText(results[next.index])}`,
    );
  };
  return (
    <div
      className={styles.frame}
      role="group"
      aria-roledescription="carousel"
      aria-label={`Results of ${title}`}
      data-live={live || undefined}
    >
      <div
        id={`${id}-slides`}
        className={styles.slides}
        data-dir={slide.from === null ? undefined : slide.dir}
        data-by={slide.by}
      >
        {results.map((result, at) => (
          <div
            key={result.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${at + 1} of ${count}`}
            className={styles.slide}
            data-current={at === index || undefined}
            data-leaving={(at !== index && at === slide.from) || undefined}
            inert={at !== index}
          >
            <ResultText result={result} />
          </div>
        ))}
      </div>
      <div className={styles.frameFoot}>
        <button
          type="button"
          className={styles.slideButton}
          aria-controls={`${id}-slides`}
          aria-label="Previous result"
          onClick={() => go(-1)}
        >
          <ChevronLeft aria-hidden />
        </button>
        {count <= maxDots ? (
          <span aria-hidden className={styles.dots}>
            {results.map((result, at) => (
              <span
                key={result.id}
                className={styles.dot}
                data-current={at === index || undefined}
              />
            ))}
          </span>
        ) : (
          // Too many for dots: a small "3 / 14" (the slides name it).
          <span aria-hidden className={styles.counter}>
            {index + 1} / {count}
          </span>
        )}
        <button
          type="button"
          className={styles.slideButton}
          aria-controls={`${id}-slides`}
          aria-label="Next result"
          onClick={() => go(1)}
        >
          <ChevronRight aria-hidden />
        </button>
        <span className="sr-only" aria-live={rotating ? "off" : "polite"}>
          {announce}
        </span>
      </div>
    </div>
  );
}

/** No 2025 results yet: the 2024 highlight, marked as a placeholder, else
 * a short note. */
function Placeholder({
  entity,
  results,
}: {
  entity: Entity;
  results?: OrgResults;
}) {
  const lead = results?.lead ?? null;
  if (lead)
    return (
      <div className={styles.frame} data-placeholder="">
        <span className={styles.placeholderLabel}>{placeholderText()}</span>
        <p
          className={styles.cardQuote}
          {...srcAttrs(
            "quote",
            `data/un-impacts-2024.json → records[id=${lead.id}]`,
            `Sentence from the ${lead.report} 2024 annual report; no page reference.`,
          )}
        >
          {lead.department && (
            <span className={styles.department}>{lead.department}</span>
          )}
          <HighlightText record={lead} />
        </p>
      </div>
    );
  return (
    <div className={styles.frame} data-placeholder="">
      <p className={styles.cardEmpty}>
        No {year} results yet. We are still researching the {year} results of{" "}
        {entity.code}.
      </p>
    </div>
  );
}
