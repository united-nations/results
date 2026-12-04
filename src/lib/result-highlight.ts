import type { BudgetResult } from "./programme-budget";
import { figureTimeSeries, type TimeSeries } from "./budget-time-series";

export type HighlightPoint = { year: number; period: string; value: number };

export type FigureScale = "thousand" | "million" | "billion";

/** The one fact a result card shows next to its title. Computed on the
 * server from the budget figures and measures; only real values are kept. */
export type ResultHighlight =
  | {
      kind: "figure";
      /** Short phrase made from the figure title, e.g. "pillars constructed". */
      label: string;
      /** Figure title as published, for the detail panel and tooltips. */
      fullLabel: string;
      percent: boolean;
      /** The values are in this unit: 2.1 with "million" is 2.1 million.
       * From the figure or series title, or from the narrative when it
       * gives the same number with "million"/"billion". */
      scale?: FigureScale;
      /** The values are amounts of money in this currency. */
      currency?: "USD";
      /** Lower values are better (e.g. "dropout rate", "birth intervals of
       * less than 36 months"): see lowerIsBetter(). */
      lowerIsBetter?: true;
      cumulative: boolean;
      /** Latest actual value, or the latest target when no actual exists. */
      value: number;
      year: number;
      valueType: "actual" | "planned";
      /** Planned value of the last planned year, when there is one. */
      target?: HighlightPoint;
      actual: HighlightPoint[];
      planned: HighlightPoint[];
    }
  | {
      kind: "statement";
      year: number;
      type: "actual" | "planned";
      /** Measure text; lines of the source table are separated by "\n". */
      text: string;
      /** Planned text for the budget year, when the shown text is an
       * actual one ("2025: … · target 2027: …"). */
      target?: { year: number; text: string };
    };

/** Why a result counts as achieved in the reported year (2025): a real
 * actual value of that year in a figure or a measure table, or (for the
 * highlighted "programme performance" results and narratives that name the
 * year) the narrative. */
export type ResultAchievement = {
  year: number;
  source: "figure" | "measure" | "narrative";
};

const statusWords = /\b(?:actuals?|planned|targets?)\b/gi;
const genericNames = /^(?:column\s*\d*|x|#ref!|)$/i;

function baseName(name: string) {
  return name
    .replace(/\(\s*(?:actuals?|planned|targets?)\s*\)/gi, "")
    .replace(statusWords, "")
    .replace(/\s+/g, " ")
    .trim();
}

const trailingNote =
  /\s*(?:[–—-]\s*)?\((?:cumulative|annual|biennial|percentage)[^)]*\)\s*$/i;

/** "(millions)", "(in millions of United States dollars)" in a title. */
const scaleNote =
  /\s*\((?:in )?(?:thousands|millions|billions)(?: of [^)]*)?\)/gi;
/** "Millions of United States dollars invested …" at the start. */
const scaleLead =
  /^(?:thousands|millions|billions) of (?:(?:United States )?dollars |US\$ )?/i;
const scaleWord = /\b(thousands|millions|billions)\b/i;
const dollarWords = /\b(?:United States dollars|USD)\b|US\$/i;

function scaleOf(word: string) {
  return word.toLowerCase().replace(/s$/, "") as FigureScale;
}

/** Scale and currency from the figure and series titles, else from the
 * narrative: "2.1 million", "$43.9 million" with a value of the series. */
function figureUnit(
  titles: string[],
  narrative: string,
  values: number[],
): { scale?: FigureScale; currency?: "USD" } {
  for (const title of titles) {
    const word = title.match(scaleWord);
    if (word)
      return {
        scale: scaleOf(word[1]),
        ...(dollarWords.test(title) ? { currency: "USD" as const } : {}),
      };
  }
  const shown = new Set(values.filter((value) => value !== 0));
  for (const match of narrative.matchAll(
    /(\$\s?)?(\d[\d,]*(?:\.\d+)?)\s*(thousand|million|billion)\b/gi,
  )) {
    if (!shown.has(Number(match[2].replace(/,/g, "")))) continue;
    return {
      scale: scaleOf(match[3]),
      ...(match[1] ? { currency: "USD" as const } : {}),
    };
  }
  return {};
}

/** "number of pillars constructed (cumulative)" → "Pillars constructed". */
export function figureLabel(title: string) {
  let label = title.replace(/\s+/g, " ").trim();
  while (trailingNote.test(label)) label = label.replace(trailingNote, "");
  // A title that joins two measures keeps the first one.
  label = label.split(
    /\s+and (?=(?:the )?(?:total )?(?:number|percentage|proportion) of\b)/i,
  )[0];
  label = label
    .replace(scaleNote, "")
    .replace(scaleLead, "")
    .replace(
      /^(?:the )?(?:total )?(?:number|percentage|proportion|share) of\s+/i,
      "",
    )
    .replace(/^planned\s+/i, "")
    .trim();
  if (!label) return title.trim();
  return label[0].toUpperCase() + label.slice(1);
}

