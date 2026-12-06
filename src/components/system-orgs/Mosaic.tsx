"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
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
import { SrcAggregate } from "@/components/sources/Sourced";
import { partsId } from "@/lib/sources/parts";
import { groupAggregate } from "./sources";
import { squarifyGapped, type Rect } from "./treemap";
import styles from "./orgs.module.css";

type Placed = { group: Group; rect: Rect };
type Band = { name: string; rect: Rect; spending: number };

/** Space between tiles; with "Group goals" on, also the padding of a
 * group band around its tiles. */
const GAP = 3;
/** Space between the group bands ("Group goals"). */
const BAND_GAP = 10;
const BAND = 26;

function layout(
  groups: Group[],
  byPillar: boolean,
  width: number,
  height: number,
): { tiles: Placed[]; bands: Band[] } {
  const frame = { x: 0, y: 0, w: width, h: height };
  if (!byPillar) {
    const rects = squarifyGapped(
      groups.map((group) => group.spending),
      frame,
      GAP,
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
  /* Bands BAND_GAP apart; the visible area of each band is proportional
   * to its spending (squarifyGapped). Inside a band: its label strip, a
   * GAP padding, and tiles GAP apart. */
  const outer = squarifyGapped(
    sets.map((set) => set.spending),
    frame,
    BAND_GAP,
  );
  const tiles: Placed[] = [];
  const bands: Band[] = [];
  sets.forEach((set, index) => {
    const rect = outer[index];
    const band = hasLabel(rect) ? BAND : 0;
    bands.push({ name: set.pillar.name, rect, spending: set.spending });
    const inner = squarifyGapped(
      set.members.map((group) => group.spending),
      {
        x: rect.x + GAP,
        y: rect.y + band + GAP,
        w: Math.max(0, rect.w - 2 * GAP),
        h: Math.max(0, rect.h - band - 2 * GAP),
      },
      GAP,
    );
    set.members.forEach((group, memberIndex) =>
      tiles.push({ group, rect: inner[memberIndex] }),
    );
  });
  return { tiles, bands };
}

/** A band shows its label (and leaves room for it) when it is large. */
const hasLabel = (rect: Rect) => rect.h > 90 && rect.w > 70;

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

  /* Tiles whose name would touch the figures ("tight") show only the Goal
   * number (or icon) and the share. Measured after each new layout, before
   * paint (and again when the web fonts are ready): the first render of a
   * layout shows every name, the layout effect finds the tight tiles and
   * renders again. */
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    let live = true;
    document.fonts.ready.then(() => {
      if (live) setFontsReady(true);
    });
    return () => {
      live = false;
    };
  }, []);
  const layoutKey = `${size.width}x${size.height}|${fontsReady}|${byPillar}|${groups.map((group) => group.id).join()}`;
  const [fit, setFit] = useState<{ key: string; tight: Set<string> }>({
    key: "",
    tight: new Set(),
  });
  const tight = fit.key === layoutKey ? fit.tight : null;
  useLayoutEffect(() => {
    if (tight || !box.current) return;
    /* Tiles move with a CSS transition, so measure hidden copies that
     * have the final size at once. */
    const probes = [
      ...box.current.querySelectorAll<HTMLElement>("[data-group]"),
    ].map((tile) => {
      const probe = tile.cloneNode(true) as HTMLElement;
      probe.style.visibility = "hidden";
      probe.style.transition = "none";
      probe.setAttribute("aria-hidden", "true");
      box.current!.appendChild(probe);
      return probe;
    });
    const found = new Set<string>();
    for (const probe of probes) {
      const top = probe.querySelector("[data-part=top]");
      const figures = probe.querySelector("[data-part=figures]");
      if (
        top &&
        figures &&
        figures.getBoundingClientRect().top -
          top.getBoundingClientRect().bottom <
          6
      )
        found.add(probe.dataset.group!);
    }
    for (const probe of probes) probe.remove();
    setFit({ key: layoutKey, tight: found });
  }, [layoutKey, tight]);

  /* Small and tight tiles do not show the name: on hover or focus a label
   * names them ("6 Clean water · $1.2B"). */
  const [hint, setHint] = useState<string | null>(null);
  const hinted = tiles.find(
    (tile) =>
      tile.group.id === hint &&
      (isSmall(tile.rect) || tight?.has(tile.group.id)),
  );

  return (
    <div
      ref={box}
      className={styles.mosaic}
      data-pillars={byPillar || undefined}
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
          {hasLabel(band.rect) && (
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
        const w = rect.w;
        const h = rect.h;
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
        const isTight = tight?.has(group.id) ?? false;
        return (
          <button
            key={group.id}
            data-group={group.id}
            data-tight={isTight || undefined}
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
                <span aria-hidden data-part="top" className={styles.tileTop}>
                  {group.kicker && group.lens === "goal" && (
                    <span className={styles.tileKicker}>{group.kicker}</span>
                  )}
                  {!isTight ? (
                    <span className={styles.tileName}>{group.short}</span>
                  ) : (
                    !(group.lens === "goal" && group.kicker) &&
                    Icon && <Icon strokeWidth={2} />
                  )}
                </span>
                <span
                  aria-hidden
                  data-part="figures"
                  className={styles.tileFigures}
                >
                  <span className={styles.tileShare}>
                    {percent(group.share)}
                  </span>
                  {!isTight && (
                    <SrcAggregate
                      className={styles.tileMoney}
                      partsId={partsId("system-groups", group.id)}
                      build={() => groupAggregate(group)}
                    >
                      {money(group.spending)}
                    </SrcAggregate>
                  )}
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

const isSmall = (rect: Rect) => rect.w < 92 || rect.h < 72;
