"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { formatBudgetHeading } from "@/lib/budget-text";
import type { ExplorerResult } from "@/lib/result-explorer";
import { withBasePath } from "@/lib/paths";
import { cn } from "@/lib/utils";
import { formatValue } from "../shared/look";
import { formatMoney, moneyWords as sharedMoneyWords } from "../shared/money";
import {
  nodeLabels,
  peaceArea,
  resultSplit,
  type LabelMode,
  type Shown,
  type SizeBy,
  type ZoomNode,
} from "./model";
import styles from "./zoom.module.css";

export type Tier = "xl" | "lg" | "md" | "sm" | "xs";

/** How much a tile of this size can say. */
export function tierOf(w: number, h: number): Tier {
  if (w >= 340 && h >= 250) return "xl";
  if (w >= 220 && h >= 160) return "lg";
  if (w >= 140 && h >= 92) return "md";
  if (w >= 78 && h >= 46) return "sm";
  return "xs";
}

const tierRank: Record<Tier, number> = { xs: 0, sm: 1, md: 2, lg: 3, xl: 4 };
export const atLeast = (tier: Tier, min: Tier) =>
  tierRank[tier] >= tierRank[min];

/** Words under a money figure: which money it is. */
export function moneyWords(sizeBy: SizeBy, edition: number) {
  return sharedMoneyWords(
    sizeBy === "regular" ? "regular" : "all",
    edition - 2,
  );
}

/** Key figure of a tile: [number or null, words]. */
export function keyFigure(
  shown: Pick<Shown, "value" | "matching" | "chf" | "node">,
  sizeBy: SizeBy,
  filtered: boolean,
  edition: number,
): [string | null, string] {
  if (sizeBy === "results")
    return [
      shown.matching.toLocaleString("en"),
      `${filtered ? "matching " : ""}${shown.matching === 1 ? "result" : "results"}`,
    ];
  const node = shown.node;
  if (node.money === null && node.officeOnly)
    return [null, "spending reported for the whole office only"];
  // Never "$0": a zero is shown as words.
  if (shown.value + shown.chf <= 0)
    return [
      null,
      sizeBy === "regular" && node.money
        ? "no regular-budget spending reported"
        : "no reported spending",
    ];
  const peace =
    node.kind === "area" && node.area?.name === peaceArea
      ? " · peacekeeping not included"
      : "";
  return [
    formatMoney(shown.value, shown.chf),
    `${moneyWords(sizeBy, edition)}${peace}`,
  ];
}

/** A result in one line: its figure when it has one, else its title. */
export function ResultLine({ result }: { result: ExplorerResult }) {
  const highlight = result.highlight;
  if (highlight?.kind === "figure" && result.kind === "performance")
    return (
      <span className={styles.resultLine}>
        <strong>{formatValue(highlight.value, highlight.percent)}</strong>{" "}
        {highlight.label}
        <span className={styles.resultLineYear}> · {highlight.year}</span>
      </span>
    );
  return (
    <span className={styles.resultLine}>
      {formatBudgetHeading(result.title)}
    </span>
  );
}

/** Achieved vs planned results: a 6px two-part bar with its words. */
export function ResultBar({
  node,
  match,
  edition,
  words = true,
}: {
  node: ZoomNode;
  match: Set<string> | null;
  edition: number;
  words?: boolean;
}) {
  const { achieved, planned } = resultSplit(node, match);
  const total = achieved + planned;
  if (!total) return null;
  return (
    <span className={styles.bar}>
      <span aria-hidden="true" className={styles.barTrack}>
        <span
          className={styles.barAchieved}
          style={{ width: `${(achieved / total) * 100}%` }}
        />
      </span>
      {words && (
        <span className={styles.barWords}>
          {achieved > 0 && `${achieved} achieved in ${edition - 2}`}
          {achieved > 0 && planned > 0 && " · "}
          {planned > 0 && `${planned} planned`}
        </span>
      )}
    </span>
  );
}