const percentWords = /\b(?:percentage|per cent|proportion|share)\b/i;

type Group = {
  name: string;
  percent: boolean;
  actual: HighlightPoint[];
  planned: HighlightPoint[];
};

function groupSeries(series: TimeSeries[]) {
  const groups = new Map<string, Group>();
  for (const entry of series) {
    const name = baseName(entry.name);
    const key = genericNames.test(name) ? "" : name.toLowerCase();
    const group = groups.get(key) ?? {
      name: genericNames.test(name) ? "" : name,
      percent: false,
      actual: [],
      planned: [],
    };
    group.percent ||= !!entry.percent;
    for (const point of entry.points) {
      // Points that say neither "actual" nor "planned" are not shown: the
      // card would have to guess what they are.
      if (point.status === "unlabelled") continue;
      group[point.status].push({
        year: point.year,
        period: point.period,
        value: point.value,
      });
    }
    groups.set(key, group);
  }
  return [...groups.values()];
}

function unique(points: HighlightPoint[]) {
  const byYear = Map.groupBy(points, (point) => point.year);
  // Two different values for one year cannot be drawn as one line.
  if ([...byYear.values()].some((entries) => entries.length > 1)) return null;
  return points.toSorted((a, b) => a.year - b.year);
}

/** Drops the 0 placeholders of the budget charts: planned zeros before the
 * first real target, actual zeros in years without a real target before the
 * first real actual, and (for cumulative counts) actual zeros after a real
 * value. */
function realPoints(group: Group, cumulative: boolean) {
  const planned = unique(group.planned);
  const actual = unique(group.actual);
  if (!planned || !actual) return null;
  const firstPlanned = planned.findIndex((point) => point.value !== 0);
  const realPlanned = firstPlanned < 0 ? [] : planned.slice(firstPlanned);
  const plannedIn = new Map(realPlanned.map((point) => [point.year, point]));
  const firstActual = actual.findIndex((point) => point.value !== 0);
  const realActual = actual.filter((point, index) => {
    if (point.value !== 0) return true;
    if (firstActual < 0 || index < firstActual)
      return plannedIn.has(point.year) && firstActual >= 0;
    return !cumulative;
  });
  return { actual: realActual, planned: realPlanned };
}

function figureHighlight(
  result: BudgetResult,
  reportedThrough: number,
): ResultHighlight | undefined {
  for (const figure of result.figures) {
    const series = figureTimeSeries(figure, reportedThrough);
    if (!series) continue;
    const title = [figure.title, figure.subtitle].join(" ");
    const cumulative = /\bcumulative\b/i.test(title);
    const groups = groupSeries(series);
    for (const group of groups) {
      const points = realPoints(group, cumulative);
      if (!points) continue;
      const { actual, planned } = points;
      const latest = actual.at(-1);
      const target = planned.at(-1);
      if (!latest && !target) continue;
      // One planned value alone is not a story worth a chart.
      if (!latest && planned.length < 2) continue;
      const shown = latest ?? target!;
      const fullLabel = figure.title.replace(/\s+/g, " ").trim();
      const titleLabel = figureLabel(fullLabel || group.name);
      const named = groups.filter((entry) => entry.name).length > 1;
      const label = !named
        ? titleLabel
        : group.name.split(" ").length <= 3 && fullLabel
          ? `${titleLabel}: ${group.name.toLowerCase()}`
          : figureLabel(group.name);
      if (!label) continue;
      const unit = figureUnit(
        [
          fullLabel,
          figure.subtitle,
          ...(named ? [group.name] : series.map((entry) => entry.name)),
        ],
        result.narrative,
        [...actual, ...planned].map((point) => point.value),
      );
      const highlight: ResultHighlight = {
        kind: "figure",
        label,
        fullLabel: named ? `${fullLabel} – ${group.name}` : fullLabel,
        percent:
          group.percent ||
          percentWords.test(named ? group.name : fullLabel) ||
          /^percentage$/i.test(figure.subtitle.trim()),
        ...unit,
        ...(lowerIsBetter(result.title, [
          label,
          figureLabel(fullLabel.split(" – ")[0] || group.name),
          ...(named ? [group.name] : []),
        ])
          ? { lowerIsBetter: true as const }
          : {}),
        cumulative,
        value: shown.value,
        year: shown.year,
        valueType: latest ? "actual" : "planned",
        ...(target && (!latest || target.year > latest.year) ? { target } : {}),
        actual,
        planned,
      };
      // A figure without a scale is never shown (E6): the statement of the
      // result takes its place.
      if (!figureHasScale(highlight)) continue;
      return highlight;
    }
  }
  return undefined;
}

