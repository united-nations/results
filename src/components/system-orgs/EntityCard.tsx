"use client";

/* eslint-disable @next/next/no-img-element -- Local logos. */
import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Globe,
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
import { firstSlide, slideStep, type SlideState } from "./slides";
import { withBasePath } from "@/lib/paths";
import {
  entityTitle,
  logoOf,
  monogram,
  placeholderText,
  plainName,
  secretariatLinks,
  year,
  type Entity,
} from "./model";
import styles from "./orgs.module.css";

/** The organization's logo (UN System Chart, or researched: see
 * data/sources/org-logos.json); where no logo is known, the acronym on
 * the same quiet warm grey as the report pills (owner, 10 Dec 2026: one
 * colour for all, no Goal colours). */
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

/** Link buttons of an organization: its annual report, strategic plan
 * and results framework, from Mandates or the links this page had before
 * (docs/organization-scope.md); `website`: also its website (side panel). */
export const documentLinks = (entity: Entity, { website = false } = {}) => [
  ...(entity.annualReport
    ? [
        {
          href: entity.annualReport.url,
          label: "Annual report",
          /** The year it covers, when known (the side panel shows it). */
          year: entity.annualReport.year,
          icon: BookOpen,
          /** Citation for the Sources overlay. */
          from: `data/system-entities.json → entities[].annualReport (${entity.linkSources.annualReport}; docs/organization-scope.md)`,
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
            from: `data/system-entities.json → entities[].${field} (${entity.linkSources[field]}; docs/organization-scope.md)`,
          },
        ]
      : [],
  ),
  ...(website && entity.website
    ? [
        {
          href: entity.website,
          label: "Website",
          icon: Globe,
          from: `data/system-entities.json → entities[].website (${entity.linkSources.website})`,
        },
      ]
    : []),
];

/** One organization, in the same three rows on every card (the rows line
 * up across a grid row, see .card in orgs.module.css):
 * 1. logo, acronym and plain name;
 * 2. the result frame (a quiet warm grey box, the same for every
 *    organization): version "one" shows one result; version "browse"
 *    shows the results one at a time with small Previous and Next
 *    buttons and a "2 / 7" counter. Both end with "More results", which
 *    opens the panel at its results.
 *    Organizations without 2025 results show their 2024 highlight,
 *    marked as a placeholder;
 * 3. quiet grey link pills.
 * No money on the card. The acronym opens the panel; the whole card is
 * its click target. */
