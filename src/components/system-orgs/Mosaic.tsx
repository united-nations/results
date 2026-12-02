"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  countPhrase,
  groupLabel,
  money,
  percent,
  pillars,
  toneStyle,
  year,
  type Group,
} from "./model";
import { squarify, type Rect } from "./treemap";
import styles from "./orgs.module.css";

type Placed = { group: Group; rect: Rect };
type Band = { name: string; rect: Rect; spending: number };

const GAP = 3;
const BAND = 26;

function layout(
  groups: Group[],
  byPillar: boolean,
  width: number,
  height: number,
): { tiles: Placed[]; bands: Band[] } {
  const frame = { x: 0, y: 0, w: width, h: height };
  if (!byPillar) {
    const rects = squarify(
      groups.map((group) => group.spending),
      frame,
    );
    return {
      tiles: groups.map((group, index) => ({ group, rect: rects[index] })),
      bands: [],
    };
  }
  const sets = pillars.map((pillar) => {
    const members = groups.filter(
      (group) => group.goal && pillar.goals.includes(group.goal.number),
    );
    return {
      pillar,
      members,
      spending: members.reduce((sum, group) => sum + group.spending, 0),
    };
  });
  const outer = squarify(
    sets.map((set) => set.spending),
    frame,
  );
  const tiles: Placed[] = [];
  const bands: Band[] = [];
  sets.forEach((set, index) => {
    const rect = outer[index];
    const band = rect.h > 90 && rect.w > 70 ? BAND : 0;
    bands.push({ name: set.pillar.name, rect, spending: set.spending });
    const inner = squarify(
      set.members.map((group) => group.spending),
      {
        x: rect.x + GAP,
        y: rect.y + band + GAP,
        w: Math.max(0, rect.w - 2 * GAP),
        h: Math.max(0, rect.h - band - 2 * GAP),
      },
    );
    set.members.forEach((group, memberIndex) =>
      tiles.push({ group, rect: inner[memberIndex] }),
    );
  });
  return { tiles, bands };
}

/** The opening graphic: one tile per goal, function or System Chart group,
 * its area proportional to 2025 expenditure. Tiles are toggle buttons that
 * choose the group listed below. */
export function Mosaic({
  groups,
  byPillar,
  selected,
  onSelect,
  matches,
  label,
}: {
  groups: Group[];
  byPillar: boolean;
  selected: string | null;
  onSelect: (id: string | null) => void;
  /** Groups with organizations matching the search (null: no search). */
  matches: Set<string> | null;
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 1120, height: 500 });
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => {
      const width = element.clientWidth;
      const height =
        width < 640
          ? Math.round(width * 1.3)
          : Math.round(Math.min(540, Math.max(380, width * 0.44)));
      setSize((old) =>
        old.width === width && old.height === height ? old : { width, height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const { tiles, bands } = layout(groups, byPillar, size.width, size.height);
  /* Small tiles show only a number or icon: on hover or focus a label
   * names them ("6 Clean water · $1.2B"). */
  const [hint, setHint] = useState<string | null>(null);
  const hinted = tiles.find(
    (tile) => tile.group.id === hint && isSmall(tile.rect),
  );

  return (
    <div
      ref={box}
      className={styles.mosaic}
      style={{ height: size.height }}
      role="group"
      aria-label={label}
    >
      {bands.map((band) => (
        <div
          key={band.name}
          aria-hidden
          className={styles.band}
          style={{
            left: band.rect.x,
            top: band.rect.y,
            width: band.rect.w,
            height: band.rect.h,
          }}
        >
          {band.rect.h > 90 && band.rect.w > 70 && (
            <span className={styles.bandLabel}>
              {band.name}
              {band.rect.w > 150 && (
                <span className={styles.bandShare}>
                  {percent(
                    band.spending / groups.reduce((s, g) => s + g.spending, 0),
                  )}
                </span>
              )}
            </span>
          )}
        </div>
      ))}
      {tiles.map(({ group, rect }) => {
        const w = rect.w - GAP;
        const h = rect.h - GAP;
        const size =
          w >= 170 && h >= 130
            ? "lg"
            : w >= 92 && h >= 72
              ? "md"
              : w >= 46 && h >= 40
                ? "sm"
                : "xs";
        const isSelected = selected === group.id;
        const dim =
          (selected !== null && !isSelected) ||
          (matches !== null && !matches.has(group.id));
        const Icon = group.icon;
        return (
          <button
            key={group.id}
            type="button"
            aria-pressed={isSelected}
            aria-label={`${groupLabel(group)}. ${money(group.spending)}, ${percent(group.share)} of ${year} expenditure; ${countPhrase(group)}.`}
            onMouseEnter={() => setHint(group.id)}
            onMouseLeave={() => setHint(null)}
            onFocus={() => setHint(group.id)}
            onBlur={() => setHint(null)}
            onClick={() => onSelect(isSelected ? null : group.id)}
            className={cn(styles.tile, dim && styles.tileDim)}
            data-size={size}
            style={{
              ...toneStyle(group.color),
              left: rect.x,
              top: rect.y,
              width: Math.max(0, w),
              height: Math.max(0, h),
            }}
          >
            {(group.goal || (w >= 280 && h >= 220)) && (
              <span aria-hidden className={styles.tileGhost}>
                {group.goal
                  ? group.goal.number || ""
                  : Icon && <Icon strokeWidth={1.25} />}
              </span>
            )}
            {size === "xs" || size === "sm" ? (
              <span aria-hidden className={styles.tileTiny}>
                {group.goal
                  ? group.goal.number || "–"
                  : Icon && <Icon strokeWidth={2} />}
              </span>
            ) : (
              <>
                <span aria-hidden className={styles.tileTop}>
                  {group.kicker && group.lens === "goal" && (
                    <span className={styles.tileKicker}>{group.kicker}</span>
                  )}
                  <span className={styles.tileName}>{group.short}</span>
                </span>
                <span aria-hidden className={styles.tileFigures}>
                  <span className={styles.tileShare}>
                    {percent(group.share)}
                  </span>
                  <span className={styles.tileMoney}>
                    {money(group.spending)}
                  </span>
                </span>
              </>
            )}
          </button>
        );
      })}
      {hinted && (
        <span
          aria-hidden
          className={styles.hint}
          data-below={hinted.rect.y < 48 || undefined}
          style={{
            left: Math.min(
              Math.max(hinted.rect.x + hinted.rect.w / 2, 130),
              size.width - 130,
            ),
            top:
              hinted.rect.y < 48
                ? hinted.rect.y + hinted.rect.h
                : hinted.rect.y,
          }}
        >
          {hinted.group.goal?.number ? `${hinted.group.goal.number} ` : ""}
          {hinted.group.short} · {money(hinted.group.spending)}
        </span>
      )}
    </div>
  );
}

const isSmall = (rect: Rect) => rect.w - GAP < 92 || rect.h - GAP < 72;