/** False for a count with a fraction and no scale, e.g. "2.1 People
 * engaged" where the budget means 2.1 million: the number would be wrong
 * as shown. Applied when the highlight is made, so no view shows it. */
function figureHasScale(
  highlight: Extract<ResultHighlight, { kind: "figure" }>,
) {
  const fraction = [highlight.value, highlight.target?.value ?? 0].some(
    (value) => !Number.isInteger(value),
  );
  return !(
    fraction &&
    !highlight.percent &&
    !highlight.scale &&
    !highlight.currency
  );
}

/** The shared figure rule (E6): a figure reads as "number + unit" on its
 * own, so it can lead a tile or a featured card. Not so when the label is
 * only the name of one series of a split figure, e.g. "100 Fifth Committee
 * of the General Assembly" (the per cent of satisfied delegates of that
 * committee). Figures that fail only this test still show on result cards
 * and panels, where the full label is near. */
export function figureHasUnit(highlight: ResultHighlight | undefined) {
  if (highlight?.kind !== "figure" || !figureHasScale(highlight)) return false;
  const series = highlight.fullLabel.split(" – ").slice(1).join(" – ");
  return (
    !series ||
    highlight.label.includes(": ") ||
    /^(?:the )?(?:total )?(?:number|percentage|proportion|share) of\b/i.test(
      series,
    )
  );
}

/** An achieved result with a figure that passes the shared rule. Moved
 * from n7-zoom/model.ts with the same meaning. */
export function hasUnitFigure(result: {
  kind?: string;
  highlight?: ResultHighlight;
}) {
  return result.kind === "performance" && figureHasUnit(result.highlight);
}

const figureNumber = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});
const figureCompact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** A figure value with its unit: "45%", "2.1 million", "$43.9 million",
 * "1,204", "1.6M" (same numbers as look/format.ts formatValue). */
export function figureValueText(
  figure: { percent: boolean; scale?: FigureScale; currency?: "USD" },
  value: number,
  /** Use the compact form ("1.1M") for this value too, so that numbers
   * shown together share one format. Default: from one million on. */
  compact = Math.abs(value) >= 1_000_000,
) {
  const number =
    !figure.percent && !figure.scale && compact
      ? figureCompact.format(value)
      : figureNumber.format(value);
  if (figure.percent) return `${number}%`;
  const scaled = figure.scale ? `${number} ${figure.scale}` : number;
  return figure.currency ? `$${scaled}` : scaled;
}

const emptyValue = /^[\s–—-]*$/;
const numberOnly = /^[\d\s,.%+–—-]+$/;
const stopWords = new Set(
  "the and for with from that this into their have were been which other through more than its are was all per".split(
    " ",
  ),
);

function words(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .match(/[a-z0-9]+/g)
      ?.filter((word) => word.length > 2 && !stopWords.has(word)) ?? []
  );
}

/** True when the text says little that the title does not already say. */
function repeatsTitle(text: string, title: string) {
  const titleWords = new Set(words(title).map((word) => word.slice(0, 6)));
  const textWords = words(text);
  if (textWords.length < 3) return true;
  const fresh = textWords.filter((word) => !titleWords.has(word.slice(0, 6)));
  return fresh.length < 3 || fresh.length / textWords.length < 0.25;
}

