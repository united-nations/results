"use client";

/* eslint-disable @next/next/no-img-element -- Local snapshot logos. */
import Link from "next/link";
import { ArrowRight, ArrowUpRight, FileText, Target } from "lucide-react";
import { cebSecretariatNote } from "@/components/variants/shared/money";
import { withBasePath } from "@/lib/paths";
import { cn } from "@/lib/utils";
import {
  entityColor,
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

export const documentLinks = (entity: Entity) =>
  (
    [
      ["strategicPlan", "Strategic plan", FileText],
      ["resultsFramework", "Results framework", Target],
    ] as const
  ).flatMap(([field, label, icon]) =>
    entity[field] ? [{ href: entity[field] as string, label, icon }] : [],
  );

/** An organization: monogram, acronym and plain name, 2025 spending, its
 * top goals and links to its plans (or to this site's Secretariat pages).
 * The acronym opens the side panel; the whole card is its click target. */
export function EntityCard({
  entity,
  group,
  onOpen,
}: {
  entity: Entity;
  group: Group | null;
  onOpen: (entity: Entity) => void;
}) {
  const split = goalSplit(entity);
  const sum = split.reduce((total, item) => total + item.amount, 0);
  const name = plainName(entity);
  const here = group && group.lens !== "system" ? group.amountOf(entity) : 0;
  const docs = documentLinks(entity);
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
              {entity.code}
            </button>
          </h3>
          {name !== entity.code && <p className={styles.cardName}>{name}</p>}
        </div>
      </div>
      <div className={styles.cardMoney}>
        {here > 0 && group ? (
          <>
            <span className={styles.cardAmount}>{money(here)}</span>
            <span className={styles.cardMoneyLabel}>
              on {group.short.toLowerCase()} in {year} · of{" "}
              {money(entity.spending)} in all
            </span>
          </>
        ) : (
          <>
            <span className={styles.cardAmount}>{money(entity.spending)}</span>
            <span className={styles.cardMoneyLabel}>
              {year} expenditure
              {entity.code === "UN Secretariat" && ` · ${cebSecretariatNote}`}
            </span>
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
        {!docs.length && !internal.length && (
          <span className={styles.noDocs}>Plans not yet linked</span>
        )}
      </div>
    </article>
  );
}
