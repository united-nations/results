"use client";

import {
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import {
  measureOf,
  nodeLabels,
  peekResults,
  shownChildren,
  type LabelMode,
  type Measure,
  type Shown,
  type SizeBy,
  type ZoomNode,
} from "./model";
import { squarifyWithGap, type Rect } from "./treemap";
import {
  AreaTileContent,
  FigureText,
  keyFigure,
  MoreTileContent,
  RestTileContent,
  tierOf,
  UnitTileContent,
} from "./Tiles";
import styles from "./zoom.module.css";

export type Placement =
  | { type: "tile"; shown: Shown; rect: Rect }
  | { type: "group"; shown: Shown; rect: Rect; tiles: Placement[] };

/** Height of the name strip on top of an office group. */
const groupHeader = 30;
/** Smallest programme tile inside an office group, in square pixels. */
const minInnerArea = 112 * 76;

function offset(rect: Rect, by: Rect): Rect {
  return { x: rect.x + by.x, y: rect.y + by.y, w: rect.w, h: rect.h };
}

/** An office with one programme is drawn as that programme. */
export function flatten(shown: Shown, measure: Measure): Shown {
  const node = shown.node;
  if (node.kind !== "office") return shown;
  const kids = shownChildren(node, measure, 0);
  if (kids.length !== 1 || kids[0].node.kind !== "unit") return shown;
  const child = kids[0].node;
  return { ...shown, node: child, ...measureOf(measure, child) };
}

/** An office tile: its programmes nested inside when there is room, else
 * one tile that zooms into the office. */
function place(shown: Shown, rect: Rect, measure: Measure): Placement {
  const flat = flatten(shown, measure);
  if (flat.node.kind !== "office") return { type: "tile", shown: flat, rect };
  const inner = {
    x: rect.x + 4,
    y: rect.y + groupHeader,
    w: rect.w - 8,
    h: rect.h - groupHeader - 4,
  };
  if (inner.w < 150 || inner.h < 90) return { type: "tile", shown, rect };
  const kids = shownChildren(
    flat.node,
    measure,
    minInnerArea / (inner.w * inner.h),
  );
  const tiles = squarifyWithGap(
    kids.map((item) => ({ item, value: item.layoutValue })),
    inner.w,
    inner.h,
    4,
  );
  // Too cramped to name the programmes: one tile for the office.
  if (tiles.some((tile) => tile.w < 100 || tile.h < 70))
    return { type: "tile", shown, rect };
  return {
    type: "group",
    shown,
    rect,
    tiles: tiles.map((tile) => ({
      type: "tile",
      shown: tile.item,
      rect: offset(tile, inner),
    })),
  };
}

/** Tiles of one level on the desktop canvas. */
export function layoutLevel(
  node: ZoomNode,
  measure: Measure,
  minShare: number,
  width: number,
  height: number,
): Placement[] {
  const shown = shownChildren(node, measure, minShare);
  const gap = node.kind === "root" ? 8 : 6;
  return squarifyWithGap(
    shown.map((item) => ({ item, value: item.layoutValue })),
    width,
    height,
    gap,
  ).map((tile) => place(tile.item, tile, measure));
}

/** Where the tile of a node lies in a layout, also inside office groups. */
export function findPlacement(
  placements: Placement[],
  id: string,
): Rect | undefined {
  for (const placement of placements) {
    if (placement.shown.node.id === id) return placement.rect;
    if (placement.type === "group") {
      const inner = findPlacement(placement.tiles, id);
      if (inner) return inner;
    }
  }
  return undefined;
}

/** Height of a row in the mobile list: grows with the square root of the share. */
function rowHeight(node: ZoomNode, share: number) {
  const root = node.kind === "root";
  const base = root ? 132 : 136;
  const extra = root ? 190 : 110;
  return Math.round(base + Math.sqrt(Math.max(0, share)) * extra);
}

/** Tint steps of the tiles of one level, so a level is never one flat
 * tint:
 * - Results mode: each office group (or lone tile) takes the next of three
 *   steps, so offices read as blocks.
 * - Money modes: darker with more money per result (quartiles of the
 *   level); tiles without a money figure stay lightest. */
const officeSteps = ["12%", "28%", "44%"];
const moneySteps = ["12%", "24%", "36%", "48%"];
const noMoneyStep = "7%";

function moneyPerResult(shown: Shown) {
  const money = shown.value + shown.chf;
  const results = shown.matching || shown.node.results.length;
  return money > 0 && results > 0 ? money / results : null;
}

function tintsOf(
  items: { shown: Shown; block: number }[],
  sizeBy: SizeBy,
): Map<string, string> {
  if (sizeBy === "results")
    return new Map(
      items.map(({ shown, block }) => [
        shown.node.id,
        officeSteps[block % officeSteps.length],
      ]),
    );
  const ranked = items
    .map(({ shown }) => moneyPerResult(shown))
    .filter((value): value is number => value !== null)
    .toSorted((a, b) => a - b);
  return new Map(
    items.map(({ shown }) => {
      const value = moneyPerResult(shown);
      if (value === null || !ranked.length) return [shown.node.id, noMoneyStep];
      const below = ranked.findIndex((entry) => entry >= value);
      const step = Math.min(
        moneySteps.length - 1,
        Math.floor((below / ranked.length) * moneySteps.length),
      );
      return [shown.node.id, moneySteps[step]];
    }),
  );
}

export type TileEvents = {
  onZoom: (shown: Shown, rect: Rect) => void;
  onPeek: (shown: Shown | null, rect?: Rect) => void;
};

type Common = {
  node: ZoomNode;
  measure: Measure;
  match: Set<string> | null;
  sizeBy: SizeBy;
  labels: LabelMode;
  edition: number;
} & TileEvents;

function Tile({
  shown,
  rect,
  index,
  common,
  list,
  tint,
}: {
  shown: Shown;
  rect: Rect;
  index: number;
  /** Tint step of the tile (see tintsOf). */
  tint: string;
  common: Common;
  list: boolean;
}) {
  const { match, sizeBy, labels, edition, onZoom, onPeek } = common;
  const filtered = match !== null;
  const tier = tierOf(rect.w, rect.h);
  const kind = shown.node.kind;
  const dim = filtered && shown.matching === 0;
  const [main] = nodeLabels(shown.node, labels);
  const [figure, words] = keyFigure(shown, sizeBy, filtered, edition);
  const hover = useRef<number | null>(null);
  const area = shown.node.area;
  const style = {
    ...area?.style,
    "--tint": tint,
    ...(list
      ? { height: rect.h }
      : {
          transform: `translate(${rect.x}px, ${rect.y}px)`,
          width: rect.w,
          height: rect.h,
        }),
  } as unknown as CSSProperties;
  const current = (event: { currentTarget: HTMLElement }): Rect => {
    if (!list) return rect;
    const box = event.currentTarget.getBoundingClientRect();
    return { x: box.left, y: box.top, w: box.width, h: box.height };
  };
  let content: ReactNode;
  if (kind === "area")
    content = (
      <AreaTileContent
        shown={shown}
        tier={tier}
        sizeBy={sizeBy}
        filtered={filtered}
        edition={edition}
        peek={peekResults(shown.node, match, common.measure, 3)}
        w={rect.w}
        h={rect.h}
        eager={index < 3}
      />
    );
  else if (kind === "rest")
    content = (
      <RestTileContent
        shown={shown}
        tier={tier}
        sizeBy={sizeBy}
        edition={edition}
      />
    );
  else if (kind === "more")
    content = (
      <MoreTileContent
        shown={shown}
        tier={tier}
        sizeBy={sizeBy}
        filtered={filtered}
        edition={edition}
        labels={labels}
      />
    );
  else
    content = (
      <UnitTileContent
        shown={shown}
        tier={tier}
        sizeBy={sizeBy}
        filtered={filtered}
        edition={edition}
        labels={labels}
        match={match}
        w={rect.w}
        h={rect.h}
      />
    );
  const className = cn(
    styles.tile,
    kind === "area" ? styles.areaTile : styles.unitTile,
    kind === "more" && styles.moreTile,
    kind === "office" && styles.officeTile,
    kind === "rest" && styles.restTile,
    list && styles.listTile,
    shown.floored && styles.floored,
    dim && styles.dim,
  );
  // Money without results: a tile to see, nothing to zoom into.
  if (kind === "rest")
    return (
      <div className={className} style={style}>
        {content}
      </div>
    );
  return (
    <button
      type="button"
      data-tile-id={shown.node.id}
      aria-label={`${main}: ${figure ?? ""} ${words}${shown.floored ? " (shown at a minimum size)" : ""}`}
      className={className}
      style={style}
      onClick={(event) => onZoom(shown, current(event))}
      onMouseEnter={(event) => {
        const target = event.currentTarget;
        if (list) return;
        hover.current = window.setTimeout(
          () => onPeek(shown, current({ currentTarget: target })),
          220,
        );
      }}
      onMouseLeave={() => {
        if (hover.current) window.clearTimeout(hover.current);
        onPeek(null);
      }}
      onFocus={(event) => {
        // Only for keyboard focus, not after a click or a zoom.
        if (!list && event.currentTarget.matches(":focus-visible"))
          onPeek(shown, current(event));
      }}
      onBlur={() => onPeek(null)}
    >
      {content}
    </button>
  );
}

/** Move focus to the nearest tile in the direction of an arrow key. */
function arrowFocus(event: KeyboardEvent<HTMLElement>) {
  const directions: Record<string, [number, number]> = {
    ArrowRight: [1, 0],
    ArrowLeft: [-1, 0],
    ArrowDown: [0, 1],
    ArrowUp: [0, -1],
  };
  const direction = directions[event.key];
  if (!direction) return;
  const tiles = [
    ...event.currentTarget.querySelectorAll<HTMLElement>("[data-tile-id]"),
  ];
  const active = document.activeElement as HTMLElement | null;
  if (!active || !tiles.includes(active)) return;
  const center = (element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  };
  const [cx, cy] = center(active);
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const tile of tiles) {
    if (tile === active) continue;
    const [x, y] = center(tile);
    const along = (x - cx) * direction[0] + (y - cy) * direction[1];
    if (along <= 1) continue;
    const across = Math.abs((x - cx) * direction[1] + (y - cy) * direction[0]);
    const score = along + across * 2;
    if (score < bestScore) {
      bestScore = score;
      best = tile;
    }
  }
  if (best) {
    event.preventDefault();
    best.focus();
  }
}