export function EntityCard({
  entity,
  goal,
  results,
  version,
  showResults,
  onOpen,
}: {
  entity: Entity;
  /** The chosen Goal: the card shows a result tagged with it first. */
  goal: number | null;
  results?: OrgResults;
  version: CardVersion;
  /** False: the "No results" version, no result frame (the card is the
   * logo, the name and the report pills). */
  showResults: boolean;
  /** `focus: "results"`: the panel opens at its results heading. */
  onOpen: (entity: Entity, focus?: "results") => void;
}) {
  const name = plainName(entity);
  const docs = documentLinks(entity);
  const internal = secretariatLinks[entity.code] ?? [];
  const own = results?.results2025 ?? [];
  const browse = version === "browse" && own.length > 1;
  // A card with no result at all says "About WFP", not "More results"
  // (review, 11 Dec 2026).
  const empty = own.length === 0 && !results?.lead;
  const all = (
    <SeeMore
      entity={entity}
      empty={empty}
      onOpen={() => onOpen(entity, empty ? undefined : "results")}
    />
  );
  return (
    <article className={styles.card}>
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

      {!showResults ? null : own.length === 0 ? (
        <Placeholder entity={entity} results={results} all={all} />
      ) : browse ? (
        <BrowseResults
          // A new Goal starts again at its first result.
          key={goal ?? "all"}
          entity={entity}
          results={orderedForCard(own, goal)}
          all={all}
        />
      ) : (
        <div className={styles.frame}>
          <ResultText result={cardResult(own, goal)!} />
          <div className={styles.frameFoot}>{all}</div>
        </div>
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

/** "More results": a quiet text link at the foot of the frame that opens
 * the panel at its results heading. Not "See more", which read as more on
 * the one result in the card (user feedback, 11 Dec 2026). No count, as
 * the results we show may not be all the results of the organization
 * (owner, 10 Dec 2026). The accessible name says whose results open
 * ("More results from WFP"). A card with no result says "About WFP" and
 * opens the panel at its top. It sits above the card's click overlay; the
 * card's hover underlines it. A real button (its own tab stop). */
function SeeMore({
  entity,
  empty,
  onOpen,
}: {
  entity: Entity;
  empty: boolean;
  onOpen: () => void;
}) {
  const title = entityTitle(entity);
  return (
    <button
      type="button"
      className={styles.frameMore}
      aria-haspopup="dialog"
      aria-label={empty ? `About ${title}` : `More results from ${title}`}
      onClick={onOpen}
    >
      {empty ? `About ${title}` : "More results"}
      <ChevronRight aria-hidden />
    </button>
  );
}

/** Version "browse": the WAI-ARIA APG basic carousel. A group ("Results of
 * WFP", roledescription carousel) with one slide per result ("3 of 11");
 * small Previous and Next buttons round a "3 / 11" counter (wrap around;
 * no arrow keys, no swipe, no automatic change). All slides sit in one
 * grid cell, so the frame is as tall as the longest one and never jumps;
 * hidden slides are invisible and inert. A step moves the text: the old
 * one slides out to the left, the new one slides in from the right
 * ("Previous": the reverse), in a clipped cell (transform and opacity
 * only). A polite live region names the new slide after a button press,
 * with the position and the text. "More results" at the right end. */
function BrowseResults({
  entity,
  results,
  all,
}: {
  entity: Entity;
  results: ExtractedResult[];
  /** The "More results" link. */
  all: ReactNode;
}) {
  const [slide, setSlide] = useState<SlideState>(firstSlide);
  const [announce, setAnnounce] = useState("");
  const id = useId();
  const count = results.length;
  const index = slide.index;
  const title = entityTitle(entity);
  const go = (step: 1 | -1) => {
    const next = slideStep(slide, step, count);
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
    >
      <div
        id={`${id}-slides`}
        className={styles.slides}
        data-dir={slide.from === null ? undefined : slide.dir}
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
        <div className={styles.stepper}>
          <button
            type="button"
            className={styles.slideButton}
            aria-controls={`${id}-slides`}
            aria-label="Previous result"
            onClick={() => go(-1)}
          >
            <ChevronLeft aria-hidden />
          </button>
          {/* The slides name the position ("3 of 11"). */}
          <span aria-hidden className={styles.counter}>
            {index + 1} / {count}
          </span>
          <button
            type="button"
            className={styles.slideButton}
            aria-controls={`${id}-slides`}
            aria-label="Next result"
            onClick={() => go(1)}
          >
            <ChevronRight aria-hidden />
          </button>
        </div>
        {all}
        <span className="sr-only" aria-live="polite">
          {announce}
        </span>
      </div>
    </div>
  );
}

/** No 2025 results yet: the 2024 highlight, marked as a placeholder, else
 * a short note; then "More results" (review V-impl1 S1). */
function Placeholder({
  entity,
  results,
  all,
}: {
  entity: Entity;
  results?: OrgResults;
  /** "More results": the card opens the panel too. */
  all: ReactNode;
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
        <div className={styles.frameFoot}>{all}</div>
      </div>
    );
  return (
    <div className={styles.frame} data-placeholder="">
      <p className={styles.cardEmpty}>
        No {year} results yet. We are still researching the {year} results of{" "}
        {entity.code}.
      </p>
      <div className={styles.frameFoot}>{all}</div>
    </div>
  );
}