function statementHighlight(
  result: BudgetResult,
  kind: "performance" | "planned",
  edition: number,
): ResultHighlight | undefined {
  const usable = result.measures
    .map((measure) => ({
      ...measure,
      value: measure.value
        .split("\n")
        .map((line) => line.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .join("\n"),
    }))
    .filter(
      ({ value, type }) =>
        (type === "actual" || type === "planned") &&
        !emptyValue.test(value) &&
        !numberOnly.test(value) &&
        value.length >= 12 &&
        !repeatsTitle(value, result.title),
    );
  const latestActual = usable
    .filter(
      (measure) => measure.type === "actual" && measure.year <= edition - 2,
    )
    .toSorted((a, b) => b.year - a.year)[0];
  const plannedTarget = usable.find(
    (measure) => measure.type === "planned" && measure.year === edition,
  );
  // One model (D3): the reported year's actual text first, for planned
  // results too; the budget-year target only when no such actual exists.
  const reported =
    latestActual?.year === edition - 2 ? latestActual : undefined;
  const chosen =
    kind === "planned"
      ? (reported ?? plannedTarget ?? latestActual)
      : latestActual;
  if (!chosen) return undefined;
  return {
    kind: "statement",
    year: chosen.year,
    type: chosen.type as "actual" | "planned",
    text: chosen.value,
    ...(chosen.type === "actual" && plannedTarget
      ? { target: { year: plannedTarget.year, text: plannedTarget.value } }
      : {}),
  };
}

const lowerWords =
  /^(?:reduc|decreas|lower|fewer|less\b|shorter)|\b(?:less than|fewer than|shorter than|below|dropout|mortality|backlog|vacancy rate|time taken|average time|delays?|waiting time|incidents?|outbreaks?|not|no|pending|unprocessed|unresolved|errors?|requiring (?:rectification|correction))\b|<\s*\d/i;
const lowerVerb =
  /^(?:reduc\w*|decreas\w*|lower\w*|fewer|less)\s+(?:in\s+|of\s+)?/i;
const countWords = /\b(?:the|a|an|verified|total|number|of)\b/gi;

function keyWords(text: string) {
  return text
    .toLowerCase()
    .replace(countWords, " ")
    .split(/\W+/)
    .filter(Boolean);
}

/** Lower values are better. The figure label or series name says so
 * ("… of less than 36 months", "dropout rate", "Wi-Fi incidents", "cases
 * not assigned", "pending volumes"), or the
 * result title says "Reduced/Fewer X" and the figure counts that same X
 * ("Decrease in the verified number of children in detention" with
 * "Verified number of children in detention"). A title alone is no sign:
 * "Reduced HFC consumption" counts countries that implement the Kigali
 * Amendment, where more is better. Falling targets are no sign either:
 * most fall with the budget. */
export function lowerIsBetter(title: string, labels: string[]) {
  if (labels.some((label) => lowerWords.test(label.trim()))) return true;
  const verb = title.trim().match(lowerVerb);
  if (!verb) return false;
  const object = keyWords(title.trim().slice(verb[0].length)).slice(0, 2);
  return (
    object.length > 0 &&
    labels.some((label) =>
      keyWords(label).slice(0, 2).join(" ").startsWith(object.join(" ")),
    )
  );
}

/** The budget-year target is below the reported value although higher
 * is better (F3): e.g. "2025: 1,438 · target 2027: 363". The card then
 * shows only the reported value; the panel shows both with a note. */
export function targetBelowValue(highlight: ResultHighlight | undefined) {
  if (highlight?.kind !== "figure" || highlight.lowerIsBetter) return false;
  const latest = highlight.actual.at(-1);
  return (
    !!latest && !!highlight.target && highlight.target.value < latest.value
  );
}

/** A figure that went the wrong way: the latest actual value is worse than
 * the one before (below it, or above it when lower is better). Shared rule
 * for "featured" and "lead" picks. */
export function declined(highlight: ResultHighlight | undefined) {
  if (highlight?.kind !== "figure" || highlight.actual.length < 2) return false;
  const points = highlight.actual.toSorted((a, b) => a.year - b.year);
  const last = points.at(-1)!.value;
  const before = points.at(-2)!.value;
  return highlight.lowerIsBetter ? last > before : last < before;
}

const namesYear = (year: number) =>
  new RegExp(`\\b(?:in|by|during|for|of|at the end of|as at) ${year}\\b`, "i");

/** Evidence that the result was achieved in the reported year (edition − 2),
 * or undefined: then the result is new for the budget year. */
export function resultAchievement(
  result: BudgetResult,
  kind: "performance" | "planned",
  edition: number,
): ResultAchievement | undefined {
  const year = edition - 2;
  for (const figure of result.figures) {
    const series = figureTimeSeries(figure, year);
    if (!series) continue;
    const cumulative = /\bcumulative\b/i.test(
      [figure.title, figure.subtitle].join(" "),
    );
    for (const group of groupSeries(series)) {
      const points = realPoints(group, cumulative);
      if (points?.actual.some((point) => point.year === year))
        return { year, source: "figure" };
    }
  }
  if (
    result.measures.some(
      (measure) =>
        measure.type === "actual" &&
        measure.year === year &&
        !emptyValue.test(measure.value),
    )
  )
    return { year, source: "measure" };
  if (kind === "performance" || namesYear(year).test(result.narrative))
    return { year, source: "narrative" };
  return undefined;
}

export function resultHighlight(
  result: BudgetResult,
  kind: "performance" | "planned",
  edition: number,
): ResultHighlight | undefined {
  return (
    figureHighlight(result, edition - 2) ??
    statementHighlight(result, kind, edition)
  );
}
