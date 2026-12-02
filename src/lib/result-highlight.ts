import type { BudgetResult } from "./programme-budget";
import { figureTimeSeries, type TimeSeries } from "./budget-time-series";

export type HighlightPoint = { year: number; period: string; value: number };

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

/** "number of pillars constructed (cumulative)" → "Pillars constructed". */
export function figureLabel(title: string) {
  let label = title.replace(/\s+/g, " ").trim();
  while (trailingNote.test(label)) label = label.replace(trailingNote, "");
  // A title that joins two measures keeps the first one.
  label = label.split(
    /\s+and (?=(?:the )?(?:total )?(?:number|percentage|proportion) of\b)/i,
  )[0];
  label = label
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
      return {
        kind: "figure",
        label,
        fullLabel: named ? `${fullLabel} – ${group.name}` : fullLabel,
        percent:
          group.percent ||
          percentWords.test(named ? group.name : fullLabel) ||
          /^percentage$/i.test(figure.subtitle.trim()),
        cumulative,
        value: shown.value,
        year: shown.year,
        valueType: latest ? "actual" : "planned",
        ...(target && (!latest || target.year > latest.year) ? { target } : {}),
        actual,
        planned,
      };
    }
  }
  return undefined;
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
  const chosen =
    kind === "planned" ? (plannedTarget ?? latestActual) : latestActual;
  if (!chosen) return undefined;
  return {
    kind: "statement",
    year: chosen.year,
    type: chosen.type as "actual" | "planned",
    text: chosen.value,
  };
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
