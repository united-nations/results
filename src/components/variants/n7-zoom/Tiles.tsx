"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import { formatBudgetHeading } from "@/lib/budget-text";
import type { ExplorerResult } from "@/lib/result-explorer";
import { figureValueText } from "@/lib/result-highlight";
import { withBasePath } from "@/lib/paths";
import { cn } from "@/lib/utils";
import {
  formatMoney,
  moneyWords as sharedMoneyWords,
  noMoneyPhrase,
} from "../shared/money";
import {
  hasUnitFigure,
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

const tierFont: Record<Tier, number> = {
  xl: 26,
  lg: 19,
  md: 14,
  sm: 12,
  xs: 10,
};

/** Lines a name takes at a font size in a box of this width (greedy wrap
 * with an average glyph of 0.62 em; a word wider than the box: no fit). */
function nameLines(name: string, font: number, width: number) {
  const perLine = Math.max(4, Math.floor(width / (font * 0.62)));
  let lines = 1;
  let used = 0;
  for (const word of name.split(/\s+/)) {
    const length = word.length;
    if (used && used + 1 + length <= perLine) used += 1 + length;
    else if (!used && length <= perLine) used = length;
    else if (length <= perLine) {
      lines += 1;
      used = length;
    } else {
      // A word wider than the box does not fit at this size.
      return Infinity;
    }
  }
  return lines;
}

/** How a programme tile shows its name in full: the tier's font with the
 * achieved bar and the figure; else without the bar; else a smaller font;
 * else without the figure (the peek and the zoom still show it). */
function fitUnit({
  name,
  tier,
  w,
  h,
  narrow,
  secondary,
  canBar,
}: {
  name: string;
  tier: Tier;
  w: number;
  h: number;
  narrow: boolean;
  secondary: boolean;
  canBar: boolean;
}) {
  const padY = tier === "xl" ? 40 : tier === "sm" ? 14 : tier === "xs" ? 8 : 24;
  const padX =
    tier === "xl" ? 44 : tier === "sm" ? 18 : tier === "xs" ? 12 : 28;
  const gap = tier === "xl" ? 12 : tier === "sm" || tier === "xs" ? 2 : 8;
  const figure =
    { xl: 48, lg: 34, md: narrow ? 20 : 24, sm: 16, xs: 12 }[tier] +
    (atLeast(tier, "md") && w < 200 ? 15 : 0);
  const barHeight = w >= 170 ? 31 : 14;
  const head = padY + (secondary ? 18 : 0);
  const fonts = [tierFont[tier], 14, 12, 11].filter(
    (font, index, all) => font <= tierFont[tier] && all.indexOf(font) === index,
  );
  const options = [
    ...(canBar ? [{ font: fonts[0], bar: true, foot: true }] : []),
    ...fonts.slice(0, -1).map((font) => ({ font, bar: false, foot: true })),
    ...fonts.slice(-2).map((font) => ({ font, bar: false, foot: false })),
  ];
  const measured = options.map((option) => {
    const lineHeight = option.font * (option.font >= 19 ? 1.15 : 1.2);
    const room =
      h -
      head -
      (option.foot ? gap + figure + (option.bar ? barHeight : 0) : 0);
    const needed = nameLines(name, option.font, w - padX);
    return { ...option, lineHeight, room, needed };
  });
  const found = measured.find(
    (option) => option.needed * option.lineHeight <= option.room,
  );
  const chosen = found ?? measured.at(-1)!;
  const lines = Math.max(1, Math.floor(chosen.room / chosen.lineHeight));
  return {
    fits: found !== undefined,
    font: chosen.font,
    bar: chosen.bar,
    foot: chosen.foot,
    lines,
    spare:
      chosen.room - Math.min(lines, chosen.needed) * chosen.lineHeight - gap,
  };
}

/** E5: Swiss francs as smaller secondary text after the big $ figure. */
export function FigureText({ text }: { text: string }) {
  const [main, francs] = text.split(" + CHF ");
  return (
    <>
      {main}
      {francs && <span className={styles.chfPart}>+ CHF {francs}</span>}
    </>
  );
}

function mainFigure(text: string) {
  return text.split(" + CHF ")[0];
}

/** Words of a small tile: "results", "spent 2025", "regular budget 2025";
 * with no figure, the words in full ("no reported spending"). */
function shortWords(words: string, sizeBy: SizeBy, figure: string | null) {
  if (!figure) return words;
  if (sizeBy === "results") return words.split(" ").at(-1);
  const year = words.match(/\d{4}/)?.[0] ?? "";
  return sizeBy === "regular"
    ? `regular budget ${year}`
    : `expenditure ${year}`;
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
    return [null, noMoneyPhrase.officeOnly];
  if (node.money === null && node.kind === "unit" && node.section)
    return [null, noMoneyPhrase.sectionOnly];
  // Never "$0": a zero is shown as words.
  if (shown.value + shown.chf <= 0)
    return [
      null,
      sizeBy === "regular" && node.money
        ? "no regular-budget expenditure reported"
        : noMoneyPhrase.none,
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
  if (highlight?.kind === "figure" && hasUnitFigure(result))
    return (
      <span className={styles.resultLine}>
        <strong>{figureValueText(highlight, highlight.value)}</strong>{" "}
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
  // Whole highlights only (up to 3 lines each, about 67px): at most 2 on
  // tiles below 400px, 3 above; none where they would be cut.
  const highlight = 67;
  const lines =
    tier === "xl"
      ? Math.max(
          0,
          Math.min(h < 400 ? 2 : 3, Math.floor((h - 230) / highlight)),
        )
      : tier === "lg"
        ? h - 170 >= highlight
          ? 1
          : 0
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
                <span
                  className={cn(
                    mainFigure(figure).length > 9 && styles.figureLong,
                  )}
                >
                  <FigureText text={figure} />
                </span>
              </span>
            )}
            <span className={styles.figureWords}>
              {atLeast(tier, "md") ? words : shortWords(words, sizeBy, figure)}
            </span>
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
  const [fullName, secondary] = nodeLabels(node, labels);
  const [figure, words] = keyFigure(shown, sizeBy, filtered, edition);
  const office = node.kind === "office";
  const narrow = w < 160;
  const fitFor = (name: string) =>
    fitUnit({
      name,
      tier,
      w,
      h,
      narrow,
      secondary: atLeast(tier, "md") && Boolean(secondary || office),
      canBar: atLeast(tier, "md") && h >= 140,
    });
  // A name that cannot fit even small: the official short name (acronym)
  // in its place, the full name stays in the peek and the label.
  const full = fitFor(fullName);
  const short = !full.fits && secondary && secondary.length < fullName.length;
  const main = short ? secondary : fullName;
  const fit = short ? fitFor(secondary) : full;
  // Where there is room, the tile already shows its first results (whole
  // quotes only). In money mode only the largest tiles do, so the figures
  // stay the message.
  const quoteHeight = tier === "xl" ? 2 * 16 * 1.4 + 12 : 2 * 13 * 1.4 + 10;
  const quoteCount =
    w >= 180 && (sizeBy === "results" || tier === "xl")
      ? Math.max(0, Math.min(4, Math.floor(fit.spare / quoteHeight)))
      : 0;
  const quotes = node.results
    .filter((result) => !match || match.has(result.id))
    .slice(0, quoteCount);
  const bar = fit.bar;
  const foot = fit.foot && atLeast(tier, "sm");
  return (
    <span
      className={cn(
        styles.unitText,
        styles[`t_${tier}`],
        narrow && styles.narrow,
      )}
      style={{ "--lines": fit.lines } as CSSProperties}
    >
      <span className={styles.unitHead}>
        <span className={styles.unitName} style={{ fontSize: fit.font }}>
          {main}
        </span>
        {atLeast(tier, "md") && (secondary || office) && (
          <span className={styles.unitSecondary}>
            {[
              !short && secondary,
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
                <span
                  className={cn(
                    mainFigure(figure).length > 9 && styles.figureLong,
                  )}
                >
                  <FigureText text={figure} />
                </span>
              </span>
            )}
            <span className={styles.figureWords}>
              {atLeast(tier, "md") ? words : shortWords(words, sizeBy, figure)}
            </span>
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
  const section = shown.node.section;
  return (
    <span className={cn(styles.unitText, styles[`t_${tier}`])}>
      <span className={styles.unitHead}>
        <span className={styles.restName}>
          {section
            ? atLeast(tier, "md")
              ? `${section.label}, ${section.name}`
              : section.label
            : atLeast(tier, "md")
              ? "Reported for the office as a whole"
              : "Other"}
        </span>
        {atLeast(tier, "lg") && (
          <span className={styles.restNote}>
            {section
              ? "Reported for the whole budget section, not by budget line."
              : "Not attributed to a programme with results: management, support and programmes without listed results."}
          </span>
        )}
      </span>
      {atLeast(tier, "sm") && (
        <span className={styles.unitFoot}>
          <span className={styles.unitFigure}>
            {figure && (
              <span className={styles.figureNumberSmall}>
                <FigureText text={figure} />
              </span>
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
          {figure && (
            <span className={styles.figureNumberSmall}>
              <FigureText text={figure} />
            </span>
          )}
          <span className={styles.figureWords}>{words}</span>
        </span>
      )}
    </span>
  );
}
