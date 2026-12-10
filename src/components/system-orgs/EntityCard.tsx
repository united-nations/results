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
 * 2. the result frame (a quiet warm grey box, the same for every
 *    organization): version "one" shows one result; version "browse"
 *    shows the results one at a time with small Previous and Next
 *    buttons and a "2 / 7" counter. Both end with "All 7 results" (or
 *    "Details" for one result), which opens the panel at its results.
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
  const browse = version === "browse" && own.length > 1;
  const all = (
    <AllResults
      entity={entity}
      count={own.length}
      onAll={() => onOpen(entity, "results")}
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

      {own.length === 0 ? (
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

/** "All 7 results" ("Details" for one result): a quiet text link at the
 * foot of the frame that opens the panel at its results heading. It says
 * that the card opens and that it holds more (owner, 10 Dec 2026). It
 * sits above the card's click overlay; the card's hover underlines it.
 * A real button (its own tab stop): it goes to the results, while the
 * title opens the panel at its top. */
function AllResults({
  entity,
  count,
  onAll,
}: {
  entity: Entity;
  count: number;
  onAll: () => void;
}) {
  // 0 (2024 placeholder) or 1 result: "Details".
  const text = count > 1 ? `All ${count} results` : "Details";
  return (
    <button
      type="button"
      className={styles.frameMore}
      aria-haspopup="dialog"
      aria-label={`${text} of ${entityTitle(entity)}`}
      onClick={onAll}
    >
      {text}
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
 * with the position and the text. "All 11 results" at the right end. */
function BrowseResults({
  entity,
  results,
  all,
}: {
  entity: Entity;
  results: ExtractedResult[];
  /** The "All N results" link. */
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
 * a short note; then "Details" (review V-impl1 S1). */
function Placeholder({
  entity,
  results,
  all,
}: {
  entity: Entity;
  results?: OrgResults;
  /** "Details": the card opens the panel too. */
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