/** A priority area: its photo, darkened into the area colour at the bottom. */
export function AreaTileContent({
  shown,
  tier,
  sizeBy,
  filtered,
  edition,
  peek,
  w,
  h,
  eager,
}: {
  shown: Shown;
  tier: Tier;
  sizeBy: SizeBy;
  filtered: boolean;
  edition: number;
  /** Real results to show on the photo. */
  peek: ExplorerResult[];
  w: number;
  h: number;
  eager: boolean;
}) {
  const area = shown.node.area!;
  const [figure, words] = keyFigure(shown, sizeBy, filtered, edition);
  const photo = area.photo;
  const lines =
    tier === "xl"
      ? Math.min(3, Math.floor((h - 200) / 46))
      : tier === "lg"
        ? 1
        : 0;
  return (
    <>
      {photo && (
        <Image
          src={withBasePath(photo.src)}
          alt=""
          fill
          sizes={`${Math.ceil(w)}px`}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : "auto"}
          className={styles.photo}
        />
      )}
      <span aria-hidden="true" className={styles.photoShade} />
      {photo && w >= 240 && (
        <span className={styles.credit}>{photo.credit}</span>
      )}
      <span className={cn(styles.areaText, styles[`t_${tier}`])}>
        {atLeast(tier, "sm") && (
          <span className={styles.areaFigure}>
            {figure && (
              <span className={styles.figureNumber}>
                <span className={cn(figure.length > 9 && styles.figureLong)}>
                  {figure}
                </span>
              </span>
            )}
            {(atLeast(tier, "md") || sizeBy === "results") && (
              <span className={styles.figureWords}>
                {atLeast(tier, "md") ? words : words.split(" ").at(-1)}
              </span>
            )}
          </span>
        )}
        {atLeast(tier, "sm") && (
          <span className={styles.areaTitle}>{area.title}</span>
        )}
        {lines > 0 && peek.length > 0 && (
          <span className={styles.areaResults}>
            {peek.slice(0, lines).map((result) => (
              <ResultLine key={result.id} result={result} />
            ))}
          </span>
        )}
      </span>
    </>
  );
}

