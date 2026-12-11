import Link from "next/link";
import type { CSSProperties } from "react";
import { srcAttrs } from "@/lib/sources/attrs";
import {
  goalColors,
  goalShortNames,
  inkOn,
  pillars,
} from "@/components/system-orgs/model";
import styles from "./goals.module.css";

/** One tile: its Goal number, accessible name and tooltip. */
export type GoalTile = {
  number: number;
  /** Accessible name (e.g. "Goal 3, Good health: 21 organizations"). */
  label: string;
  /** Tooltip; none when it would repeat the label. */
  title?: string;
};

type Common = {
  goals: readonly GoalTile[];
  /** Accessible name of the list of tiles. */
  label: string;
  /** Grouped by the five Ps (People, Planet, Prosperity, Peace,
   * Partnership): each P names its Goals, in two rows from 640px
   * (People + Planet; Prosperity + Peace + Partnership); else one grid
   * of 17. Always small tiles (`compact`). */
  byPillar?: boolean;
  /** Small square filter tiles (Organizations page; owner, 10 Dec 2026:
   * "they are filters, they should not be so huge", and square, as the
   * Goals are usually shown): the number, and the short name from 1024px
   * (12px). Two rows from 640px, at most 84px wide; a wrapping row of
   * 44px number squares on phones. The name is always in the tooltip and
   * the accessible name; the button tiles carry `data-goal` for a caption
   * of the page. */
  compact?: boolean;
  className?: string;
};

/** The 17 Goals as square tiles in their official colours, with the
 * number and the short name (the official icon wording). Home: links
 * (`hrefFor`). Organizations page: toggle buttons (`onSelect`, with
 * aria-pressed on the selected Goal). The grid of squares is 3 → 4 → 5 →
 * 6 → 9 columns; the compact grid (small squares) has 10 columns from
 * 640px, flat or grouped by the five Ps (two rows). */
export function GoalTiles(
  props: Common &
    (
      | {
          hrefFor: (goal: number) => string;
          onSelect?: never;
          selected?: never;
        }
      | {
          onSelect: (goal: number | null) => void;
          selected: number | null;
          hrefFor?: never;
        }
    ),
) {
  const { goals, label, byPillar = false, className } = props;
  const compact = byPillar || props.compact || undefined;
  const byNumber = new Map(goals.map((goal) => [goal.number, goal]));
  const tile = (goal: GoalTile) => {
    const color = goalColors[goal.number];
    const style = {
      "--goal": color,
      "--goal-ink": inkOn(color),
    } as CSSProperties;
    const body = (
      <>
        <span
          className={styles.number}
          {...srcAttrs("data", "data/system-entities.json → goals[].number")}
        >
          {goal.number}
        </span>
        <span
          className={styles.name}
          {...srcAttrs("repo", "system-orgs/model.ts goalShortNames")}
        >
          {goalShortNames[goal.number]}
        </span>
      </>
    );
    return (
      <li key={goal.number}>
        {props.hrefFor ? (
          <Link
            href={props.hrefFor(goal.number)}
            className={styles.tile}
            style={style}
            title={goal.title}
            aria-label={goal.label}
          >
            {body}
          </Link>
        ) : (
          <button
            type="button"
            className={styles.tile}
            style={style}
            title={goal.title}
            aria-label={goal.label}
            data-goal={goal.number}
            aria-pressed={props.selected === goal.number}
            data-dimmed={
              (props.selected !== null && props.selected !== goal.number) ||
              undefined
            }
            onClick={() =>
              props.onSelect(
                props.selected === goal.number ? null : goal.number,
              )
            }
          >
            {body}
          </button>
        )}
      </li>
    );
  };

  if (!byPillar)
    return (
      <ul
        className={`${styles.grid} ${className ?? ""}`}
        data-compact={compact}
        aria-label={label}
      >
        {goals.map(tile)}
      </ul>
    );
  // The five Ps as labelled groups inside one grid (owner, 8 and 10 Dec
  // 2026: at most two rows, small tiles). From 640px the grid has 10
  // columns: People and Planet, then Prosperity, Peace and Partnership.
  // On phones the Ps wrap as small groups of number tiles.
  return (
    <div
      className={`${styles.pillars} ${className ?? ""}`}
      data-compact={compact}
    >
      {pillars.map((pillar) => {
        const members = pillar.goals.flatMap((number) => {
          const goal = byNumber.get(number);
          return goal ? [goal] : [];
        });
        if (!members.length) return null;
        const Icon = pillar.icon;
        return (
          <div
            key={pillar.name}
            className={styles.pillar}
            data-wide={members.length > 1 || undefined}
            style={{ "--span": members.length } as CSSProperties}
          >
            <p aria-hidden className={styles.pillarName}>
              <Icon aria-hidden className={styles.pillarIcon} />
              {pillar.name}
            </p>
            <ul
              className={styles.pillarGrid}
              aria-label={`${label}: ${pillar.name}`}
            >
              {members.map(tile)}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