/** The frame of an office group, with its name as a zoom button. */
function Group({
  placement,
  common,
}: {
  placement: Extract<Placement, { type: "group" }>;
  common: Common;
}) {
  const { shown, rect } = placement;
  const { labels, match, onZoom, sizeBy, edition } = common;
  const [main, secondary] = nodeLabels(shown.node, labels);
  const [figure, words] = keyFigure(shown, sizeBy, match !== null, edition);
  const programmes = shown.node.children.filter(
    (child) => child.kind === "unit",
  ).length;
  const dim = match !== null && shown.matching === 0;
  // The full name when it fits in the band (13px bold, about 7px a
  // character), else the official short name: never cut with "…".
  const textWidth = (text: string) => text.length * 7.4;
  const room = rect.w - 24;
  const figureWidth = figure && rect.w > 220 ? textWidth(figure) + 12 : 0;
  const fitsBand = textWidth(main) <= room - figureWidth;
  // Without room for name and figure: the short name; with no short name,
  // the full name and no figure (the zoom shows it).
  const showFigure = figureWidth > 0 && (fitsBand || Boolean(secondary));
  return (
    <div
      className={cn(styles.group, dim && styles.dim)}
      style={
        {
          ...shown.node.area?.style,
          transform: `translate(${rect.x}px, ${rect.y}px)`,
          width: rect.w,
          height: rect.h,
        } as unknown as CSSProperties
      }
    >
      <button
        type="button"
        data-tile-id={shown.node.id}
        className={styles.groupHeader}
        aria-label={`${main}: ${programmes} programmes, ${figure ?? ""} ${words}. Zoom in.`}
        onClick={() => onZoom(shown, rect)}
      >
        <span className={styles.groupName}>
          {fitsBand || !secondary ? main : secondary}
        </span>
        {fitsBand &&
          secondary &&
          textWidth(main) + textWidth(secondary) + 12 <= room - figureWidth && (
            <span className={styles.groupSecondary}>{secondary}</span>
          )}
        {showFigure && (
          <span className={styles.groupFigure}>
            <FigureText text={figure!} />
          </span>
        )}
      </button>
    </div>
  );
}