/** A programme unit or an office, in a shade of its area colour. */
export function UnitTileContent({
  shown,
  tier,
  sizeBy,
  filtered,
  edition,
  labels,
  match,
  w,
  h,
}: {
  shown: Shown;
  tier: Tier;
  sizeBy: SizeBy;
  filtered: boolean;
  edition: number;
  labels: LabelMode;
  match: Set<string> | null;
  w: number;
  h: number;
}) {
  const node = shown.node;
  const [main, secondary] = nodeLabels(node, labels);
  const [figure, words] = keyFigure(shown, sizeBy, filtered, edition);
  // Where there is room, the tile already shows its first results. In money
  // mode only the largest tiles do, so the figures stay the message.
  // Only whole quotes: the room left after the name (estimated lines),
  // the secondary line, the bar and the figure.
  const nameSize = tier === "xl" ? 26 : tier === "lg" ? 19 : 14;
  const nameLines = Math.ceil(
    main.length / Math.max(1, (w - 40) / (nameSize * 0.5)),
  );
  const padding = tier === "xl" ? 40 : 24;
  const room = h - padding - nameLines * nameSize * 1.2 - 20 - 100;
  const quoteHeight = tier === "xl" ? 2 * 16 * 1.4 + 12 : 2 * 13 * 1.4 + 10;
  const quoteCount =
    w >= 180 && (sizeBy === "results" || tier === "xl")
      ? Math.max(0, Math.min(4, Math.floor(room / quoteHeight)))
      : 0;
  const quotes = node.results
    .filter((result) => !match || match.has(result.id))
    .slice(0, quoteCount);
  const office = node.kind === "office";
  // The bar only where the tile is tall enough; the name gets every line
  // that is left, so it is not cut.
  const bar = atLeast(tier, "md") && h >= 140;
  const narrow = w < 160;
  const lineHeight = tier === "sm" || narrow ? 14.5 : tier === "md" ? 17 : 0;
  const reserved =
    tier === "sm" ? 36 : 24 + 16 + (bar ? 34 : 0) + (narrow ? 26 : 30);
  // Rough fit test (average glyph 0.56 em): a small tile whose name needs
  // more lines than are left drops its figure (the peek still shows it).
  const fontSize = tier === "sm" || narrow ? 12 : 14;
  const perLine = Math.max(1, (w - 20) / (fontSize * 0.56));
  const needed = Math.ceil(main.length / perLine);
  const fits = (room: number) => Math.floor(room / lineHeight) >= needed;
  const foot =
    !lineHeight || fits(h - reserved) || !fits(h - 18)
      ? atLeast(tier, "sm")
      : false;
  const lines = lineHeight
    ? Math.max(2, Math.floor((h - (foot ? reserved : 18)) / lineHeight))
    : main.length > 90
      ? 4
      : 3;
  return (
    <span
      className={cn(
        styles.unitText,
        styles[`t_${tier}`],
        narrow && styles.narrow,
        main.length > 90 && styles.nameLong,
      )}
      style={{ "--lines": lines } as CSSProperties}
    >
      <span className={styles.unitHead}>
        <span className={styles.unitName}>{main}</span>
        {atLeast(tier, "md") && (secondary || office) && (
          <span className={styles.unitSecondary}>
            {[
              secondary,
              office &&
                `${node.children.filter((child) => child.kind === "unit").length} programmes`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        )}
      </span>
      {quotes.length > 0 && (
        <span className={styles.unitQuotes}>
          {quotes.map((result) => (
            <span key={result.id} className={styles.unitQuote}>
              <span
                aria-hidden="true"
                className={
                  result.kind === "performance"
                    ? styles.dotAchieved
                    : styles.dotPlanned
                }
              />
              <span className={styles.unitQuoteText}>
                {formatBudgetHeading(result.title)}
              </span>
            </span>
          ))}
        </span>
      )}
      {foot && (
        <span className={styles.unitFoot}>
          {bar && (
            <ResultBar
              node={node}
              match={match}
              edition={edition}
              words={w >= 170}
            />
          )}
          <span className={styles.unitFigure}>
            {figure && (
              <span className={styles.figureNumber}>
                <span className={cn(figure.length > 9 && styles.figureLong)}>
                  {figure}
                </span>
              </span>
            )}
            {(atLeast(tier, "md") || sizeBy === "results") && (
              <span className={styles.figureWords}>
                {atLeast(tier, "md") ? words : words.split(" ").at(-1)}
              </span>
            )}
          </span>
        </span>
      )}
    </span>
  );
}

/** The part of an office budget line that no programme with results covers. */
export function RestTileContent({
  shown,
  tier,
  sizeBy,
  edition,
}: {
  shown: Shown;
  tier: Tier;
  sizeBy: SizeBy;
  edition: number;
}) {
  const [figure, words] = keyFigure(shown, sizeBy, false, edition);
  return (
    <span className={cn(styles.unitText, styles[`t_${tier}`])}>
      <span className={styles.unitHead}>
        <span className={styles.restName}>
          {atLeast(tier, "md") ? "Reported for the office as a whole" : "Other"}
        </span>
        {atLeast(tier, "lg") && (
          <span className={styles.restNote}>
            Not attributed to a programme with results: management, support and
            programmes without listed results.
          </span>
        )}
      </span>
      {atLeast(tier, "sm") && (
        <span className={styles.unitFoot}>
          <span className={styles.unitFigure}>
            {figure && (
              <span className={styles.figureNumberSmall}>{figure}</span>
            )}
            {atLeast(tier, "md") && (
              <span className={styles.figureWords}>{words}</span>
            )}
          </span>
        </span>
      )}
    </span>
  );
}

/** Small programmes folded into one tile. */
export function MoreTileContent({
  shown,
  tier,
  sizeBy,
  filtered,
  edition,
  labels,
}: {
  shown: Shown;
  tier: Tier;
  sizeBy: SizeBy;
  filtered: boolean;
  edition: number;
  labels: LabelMode;
}) {
  const node = shown.node;
  const [figure, words] = keyFigure(shown, sizeBy, filtered, edition);
  const names = node.children
    .slice(0, tier === "xl" ? 6 : tier === "lg" ? 4 : 2)
    .map((child) => nodeLabels(child, labels)[0]);
  return (
    <span className={cn(styles.unitText, styles[`t_${tier}`])}>
      <span className={styles.unitHead}>
        <span className={styles.moreCount}>+{node.children.length}</span>
        {atLeast(tier, "sm") && (
          <span className={styles.unitSecondary}>
            {node.children.some((child) => child.kind === "office")
              ? "smaller offices"
              : "smaller programmes"}
          </span>
        )}
      </span>
      {atLeast(tier, "md") && (
        <span className={styles.moreNames}>
          {names.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </span>
      )}
      {atLeast(tier, "md") && (
        <span className={styles.unitFigure}>
          {figure && <span className={styles.figureNumberSmall}>{figure}</span>}
          <span className={styles.figureWords}>{words}</span>
        </span>
      )}
    </span>
  );
}
