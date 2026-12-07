"use client";

/* eslint-disable @next/next/no-img-element -- Local logos. */
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FileText,
  Target,
} from "lucide-react";
import type { OrgResults } from "@/lib/system-results";
import { SrcAggregate } from "@/components/sources/Sourced";
import { srcAttrs } from "@/lib/sources/attrs";
import { partsId } from "@/lib/sources/parts";
import { cardResult, ResultItem, resultsCount } from "./ResultItem";
import { groupAmountFrom } from "./sources";
import { HighlightText } from "./HighlightText";
import { withBasePath } from "@/lib/paths";
import {
  entityColor,
  entityTitle,
  logoOf,
  money,
  monogram,
  placeholderText,
  plainName,
  secretariatLinks,
  toneStyle,
  year,
  type Entity,
  type Group,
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

/** One organization, in the same four rows on every card (the rows line up
 * across a grid row, see .card in orgs.module.css):
 * 1. logo, acronym and plain name;
 * 2. one result: a reviewed result from its report for 2025 (cardResult:
 *    the best one that fits without a cut), else its 2024 highlight,
 *    marked as a placeholder, else a short note;
 * 3. one quiet line: how many 2025 results the panel has, and the money;
 * 4. quiet grey link pills.
 * The result is the focal point; the rest is quiet. Goals, shared credit,
 * periods and quotes are in the side panel. The acronym opens the panel;
 * the whole card is its click target. */
export function EntityCard({
  entity,
  group,
  results,
  onOpen,
}: {
  entity: Entity;
  group: Group | null;
  results?: OrgResults;
  onOpen: (entity: Entity) => void;
}) {
  const name = plainName(entity);
  const here = group && group.lens !== "system" ? group.amountOf(entity) : 0;
  const docs = documentLinks(entity, results);
  const internal = secretariatLinks[entity.code] ?? [];
  const count = results?.results2025.length ?? 0;
  return (
    <article className={styles.card} style={toneStyle(entityColor(entity))}>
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

      <CardResult entity={entity} results={results} />

      <p className={styles.cardFacts}>
        {count > 0 && results ? (
          <SrcAggregate
            partsId={partsId("system-results-2025", results.code)}
            from={`data/system-results-2025.json → results[code="${results.code}"]`}
            build={() =>
              resultsCount(results.code, results.results2025, "Results in 2025")
            }
          >
            {count} {count === 1 ? "result" : "results"} in {year}
          </SrcAggregate>
        ) : null}
        {count > 0 && (
          <span aria-hidden className={styles.cardFactsDot}>
            ·
          </span>
        )}
        {here > 0 && group ? (
          <span>
            <strong {...srcAttrs("data", groupAmountFrom(group, entity))}>
              {money(here)}
            </strong>{" "}
            on {group.short.toLowerCase()}
          </span>
        ) : (
          <span>
            <strong
              {...srcAttrs(
                "data",
                "data/system-entities.json → entities[].spending",
                `${entity.code}; CEB expenditure via Open UN (scripts/prepare-system-entities.mjs).`,
              )}
            >
              {money(entity.spending)}
            </strong>{" "}
            spent
          </span>
        )}
      </p>

      <div className={styles.cardDocs}>
        {internal.map((link) => (
          <Link key={link.href} href={link.href} className={styles.docPill}>
            {link.label}
            <ArrowRight aria-hidden className={styles.docArrow} />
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

/** Row 2 of a card: one result. A reviewed 2025 result when there is one
 * (cardResult), else the 2024 highlight, marked as a placeholder (grey
 * bar), else a note. */
function CardResult({
  entity,
  results,
}: {
  entity: Entity;
  results?: OrgResults;
}) {
  const best = cardResult(results?.results2025 ?? []);
  const lead = results?.lead ?? null;
  if (best) {
    return (
      <div className={styles.cardResult}>
        <ResultItem result={best} card />
      </div>
    );
  }
  if (lead) {
    return (
      <div className={styles.cardResult} data-placeholder="">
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
  }
  return (
    <div className={styles.cardResult} data-placeholder="">
      <p className={styles.cardEmpty}>
        No {year} results yet. We are still researching the {year} results of{" "}
        {entity.code}.
      </p>
    </div>
  );
}