export function TileLevel({
  width,
  height,
  minShare,
  list,
  ...common
}: Common & {
  width: number;
  height: number;
  minShare: number;
  list: boolean;
}) {
  const { node, measure } = common;
  if (list) {
    const shown = shownChildren(node, measure, 0).map((item) =>
      flatten(item, measure),
    );
    const size = (item: Shown) => item.value + item.chf;
    const total = shown.reduce((sum, item) => sum + size(item), 0);
    const tints = tintsOf(
      shown.map((item, block) => ({ shown: item, block })),
      common.sizeBy,
    );
    return (
      <div className={styles.list} onKeyDown={arrowFocus}>
        {shown.map((item, index) => (
          <Tile
            key={item.node.id}
            shown={item}
            index={index}
            common={common}
            list
            tint={tints.get(item.node.id)!}
            rect={{
              x: 0,
              y: 0,
              w: width,
              h: rowHeight(node, total > 0 ? size(item) / total : 0),
            }}
          />
        ))}
      </div>
    );
  }
  const placements = layoutLevel(node, measure, minShare, width, height);
  const tints = tintsOf(
    placements.flatMap((placement, block) =>
      placement.type === "group"
        ? placement.tiles.map((tile) => ({ shown: tile.shown, block }))
        : [{ shown: placement.shown, block }],
    ),
    common.sizeBy,
  );
  let index = 0;
  return (
    <div className={styles.tiles} onKeyDown={arrowFocus}>
      {placements.flatMap((placement) =>
        placement.type === "group"
          ? [
              <Group
                key={placement.shown.node.id}
                placement={placement}
                common={common}
              />,
              ...placement.tiles.map((tile) => (
                <Tile
                  key={tile.shown.node.id}
                  shown={tile.shown}
                  index={index++}
                  common={common}
                  list={false}
                  rect={tile.rect}
                  tint={tints.get(tile.shown.node.id)!}
                />
              )),
            ]
          : [
              <Tile
                key={placement.shown.node.id}
                shown={placement.shown}
                index={index++}
                common={common}
                list={false}
                rect={placement.rect}
                tint={tints.get(placement.shown.node.id)!}
              />,
            ],
      )}
    </div>
  );
}
