"use client";

/* eslint-disable @next/next/no-img-element -- Local logos and Goal artwork. */
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FileText,
  Target,
} from "lucide-react";
import {
  cardResults,
  highlightLabel,
  type OrgResults,
} from "@/lib/system-results";
import { SrcAggregate } from "@/components/sources/Sourced";
import { srcAttrs } from "@/lib/sources/attrs";
import { partsId } from "@/lib/sources/parts";
import { ResultItem, resultsCount } from "./ResultItem";
import { groupAmountFrom } from "./sources";
import { HighlightText } from "./HighlightText";
import { withBasePath } from "@/lib/paths";
import {
  entityColor,
  entityTitle,
  goalColors,
  goalShortNames,
  goalSplit,
  inkOn,
  logoOf,
  money,
  monogram,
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

/** Small square goal badge with its number in the goal colour (used where
 * a Goal has no artwork: "Other mandated work"). */
export function GoalBadge({ goal }: { goal: number }) {
  const color = goalColors[goal];
  return (
    <span
      aria-hidden
      className={styles.goalBadge}
      style={{ background: color, color: inkOn(color) }}
    >
      {goal || "–"}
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
 * 2. one result: the best reviewed result from its report for 2025, else
 *    its 2024 highlight (labelled), else a short note;
 * 3. one line of money and its three largest Goals as small icons;
 * 4. small text links.
 * The result is the focal point; the head is quiet, money and Goals are
 * secondary, the links tertiary. Everything else is in the side panel. The acronym opens the panel; the
 * whole card is its click target. */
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
  const goals = goalSplit(entity).slice(0, 3);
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

      <div className={styles.cardFacts}>
        <p className={styles.cardMoney}>
          {here > 0 && group ? (
            <>
              <strong {...srcAttrs("data", groupAmountFrom(group, entity))}>
                {money(here)}
              </strong>{" "}
              on {group.short.toLowerCase()}{" "}
              <span className={styles.cardMoneyRest}>
                of {money(entity.spending)} spent in {year}
              </span>
            </>
          ) : (
            <>
              <strong
                {...srcAttrs(
                  "data",
                  "data/system-entities.json → entities[].spending",
                  `${entity.code}; CEB expenditure via Open UN (scripts/prepare-system-entities.mjs).`,
                )}
              >
                {money(entity.spending)}
              </strong>{" "}
              spent in {year}
            </>
          )}
        </p>
        {goals.length > 0 && (
          <ul
            className={styles.cardGoals}
            aria-label={`Largest Goals by ${year} spending`}
          >
            {goals.map(({ goal }) => (
              <li key={goal.number} title={goalName(goal.number)}>
                {goal.icon ? (
                  <img
                    src={withBasePath(goal.icon)}
                    alt={goalName(goal.number)}
                    width={24}
                    height={24}
                    loading="lazy"
                    className={styles.cardGoalIcon}
                  />
                ) : (
                  <>
                    <GoalBadge goal={goal.number} />
                    <span className="sr-only">{goalName(goal.number)}</span>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={styles.cardDocs}>
        {internal.map((link) => (
          <Link key={link.href} href={link.href} className={styles.cardLink}>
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
            className={styles.cardLink}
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

const goalName = (number: number) =>
  number ? `Goal ${number}: ${goalShortNames[number]}` : goalShortNames[0];

/** Row 2 of a card: one result, labelled. A reviewed 2025 result when
 * there is one (best first, see cardResults), else the 2024 highlight,
 * else a note. The number of further results points to the panel. */
function CardResult({
  entity,
  results,
}: {
  entity: Entity;
  results?: OrgResults;
}) {
  const [best] = cardResults(results?.results2025 ?? [], 1);
  const lead = results?.lead ?? null;
  if (best && results) {
    const rest = results.results2025.filter((result) => result !== best);
    const more = rest.length;
    return (
      <div className={styles.cardResult}>
        <span className={styles.blockLabel}>Result in {year}</span>
        <ResultItem result={best} card />
        {more > 0 && (
          <SrcAggregate
            as="p"
            className={styles.cardMore}
            partsId={partsId("system-results-2025", results.code, "more")}
            from="data/system-results-2025.json (results not on the card)"
            build={() =>
              resultsCount(results.code, rest, "2025 results not on the card")
            }
          >
            {more} more {more === 1 ? "result" : "results"} in the profile
          </SrcAggregate>
        )}
      </div>
    );
  }
  if (lead) {
    const more = (results?.highlights2024.length ?? 1) - 1;
    return (
      <div className={styles.cardResult} data-secondary="">
        <span className={styles.blockLabel}>{highlightLabel}</span>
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
        {more > 0 && (
          <p className={styles.cardMore}>
            {more} more {more === 1 ? "highlight" : "highlights"} in the profile
          </p>
        )}
      </div>
    );
  }
  return (
    <div className={styles.cardResult} data-empty="">
      <p className={styles.cardEmpty}>
        No results from {entity.code}’s reports are compiled here yet.
      </p>
    </div>
  );
}
