"use client";

/* eslint-disable @next/next/no-img-element -- Local snapshot logos. */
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
import { cn } from "@/lib/utils";
import {
  entityColor,
  entityTitle,
  goalColors,
  goalShortNames,
  goalSplit,
  inkOn,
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

/** Acronym monogram on the tint of the organization's largest Goal (all
 * cards use it, so that the grid reads as one set). `logo` shows the
 * System Chart logo instead, where one exists (panel). */
export function EntityLogo({
  entity,
  size = "md",
  logo = false,
}: {
  entity: Entity;
  size?: "sm" | "md" | "lg";
  logo?: boolean;
}) {
  const text = monogram(entity);
  return (
    <span
      className={styles.logo}
      data-size={size}
      data-image={logo && entity.logo ? "" : undefined}
      style={toneStyle(entityColor(entity))}
    >
      {logo && entity.logo ? (
        <img
          src={withBasePath(entity.logo)}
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

/** Thin bar of an organization's 2025 spending split by goal. */
export function GoalSplitBar({
  entity,
  className,
}: {
  entity: Entity;
  className?: string;
}) {
  const split = goalSplit(entity);
  const sum = split.reduce((total, item) => total + item.amount, 0);
  return (
    <span aria-hidden className={cn(styles.splitBar, className)}>
      {split.map(({ goal, amount }) => (
        <span
          key={goal.number}
          style={{
            flexGrow: amount / sum,
            background: goalColors[goal.number],
          }}
        />
      ))}
    </span>
  );
}

/** Small square goal badge with its number in the goal colour. */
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

/** An organization: monogram, acronym and plain name, then its results
 * (a reviewed 2025 result, else its 2024 highlight), its 2025 spending and
 * top goals, and link buttons (annual report, plans, this site's
 * Secretariat pages). The acronym opens the side panel; the whole card is
 * its click target. */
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
  const split = goalSplit(entity);
  const sum = split.reduce((total, item) => total + item.amount, 0);
  const name = plainName(entity);
  const here = group && group.lens !== "system" ? group.amountOf(entity) : 0;
  const docs = documentLinks(entity, results);
  const internal = secretariatLinks[entity.code] ?? [];
  return (
    <article className={styles.card} style={toneStyle(entityColor(entity))}>
      <GoalSplitBar entity={entity} className={styles.cardBar} />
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
      {results && <CardResult results={results} />}
      <div className={styles.cardMoney}>
        {here > 0 && group ? (
          <>
            <span
              className={styles.cardAmount}
              {...srcAttrs("data", groupAmountFrom(group, entity))}
            >
              {money(here)}
            </span>
            <span className={styles.cardMoneyLabel}>
              on {group.short.toLowerCase()} in {year} · of{" "}
              {money(entity.spending)} in all
            </span>
          </>
        ) : (
          <>
            <span
              className={styles.cardAmount}
              {...srcAttrs(
                "data",
                "data/system-entities.json → entities[].spending",
                `${entity.code}; CEB expenditure via Open UN (scripts/prepare-system-entities.mjs).`,
              )}
            >
              {money(entity.spending)}
            </span>
            <span className={styles.cardMoneyLabel}>{year} expenditure</span>
          </>
        )}
      </div>
      {split.length > 0 && (
        <ul className={styles.cardGoals} aria-label="Largest goals">
          {split.slice(0, 3).map(({ goal, amount }) => (
            <li key={goal.number}>
              <GoalBadge goal={goal.number} />
              <span className={styles.cardGoalName}>
                {goalShortNames[goal.number]}
              </span>
              <span className={styles.cardGoalShare}>
                {Math.round((amount / sum) * 100) || "<1"}%
              </span>
            </li>
          ))}
        </ul>
      )}
      {(internal.length > 0 || docs.length > 0) && (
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
      )}
    </article>
  );
}

/** The results on a card: up to two results from the report for 2025
 * (best first, see cardResults), then the 2024 highlight, each labelled. */
function CardResult({ results }: { results: OrgResults }) {
  const shown = cardResults(results.results2025);
  const more2025 = results.results2025.length - shown.length;
  const lead = results.lead;
  const more2024 = results.highlights2024.length - 1;
  return (
    <>
      {shown.length > 0 && (
        <div className={styles.cardResult}>
          <span className={styles.blockLabel}>Results in 2025</span>
          <ul className={styles.cardResults}>
            {shown.map((result) => (
              <li key={result.id}>
                <ResultItem result={result} />
              </li>
            ))}
          </ul>
          {more2025 > 0 && (
            <SrcAggregate
              as="p"
              className={styles.cardMore}
              partsId={partsId("system-results-2025", results.code, "more")}
              from="data/system-results-2025.json (results not on the card)"
              build={() =>
                resultsCount(
                  results.code,
                  results.results2025.filter(
                    (result) => !shown.includes(result),
                  ),
                  "2025 results not on the card",
                )
              }
            >
              {more2025} more in the profile
            </SrcAggregate>
          )}
        </div>
      )}
      {lead && (
        <div
          className={styles.cardResult}
          data-secondary={shown.length ? "" : undefined}
        >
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
          {more2024 > 0 && !shown.length && (
            <p className={styles.cardMore}>{more2024} more in the profile</p>
          )}
        </div>
      )}
    </>
  );
}
