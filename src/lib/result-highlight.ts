import type { BudgetPartKind, BudgetResult } from "./programme-budget";
import {
  figureTimeSeries,
  printedActualIn,
  twoAxes,
  type TimeSeries,
} from "./budget-time-series";

export type HighlightPoint = {
  year: number;
  period: string;
  value: number;
  /** Decimals the chart prints for this value. */
  decimals?: number;
};

export type FigureScale = "thousand" | "million" | "billion";
export type FigureQualifier = "cumulative";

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
      /** Decimals the budget prints for this figure (A16, F5, R7): from
       * the chart's printed values (printedDecimals). */
      digits: number;
      /** Lower values are better (e.g. "dropout rate", "birth intervals of
       * less than 36 months"): see lowerIsBetter(). */
      lowerIsBetter?: true;
      cumulative: boolean;
      /** The measure word after the number, from the printed unit line,
       * subtitle or title (§3.5): "hectares", "metric tons", "days". Not
       * for percentages and money (see `percent`, `currency`). */
      measure?: string;
      /** A small note to the number (§3.5): "cumulative" for a running
       * total. Not in the label. */
      qualifier?: FigureQualifier;
      /** Latest actual value, or the latest target when no actual exists. */
      value: number;
      year: number;
      valueType: "actual" | "planned";
      /** Planned value of the last planned year, when there is one. */
      target?: HighlightPoint;
      actual: HighlightPoint[];
      planned: HighlightPoint[];
      /** The printed figure the values come from ("Figure 30.VIII"). */
      source: string;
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
      /** The printed table the text comes from ("Table 17.4"). */
      source: string;
      /** In a table with several data rows: the row of `text` and the
       * cells of the same year in the other rows, each kept apart (B3). */
      row?: number;
      otherRows?: { row: number; text: string }[];
    };

/** Why a result counts as achieved in the reported year (2025), owner
 * decision D1: the budget prints a 2025 actual for it. `source`: a
 * non-empty 2025 actual point of one of its charts ("figure"), a
 * non-empty 2025 actual row of one of its tables ("measure"), or, for a
 * result printed under "Programme performance in 2025" (with or without
 * "and target for 2027"), its 2025 narrative ("narrative"). `format`: the printed part of the budget the
 * result stands in, so a card can say what the 2025 value is (a result of
 * the "Proposed programme plan for 2027" with a 2025 actual: the value is
 * a performance measure, its text is the plan). */
export type ResultAchievement = {
  year: number;
  source: "figure" | "measure" | "narrative";
  format: BudgetPartKind | "unknown";
};

const statusWords = /\b(?:actuals?|planned|targets?)\b/gi;
const genericNames = /^(?:column\s*\d*|x|#ref!|)$/i;

/** "Number of expected Wi-Fi incidents (planned)" and "Number of Wi-Fi
 * incidents (actual)" are one measure: the status words and "expected" go,
 * so both series fall into one group (A12). */
function baseName(name: string) {
  return stripFootnoteMarkers(name)
    .replace(/\(\s*(?:actuals?|planned|targets?)\s*\)/gi, "")
    .replace(statusWords, "")
    .replace(/\bexpected\s+/gi, "")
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
  // "$754,200 in 2025" for the value 754,199.51 (Fig. 2.VIII, A5).
  for (const match of narrative.matchAll(
    // The whole number: no backtracking into "$7.53 million" (7.5) or
    // "$75 million" (7) before the scale word; a full stop after the
    // number ends the sentence ("… of $754,200.").
    /\$\s?(\d[\d,]*(?:\.\d+)?)(?![\d,]|\.\d)(?!\s*(?:thousand|million|billion))/gi,
  )) {
    const stated = Number(match[1].replace(/,/g, ""));
    if ([...shown].some((value) => sameNumber(stated, value)))
      return { currency: "USD" };
  }
  return {};
}

/** The unit of a printed unit line: "(Millions)" → million,
 * "(Millions of United States dollars)" → million and USD, "(United
 * States dollars)" → USD. Undefined for a line without scale or currency
 * ("(Percentage)", "(Number of days …)"; percent is read separately). */
export function printedUnit(
  line: string,
  /** The chart values: a scale applies only to values given in it. The
   * chart data of Fig. 28.VIII holds 37,701,619 under "(Millions)": the
   * axis formats whole numbers in millions. */
  values: readonly number[] = [],
): { scale?: FigureScale; currency?: "USD" } | undefined {
  const word = line.match(scaleWord);
  const currency = dollarWords.test(line) ? { currency: "USD" as const } : {};
  if (word && values.every((value) => Math.abs(value) < 1_000_000))
    return { scale: scaleOf(word[1]), ...currency };
  return currency.currency ? currency : undefined;
}

/** A number in the text and a chart value agree: equal, or within 0.1 %
 * for values from 1,000 on ("$754,200" for 754,199.51, "more than 95,000"
 * for 95,026). */
function sameNumber(stated: number, value: number) {
  return (
    stated === value ||
    // The budget prints 82.1 as "82 per cent" in the text (Fig. 29B.VI).
    (!Number.isInteger(value) &&
      (stated === Math.round(value) ||
        stated === figureDisplayNumber(value))) ||
    (Math.abs(value) >= 1000 &&
      Math.abs(stated - value) / Math.abs(value) <= 0.001)
  );
}

// Not "one": it is mostly a pronoun or "one of".
const numberWords: Record<string, number> = {
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
};

const unitLineAxisUnclear = new Set(["Figure 15.IV", "Figure 23.IV"]);

/** The largest ratio between the highest values of two series that the
 * result panel still draws on one scale (figureSeriesHighlights). */
const maxScaleRatio = 10;

type StatedNumber = { value: number; scale?: FigureScale };

/** The numbers a narrative states, in digits or words ("eight
 * complaints"), with the scale word after them ("2.8 billion").
 * Paragraph numbers at the start of a line ("2.36", "5.III.12") are not
 * numbers. */
function statedNumbers(text: string): StatedNumber[] {
  const narrative = text.replace(/^\d+(?:\.[IVXLC]+)*\.\d+\s/gm, "");
  const numbers: StatedNumber[] = [
    ...narrative.matchAll(
      /(?<![\w.])(\d[\d,]*(?:\.\d+)?)(?![.\w]*[A-Za-z])(?:\s*(thousand|million|billion)\b)?/gi,
    ),
  ].map((match) => ({
    value: Number(match[1].replace(/,+$/, "").replace(/,/g, "")),
    ...(match[2] ? { scale: scaleOf(match[2]) } : {}),
  }));
  // Not "two-dimensional".
  for (const match of narrative.matchAll(/\b([a-z]+)\b(?!-)/gi)) {
    const value = numberWords[match[1].toLowerCase()];
    if (value) numbers.push({ value });
  }
  return numbers.filter((number) => Number.isFinite(number.value));
}

/** A stated number and a chart value agree only on the same scale (R4):
 * "2.8 billion" (15.42, people in the world) is not the chart's 2.76
 * million. */
function statesValue(
  number: StatedNumber,
  value: number,
  scale: FigureScale | undefined,
) {
  return number.scale === scale && sameNumber(number.value, value);
}

/** Numbers the narrative gives as a percentage: "93 per cent", "93%". */
function statedPercents(narrative: string) {
  return [...narrative.matchAll(/(\d[\d,]*(?:\.\d+)?)\s*(?:per cent|%)/gi)].map(
    (match) => Number(match[1].replace(/,/g, "")),
  );
}

/** Footnote letters that the extraction glued to the word before them
 * (A15, F4), in figure titles, series names and table cells. The printed
 * PDF has a superscript "a" or "b" there ("host State authorities^a",
 * "session reporting^a" in Table 31.III.4). Two forms:
 * - a letter after a comma, "adequate housing,a land" (Fig. 15.IV);
 *   normal text has a space after a comma;
 * - "a" or "b" after a word with a noun or "-ing" ending ("-ity", "-sis",
 *   "-ies", "-ces", "-ance", "-ence", "-ion(s)", "-ness", "-als", "-nel", "-mme",
 *   "-ing", "-ers", "-tem", "-ent(s)"). No English word has this form.
 * tests/result-highlight-ppb.test.mjs runs both rules over all text of
 * data/ppb-2027.json (narratives, titles, cells, figures, series) and
 * checks that they match exactly the 15 glued letters found there; the
 * rule does not touch "Malta", "versa", "Meta", "data" or "agenda". */
const gluedFootnote =
  /\b([A-Za-z]{2,}(?:ity|sis|ies|ces|ance|ence|ions?|ness|tion|als|nel|mme|ing|ers|tem|ents?))[ab]\b/g;

export function stripFootnoteMarkers(text: string) {
  return text.replace(/,[a-z](?=\s)/g, ",").replace(gluedFootnote, "$1");
}

/** Single-word series names that are proper nouns (duty stations). */
const properSeriesNames = /^(?:Geneva|Nairobi|Vienna)$/;

/** A series name inside a label ("…: session adoption"). Sentence-case
 * names lose the capital of their first word; other names keep the case
 * of the budget, so proper nouns stay ("New York", "Geneva", "Member
 * States", "Board of Auditors"; A15). */
function seriesWords(series: string) {
  // "…: number of fellows" → "…: fellows" (§3.5).
  const name =
    series.replace(/^(?:the )?(?:total )?number of\s+/i, "") || series;
  const words = name.split(" ");
  const sentenceCase =
    /^[A-Z][a-z]/.test(words[0]) &&
    words.slice(1).every((word) => !/^[A-Z]/.test(word)) &&
    !properSeriesNames.test(name);
  return sentenceCase ? name[0].toLowerCase() + name.slice(1) : name;
}

/** A series that sums the others ("Global" next to four duty stations). */
const aggregateSeries = /^global$/i;

/** Notes in brackets that are not part of the name of the measure, in any
 * place of a title (§3.5): "(cumulative)", "(annual)", "(annual, rounded
 * to the nearest 1,000)", "(as a proportion of all partners)", and a unit
 * after a dash, "– (Hectares)", "– (Percentage)". The card shows the
 * cumulative/annual note as `qualifier` and the unit as `measure`. */
const bracketNote =
  /\s*\((?:cumulative|annual|biennial|as a proportion of)\b[^)]*\)|\s+[–—-]\s+\([^()]{1,40}\)/gi;

/** Measure words that the card prints after the number (§3.5), in the
 * form of the budget's unit lines and titles. Singular forms map to the
 * plural that the card prints. */
const measureWords: Record<string, string> = {
  hectares: "hectares",
  hectare: "hectares",
  "metric tons": "metric tons",
  tons: "tons",
  tonnes: "tonnes",
  days: "days",
  hours: "hours",
  weeks: "weeks",
  months: "months",
  kilometres: "kilometres",
};
const measureAlternatives = Object.keys(measureWords)
  .sort((a, b) => b.length - a.length)
  .join("|");
/** A unit line or subtitle that is only a measure word: "(Hectares)",
 * "Hectares". */
const measureLine = new RegExp(
  `^\\(?\\s*(${measureAlternatives})\\s*\\)?$`,
  "i",
);
/** A unit line that counts a measure: "(Number of days for case to be
 * created after report was made)". */
const measureCountLine = new RegExp(
  `^\\(?\\s*number of (${measureAlternatives})\\b`,
  "i",
);
/** A label that starts with the measure: "Metric tons of mercury …". */
const measureLead = new RegExp(`^(${measureAlternatives}) of\\s+`, "i");
/** A label that ends with the measure: "Average time taken in days". */
const measureTail = new RegExp(`\\s+in (${measureAlternatives})$`, "i");

/** The measure word of a figure and its label without that word (§3.5):
 * "Metric tons of mercury … avoided" → "metric tons", "Mercury … avoided";
 * unit line "(Hectares)" → "hectares"; "Average time taken in days" →
 * "days", "Average time taken". Text units that name no measure word
 * ("(Number of operational tasks)", "(Total annual number)") give none. */
export function figureMeasure(
  label: string,
  unitLine: string,
  subtitle: string,
): { label: string; measure?: string } {
  const lead = label.match(measureLead);
  if (lead) {
    const rest = label.slice(lead[0].length);
    return {
      label: rest[0].toUpperCase() + rest.slice(1),
      measure: measureWords[lead[1].toLowerCase()],
    };
  }
  // "Capacity (number of participants)" → "Capacity", "participants".
  const counted = label.match(/\s*\(number of ([a-z]+)\)$/i);
  if (counted)
    return {
      label: label.slice(0, counted.index),
      measure: counted[1].toLowerCase(),
    };
  const tail = label.match(measureTail);
  if (tail)
    return {
      label: label.slice(0, tail.index),
      measure: measureWords[tail[1].toLowerCase()],
    };
  for (const line of [unitLine.trim(), subtitle.trim()]) {
    const word = line.match(measureLine) ?? line.match(measureCountLine);
    if (word) return { label, measure: measureWords[word[1].toLowerCase()] };
  }
  return { label };
}

/** "Cumulative" at the start of a count label, not of a rate. */
const leadingCumulative = /^cumulative\s+(?!.*\brate\b)(\w)/i;

/** "cumulative" (§3.5): from "(cumulative)" in the title or the
 * subtitle; no note for a percentage, and none when the label says it already ("Cumulative dropout
 * rate …"). Annual figures get no note: the value is for the year shown
 * (coordinator, 15 Dec 2026). */
export function figureQualifier(
  title: string,
  subtitle: string,
  label: string,
  /** A percentage is a share, not a running total: no note. */
  percent = false,
): FigureQualifier | undefined {
  if (percent || /^cumulative\b/i.test(label)) return undefined;
  return /\bcumulative\b/i.test(`${title} ${subtitle}`)
    ? "cumulative"
    : undefined;
}

/** "number of pillars constructed (cumulative)" → "Pillars constructed". */
export function figureLabel(title: string) {
  let label = stripFootnoteMarkers(title).replace(/\s+/g, " ").trim();
  while (trailingNote.test(label)) label = label.replace(trailingNote, "");
  label = label.replace(bracketNote, "").trim();
  // A title that joins two measures keeps the first one.
  label = label.split(
    /\s+and (?=(?:the )?(?:total )?(?:number|percentage|proportion) of\b)/i,
  )[0];
  label = label
    .replace(scaleNote, "")
    .replace(scaleLead, "")
    .replace(
      // "No. of" is the axis-title form of "number of" (Fig. 12.V).
      /^(?:the )?(?:total )?(?:number|no\.|percentage|proportion|share) of\s+/i,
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
  /** The data's own name (grouping key; "" for "Column1", "X"). */
  key: string;
  percent: boolean;
  actual: HighlightPoint[];
  planned: HighlightPoint[];
};

function groupSeries(series: TimeSeries[]) {
  const groups = new Map<string, Group>();
  for (const entry of series) {
    // Shown: the printed legend name; grouped: by the data's own name, so
    // series whose names the legend does not print stay apart (A13).
    const name = baseName(entry.name);
    const own = baseName(entry.dataName ?? entry.name);
    // A generic data name ("Column1", "X") says nothing: then the printed
    // name keeps the series apart (N3: Fig. 3.III.IV, two axis titles
    // over "Column1" and "Column2").
    const key = !genericNames.test(own)
      ? own.toLowerCase()
      : genericNames.test(name)
        ? ""
        : name.toLowerCase();
    const group = groups.get(key) ?? {
      name: genericNames.test(name) ? "" : name,
      key,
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
        ...(point.decimals !== undefined ? { decimals: point.decimals } : {}),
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

/** True when a figure highlight shows every series of its printed figure
 * (the figure has one series group): the result panel then draws that
 * figure once, as the highlight chart, and not again in the budget
 * details below it. */
export function highlightCoversFigure(
  highlight: ResultHighlight,
  figure: BudgetResult["figures"][number],
  reportedThrough: number,
) {
  if (highlight.kind !== "figure" || highlight.source !== figure.label)
    return false;
  const series = figureTimeSeries(figure, reportedThrough, 1);
  return !!series && groupSeries(series).length === 1;
}

/** The highlight of one series group of a printed figure, from its
 * points (`points`: the group's real points, realPoints): label, unit,
 * measure word, qualifier and direction, as the key figure of a card
 * reads them. The label is "" when neither the title nor the series names
 * a measure. Undefined without a point. No choice and no skip rule here:
 * figureHighlight picks the key figure, figureSeriesHighlights draws every
 * group in the panel. */
function groupHighlight(
  result: BudgetResult,
  figure: BudgetResult["figures"][number],
  series: TimeSeries[],
  groups: Group[],
  group: Group,
  points: { actual: HighlightPoint[]; planned: HighlightPoint[] },
): FigureHighlight | undefined {
  const { actual, planned } = points;
  const latest = actual.at(-1);
  const target = planned.at(-1);
  const shown = latest ?? target;
  if (!shown) return undefined;
  const title = [figure.title, figure.subtitle].join(" ");
  const cumulative = /\bcumulative\b/i.test(title);
  const fullLabel = stripFootnoteMarkers(figure.title)
    .replace(/\s+/g, " ")
    .trim();
  const titleLabel = figureLabel(fullLabel || group.name);
  const named = groups.filter((entry) => entry.name).length > 1;
  const seriesLabel = seriesWords(group.name);
  const label = !named
    ? titleLabel
    : !group.name
      ? // A series the legend does not name (Fig. 8.I.IV): say so, not
        // "Judges attending …: " with nothing after the colon.
        `${titleLabel} (a series without a name in the budget)`
      : group.name.split(" ").length <= 3 && fullLabel
        ? // "Views: number of views" → "Views", not "Views: views".
          seriesLabel.toLowerCase() === titleLabel.toLowerCase()
          ? titleLabel
          : `${titleLabel}: ${seriesLabel}`
        : figureLabel(group.name);
  const values = [...actual, ...planned].map((point) => point.value);
  const measured = figureMeasure(
    // "Cumulative impressions generated …" → "Impressions generated …"
    // with the note "cumulative"; not "Cumulative dropout rate".
    label.replace(leadingCumulative, (_, first: string) => first.toUpperCase()),
    figure.unit ?? "",
    figure.subtitle,
  );
  // The printed unit line first ("(Millions)", "(Percentage)", "(United
  // States dollars)"; A5): it is the budget's own unit.
  const unitLine = figure.unit ?? "";
  const lineUnit = printedUnit(unitLine, values);
  const unit =
    lineUnit ??
    figureUnit(
      [
        fullLabel,
        figure.subtitle,
        ...(named ? [group.name] : series.map((entry) => entry.name)),
      ],
      result.narrative,
      values,
    );
  const percent =
    group.percent ||
    percentWords.test(named ? group.name : fullLabel) ||
    // "percentage of … entities adopting …" split into series "Adoption
    // by Secretariat entities" and "… non-Secretariat …" (A5); not a
    // title that also counts ("percentage of … and number of
    // convictions").
    (named &&
      /^(?:the )?percentage of\b/i.test(fullLabel) &&
      !/\bnumber\b/i.test(fullLabel) &&
      !/\bnumber\b/i.test(group.name)) ||
    /^percentage$/i.test(figure.subtitle.trim()) ||
    /^\(percentage\b/i.test(unitLine.trim()) ||
    statesPercent(fullLabel, shown.value, statedPercents(result.narrative));
  // "Percentage who accessed …" with "82%": the % says it already. Not
  // before "who", "that", "of": the label would lose its subject ("Who
  // accessed preventive health services").
  if (
    percent &&
    /^percentage\s+(?!(?:who|that|which|of)\b)\w/i.test(measured.label)
  ) {
    const rest = measured.label.replace(/^percentage\s+/i, "");
    measured.label = rest[0].toUpperCase() + rest.slice(1);
  }
  const qualifier = figureQualifier(
    fullLabel,
    figure.subtitle,
    measured.label,
    percent,
  );
  return {
    kind: "figure",
    label: label ? measured.label : "",
    fullLabel: named ? `${fullLabel} – ${group.name}` : fullLabel,
    percent,
    ...(measured.measure && !percent && !unit.currency
      ? { measure: measured.measure }
      : {}),
    ...(qualifier ? { qualifier } : {}),
    ...unit,
    ...(lowerIsBetterFigures.has(figure.label) ||
    lowerIsBetter(result.title, [
      label,
      figureLabel(fullLabel.split(" – ")[0] || group.name),
      ...(named ? [group.name] : []),
    ])
      ? { lowerIsBetter: true as const }
      : {}),
    digits: printedDecimals([...actual, ...planned]),
    cumulative,
    value: shown.value,
    year: shown.year,
    valueType: latest ? "actual" : "planned",
    ...(target && (!latest || target.year > latest.year) ? { target } : {}),
    actual,
    planned,
    source: figure.label,
  };
}

function figureHighlight(
  result: BudgetResult,
  reportedThrough: number,
): ResultHighlight | undefined {
  const stated = statedNumbers(result.narrative);
  for (const figure of result.figures) {
    // One unit line over a chart with two value axes: the page does not
    // say which axis it belongs to (R4, reviewed by eye). Fig. 15.IV and
    // 23.IV print "(Millions)" over "Land tenure" (left axis, 364–460) and
    // "Basic services" (right axis, 2.2–3.46), and the narrative states
    // neither series (nor the chart in the Word file, whose two axes have
    // no unit; checked 21 Dec 2026). No card fact from these figures:
    // "444 million" and "2.76 million" would both be guesses. The panel
    // draws each series without a unit, with a note on the unit line
    // (figureSeriesHighlights).
    if (unitLineAxisUnclear.has(figure.label)) continue;
    const series = figureTimeSeries(figure, reportedThrough, 1);
    if (!series) continue;
    const title = [figure.title, figure.subtitle].join(" ");
    const cumulative = /\bcumulative\b/i.test(title);
    const groups = groupSeries(series);
    const candidates: { highlight: FigureHighlight; rank: number[] }[] = [];
    for (const group of groups) {
      const points = realPoints(group, cumulative);
      if (!points) continue;
      const { actual, planned } = points;
      const latest = actual.at(-1);
      const target = planned.at(-1);
      if (!latest && !target) continue;
      // Several series and the legend prints no name for this one: the
      // page cannot say what it counts (A13; JIU Fig. 31.II.II holds a
      // count and a percentage, both without a printed name).
      if (!group.name && groups.filter((entry) => entry.key).length > 1)
        continue;
      // One planned value alone is not a story worth a chart.
      if (!latest && planned.length < 2) continue;
      const highlight = groupHighlight(
        result,
        figure,
        series,
        groups,
        group,
        points,
      );
      if (!highlight?.label) continue;
      // A figure without a scale is never shown (E6): the statement of the
      // result takes its place.
      if (!figureHasScale(highlight)) continue;
      // How many of the group's reported-year values (actual and planned)
      // the narrative states: "global timely issuance being 93 per cent in
      // 2025", "more than 95,000 views … the planned target of 57,000
      // views", "received eight complaints".
      const reported = [...actual, ...planned]
        .filter((point) => point.year === reportedThrough)
        .map((point) => point.value);
      const score = reported.filter((value) =>
        stated.some((number) => statesValue(number, value, highlight.scale)),
      ).length;
      candidates.push({
        highlight,
        rank: [
          // A series with a reported-year value before a target-only one.
          latest?.year === reportedThrough ? 1 : 0,
          score,
          aggregateSeries.test(group.name) ? 1 : 0,
        ],
      });
    }
    // The series that the narrative reports (A12), else the first one.
    const best = candidates.reduce<(typeof candidates)[number] | undefined>(
      (chosen, entry) => {
        if (!chosen) return entry;
        const order = entry.rank.findIndex(
          (value, index) => value !== chosen.rank[index],
        );
        return order >= 0 && entry.rank[order] > chosen.rank[order]
          ? entry
          : chosen;
      },
      undefined,
    );
    if (best) return largerScale(best.highlight);
  }
  return undefined;
}

type FigureHighlight = Extract<ResultHighlight, { kind: "figure" }>;

const nextScale: Partial<Record<FigureScale, FigureScale>> = {
  thousand: "million",
  million: "billion",
};

/** Values of 1,000 and more in a scale move to the next scale (§3.5):
 * "22,239 million" dollars (Fig. 10.II) reads "$22.2 billion". All values
 * of the figure move together, so the chart and the caption agree; one
 * decimal at least, as the budget prints its billions. */
function largerScale(highlight: FigureHighlight): FigureHighlight {
  const next = highlight.scale && nextScale[highlight.scale];
  const values = [...highlight.actual, ...highlight.planned];
  if (!next || !values.every((point) => Math.abs(point.value) >= 1000))
    return highlight;
  const point = (entry: HighlightPoint): HighlightPoint => ({
    ...entry,
    value: entry.value / 1000,
    decimals: Math.max(1, (entry.decimals ?? 0) - 3),
  });
  return {
    ...highlight,
    scale: next,
    digits: Math.max(1, highlight.digits - 3),
    value: highlight.value / 1000,
    actual: highlight.actual.map(point),
    planned: highlight.planned.map(point),
    ...(highlight.target ? { target: point(highlight.target) } : {}),
  };
}

/** The narrative gives the shown value as a percentage ("global timely
 * issuance being 93 per cent in 2025") for a figure whose printed unit
 * line "(Percentage)" the data lacks (A5). Not for titles that count
 * ("number of …"). */
function statesPercent(title: string, value: number, percents: number[]) {
  return (
    !/^(?:the )?(?:total )?number of\b/i.test(title) && percents.includes(value)
  );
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

/** Figures whose printed data labels have no decimals or two (A16, F5,
 * R4). From the printed labels of the figures of A/81/6 (PPB review,
 * round 2, r2/allpoints.json; 399 of 401 figures, without Fig. IV of
 * Sect. 3/Add.2 and Fig. 5.III.II, whose values are whole numbers): the
 * most decimals among the labels of each figure, listed where the data
 * holds more decimals than printed or the print has two. All other
 * figures print at most one decimal. */
/** Decimals the chart prints for these points (R7): the most any of them
 * prints ("2.2", "2.56" → 2; "30", "33" → 0). 1 when the chart gives no
 * decimals (values printed in a display unit, e.g. "44.5" for 44,532,212
 * under "(Millions)"). */
export function printedDecimals(points: readonly HighlightPoint[]) {
  const decimals = points.flatMap((point) =>
    point.decimals === undefined ? [] : [point.decimals],
  );
  return decimals.length ? Math.max(...decimals) : 1;
}

const numberFormats = new Map<number, Intl.NumberFormat>();
function figureNumber(digits: number) {
  let format = numberFormats.get(digits);
  if (!format) {
    format = new Intl.NumberFormat("en-US", { maximumFractionDigits: digits });
    numberFormats.set(digits, format);
  }
  return format;
}

/** A figure value as the budget prints it: `digits` decimals at most (the
 * budget prints "98.7" where the chart data holds "98.65"). */
export function figureDisplayNumber(value: number, digits = 1) {
  return Number(figureNumber(digits).format(value).replace(/,/g, ""));
}

/** The value of a point as the page shows it. Comparisons of shown values
 * use it, so the page never says "target lower" for two values that it
 * shows as equal (F1: 26.XIX shows 97.4 and 97.4). */
export function shownValue(
  highlight: { digits: number },
  point: { value: number },
) {
  return figureDisplayNumber(point.value, highlight.digits);
}
const figureCompact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});

const figureCompactLong = new Intl.NumberFormat("en-US", {
  notation: "compact",
  compactDisplay: "long",
  maximumFractionDigits: 1,
});

/** A figure value with its unit: "45%", "2.1 million", "$43.9 million",
 * "1,204", "1.6M", "1.6 million hectares", "7 days" (same numbers as
 * look/format.ts formatValue). With a measure word, the compact form is
 * the long one ("1.6 million hectares", not "1.6M hectares"). */
export function figureValueText(
  figure: {
    percent: boolean;
    scale?: FigureScale;
    currency?: "USD";
    digits?: number;
    measure?: string;
  },
  value: number,
  /** Use the compact form ("1.1M") for this value too, so that numbers
   * shown together share one format. Default: from one million on. */
  compact = Math.abs(value) >= 1_000_000,
  /** False for short chart labels: the number without the measure word. */
  withMeasure = true,
) {
  const measure = withMeasure ? figure.measure : undefined;
  const number =
    !figure.percent && !figure.scale && compact
      ? // With a measure word the long form, also where the word is left
        // out: "1.6 million", as the big number.
        (figure.measure ? figureCompactLong : figureCompact).format(value)
      : figureNumber(figure.digits ?? 1).format(value);
  if (figure.percent) return `${number}%`;
  const scaled = figure.scale ? `${number} ${figure.scale}` : number;
  const text = figure.currency ? `$${scaled}` : scaled;
  return measure ? `${text} ${measure}` : text;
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

/** A table cell with one space between words and one line per row. */
function cleanCell(value: string) {
  return stripFootnoteMarkers(value)
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function statementHighlight(
  result: BudgetResult,
  kind: "performance" | "planned",
  edition: number,
): ResultHighlight | undefined {
  const usable = result.measures
    .map((measure) => ({ ...measure, value: cleanCell(measure.value) }))
    .filter(
      ({ value, type }) =>
        (type === "actual" || type === "planned") &&
        !emptyValue.test(value) &&
        !numberOnly.test(value) &&
        value.length >= 12 &&
        !repeatsTitle(value, result.title),
    );
  const plannedTarget = usable.find(
    (measure) => measure.type === "planned" && measure.year === edition,
  );
  // One model (D3): the reported year's actual text first, for planned
  // results too, even when it repeats the title or is short (A6: the 2025
  // cell "Special Committee … adopted a substantive report (A/80/33) by
  // consensus" repeats the title, and the 2024 cell said the opposite).
  // The budget-year target only when no such actual exists. An earlier
  // year never takes the place of the reported year.
  const reported = result.measures
    .filter(
      (measure) => measure.type === "actual" && measure.year === edition - 2,
    )
    .map((measure) => ({ ...measure, value: cleanCell(measure.value) }))
    .find(({ value }) => !emptyValue.test(value) && !numberOnly.test(value));
  const chosen = reported ?? (kind === "planned" ? plannedTarget : undefined);
  if (!chosen) return undefined;
  // The same year's cells of the other rows of a two-row table: shown as
  // rows of their own, never joined to the chosen one.
  const otherRows =
    chosen.row === undefined
      ? []
      : result.measures
          .filter(
            (measure) =>
              measure.table === chosen.table &&
              measure.year === chosen.year &&
              measure.type === chosen.type &&
              measure.row !== chosen.row,
          )
          .map((measure) => ({
            row: measure.row!,
            text: cleanCell(measure.value),
          }))
          .filter(({ text }) => !emptyValue.test(text));
  return {
    kind: "statement",
    year: chosen.year,
    type: chosen.type as "actual" | "planned",
    text: chosen.value,
    source: chosen.table,
    ...(chosen.row !== undefined ? { row: chosen.row } : {}),
    ...(otherRows.length ? { otherRows } : {}),
    ...(chosen.type === "actual" &&
    plannedTarget &&
    plannedTarget.table === chosen.table &&
    plannedTarget.row === chosen.row
      ? { target: { year: plannedTarget.year, text: plannedTarget.value } }
      : {}),
  };
}

const lowerWords =
  /^(?:reduc|decreas|lower|fewer|less\b|shorter)|\b(?:less than|fewer than|shorter than|below|dropout|mortality|backlog|vacancy rate|time taken|average time|delays?|waiting time|incidents?|outbreaks?|not|no(?!\.)|pending|unprocessed|unresolved|errors?|requiring (?:rectification|correction))\b|<\s*\d/i;

/** Figures where lower is better although no word of the title or series
 * says so (A7; reviewed against the PPB text for all 401 figures, see
 * tests/fixtures/ppb-figure-direction.json). Keys are printed figure
 * numbers with a section number; those are unique in A/81/6 (numbers
 * without one, "Figure II", repeat in the Sect. 3 addenda; the test
 * checks that each key occurs once). */
export const lowerIsBetterFigures = new Set([
  // 30.49: "seven days, which exceeded the planned target of nine days";
  // unit line "(Number of days for case to be created …)".
  "Figure 30.VIII",
  // 29C.40: consolidation of data centres, 102 → target 92.
  "Figure 29C.III",
  // 29E.60: "reduce the number of fixed phone lines by 66 per cent".
  "Figure 29E.II",
  // 29A.64: "no audit recommendations … which met the planned target".
  "Figure 29A.IV",
]);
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
    !!latest &&
    !!highlight.target &&
    shownValue(highlight, highlight.target) < shownValue(highlight, latest)
  );
}

/** A figure that went the wrong way: the latest actual value is worse than
 * the one before (below it, or above it when lower is better). Shared rule
 * for "featured" and "lead" picks. */
export function declined(highlight: ResultHighlight | undefined) {
  if (highlight?.kind !== "figure" || highlight.actual.length < 2) return false;
  const points = highlight.actual.toSorted((a, b) => a.year - b.year);
  const last = shownValue(highlight, points.at(-1)!);
  const before = shownValue(highlight, points.at(-2)!);
  return highlight.lowerIsBetter ? last > before : last < before;
}

/** The printed formats whose narrative reports the reported year itself:
 * "Programme performance in 2025" and "Programme performance in 2025 and
 * target for 2027". */
const performanceFormats: ReadonlySet<string> = new Set([
  "performance",
  "performance_and_target",
  // Section 23 "Responses provided to member States' requests for support
  // in 2025": a 2025 response. The other 11 print a 2025 value as well;
  // para. 23.127 (ECA, energy security) prints text only.
  "response_provided",
]);

/** A printed table value that is not a value: empty, a dash, or "N/A". */
const noValue = /^[\s–—-]*$|^\s*n\/?a\.?\s*$/i;

/** The one rule for "achieved in the reported year" (edition − 2; D1): the
 * result stands in a format that prints a narrative on the reported year
 * (performanceFormats), or the budget prints an actual value for that year
 * in one of its charts or tables ("N/A", "–" and empty are not values).
 * Undefined otherwise: then the result is new for the budget year. The
 * home figures, the results filter, the card status and the programme
 * page all read it (src/lib/result-counts.ts). */
export function resultAchievement(
  result: BudgetResult,
  edition: number,
): ResultAchievement | undefined {
  const year = edition - 2;
  const format = result.part?.kind ?? "unknown";
  if (result.figures.some((figure) => printedActualIn(figure, year)))
    return { year, source: "figure", format };
  if (
    result.measures.some(
      (measure) =>
        measure.type === "actual" &&
        measure.year === year &&
        !noValue.test(measure.value),
    )
  )
    return { year, source: "measure", format };
  if (performanceFormats.has(format)) {
    if (!result.narrative.trim())
      throw new Error(
        `A result in the format ${format} prints no ${year} narrative: ${result.symbol}, ${result.title}`,
      );
    return { year, source: "narrative", format };
  }
  return undefined;
}

const factWords = (text: string) =>
  new Set(words(text).map((word) => word.slice(0, 6)));

/** Section 23 joins several result titles with " – " in one record, with
 * one table or figure per title; the card shows the first title only
 * (describe.ts `resultTitles`). Keep the tables and figures that match the
 * first title best by shared words, so the card never shows the measure of
 * another title (A12: "Improved reporting of air emissions data" showed
 * Fig. 23.XII on SDG indicators; its own measure is Table 23.34). Other
 * records stay as they are. */
export function firstTitleFacts(result: BudgetResult): BudgetResult {
  const titles = result.title.split(" – ");
  const labels = [
    ...result.figures.map((figure) => figure.label),
    ...result.measures.map((measure) => measure.label),
  ];
  if (
    titles.length < 2 ||
    !labels.length ||
    !labels.every((label) => /^(?:Figure|Table) 23\./.test(label))
  )
    return result;
  const titleWords = titles.map(factWords);
  const first = (text: string) => {
    const own = factWords(text);
    const scores = titleWords.map(
      (set) => [...set].filter((word) => own.has(word)).length,
    );
    return scores[0] > 0 && scores[0] === Math.max(...scores);
  };
  const tables = Map.groupBy(result.measures, (measure) => measure.label);
  const keptTables = new Set(
    [...tables].flatMap(([label, cells]) =>
      first(cells.map((cell) => cell.value).join(" ")) ? [label] : [],
    ),
  );
  return {
    ...result,
    figures: result.figures.filter((figure) =>
      first(
        [figure.title, ...figure.series.map((entry) => entry.name)].join(" "),
      ),
    ),
    measures: result.measures.filter((measure) =>
      keptTables.has(measure.label),
    ),
  };
}

/** A figure that a reviewed source note says disagrees with the text
 * (Figure 17.II prints 57 as the 2025 actual, para. 17.29 says 14 per cent
 * against a target of 57, and A/80/6 (Sect. 17), figure 17.III, printed 57
 * as the 2025 plan) is never the key figure: the card would headline a
 * value the budget's own text contradicts. The panel still shows the
 * figure as printed, with the note. */
function withoutDisputedFigures(result: BudgetResult): BudgetResult {
  const disputed = new Set(
    (result.sourceNotes ?? [])
      .filter((note) => note.kind === "source_inconsistency")
      .map((note) => note.figure),
  );
  if (!disputed.size) return result;
  return {
    ...result,
    figures: result.figures.filter((figure) => !disputed.has(figure.label)),
  };
}

export function resultHighlight(
  result: BudgetResult,
  kind: "performance" | "planned",
  edition: number,
): ResultHighlight | undefined {
  const own = withoutDisputedFigures(firstTitleFacts(result));
  return (
    figureHighlight(own, edition - 2) ?? statementHighlight(own, kind, edition)
  );
}

/** Why a printed figure shows as a table in the result panel, not as
 * charts: its categories are not years ("categories"), the printed unit
 * line could belong to either axis (no table: see `unitNote`), a series
 * gives one
 * year twice ("repeated year"), or a point says neither actual nor planned
 * ("unlabelled points"). The table holds every printed value. */
export type FigureTableReason =
  "categories" | "repeated year" | "unlabelled points";

/** One series group of a printed figure, ready for the panel's chart
 * (FigureChart) or, with one point, for a line of words. `name`: the
 * printed legend name; "" for the only series of a figure, and for a
 * series the legend does not name (Fig. 8.I.IV: a "Total" on the second
 * axis). `series`: how
 * many printed series the group joins ("… (actual)" and "… (planned)" are
 * one group). `key`: the group is the result's key figure, which the
 * panel draws at the top. */
export type FigureSeriesEntry = {
  name: string;
  series: number;
  key: boolean;
  highlight: FigureHighlight;
};

export type FigureSeriesView =
  | {
      kind: "series";
      entries: FigureSeriesEntry[];
      /** The top of a shared value scale, when all groups have one unit
       * and one value axis (else each chart has its own scale). */
      domain?: number;
      /** The printed unit line fits either value axis (Fig. 15.IV, 23.IV):
       * each series is drawn without a unit, and this note says so. */
      unitNote?: string;
    }
  | { kind: "table"; reason: FigureTableReason };

/** Every series group of a printed figure as the result panel draws it
 * (E1, E2): one chart per group in the new design, with the same label,
 * unit and point rules as the key figure (groupHighlight, realPoints).
 * A group of placeholder zeros only (realPoints keeps none) keeps its
 * printed values, so no series vanishes. `key`: the result's key figure;
 * its group is marked (the panel does not draw it twice). Throws when the
 * key figure comes from this figure and no group, or a table, matches it:
 * the panel would draw it twice or not at all. */
export function figureSeriesHighlights(
  result: BudgetResult,
  figure: BudgetResult["figures"][number],
  reportedThrough: number,
  key?: ResultHighlight,
): FigureSeriesView {
  const keyHere = key?.kind === "figure" && key.source === figure.label;
  const table = (reason: FigureTableReason): FigureSeriesView => {
    if (keyHere)
      throw new Error(
        `The key figure of "${result.title}" comes from ${figure.label}, which the panel shows as a table (${reason})`,
      );
    return { kind: "table", reason };
  };
  // One unit line for two value axes: no unit on either series (a guess
  // either way), and a note that quotes the line.
  const unclear = unitLineAxisUnclear.has(figure.label);
  const drawn = unclear ? { ...figure, unit: undefined } : figure;
  const unitNote = unclear
    ? `The budget prints one unit line, ${figure.unit}, over a chart that draws these series on two axes, and does not say which series it applies to. The values are shown as printed, without a unit.`
    : undefined;
  const series = figureTimeSeries(figure, reportedThrough, 1);
  if (!series) return table("categories");
  if (
    series.some((entry) =>
      entry.points.some((point) => point.status === "unlabelled"),
    )
  )
    return table("unlabelled points");
  const groups = groupSeries(series);
  const cumulative = /\bcumulative\b/i.test(
    [figure.title, figure.subtitle].join(" "),
  );
  const keyOf = (entry: { name: string; dataName?: string }) => {
    const name = baseName(entry.name);
    const own = baseName(entry.dataName ?? entry.name);
    return !genericNames.test(own)
      ? own.toLowerCase()
      : genericNames.test(name)
        ? ""
        : name.toLowerCase();
  };
  const entries: FigureSeriesEntry[] = [];
  for (const group of groups) {
    const real = realPoints(group, cumulative);
    if (!real) return table("repeated year");
    const points =
      real.actual.length || real.planned.length
        ? real
        : {
            actual: unique(group.actual) ?? [],
            planned: unique(group.planned) ?? [],
          };
    const made = groupHighlight(result, drawn, series, groups, group, points);
    if (!made)
      throw new Error(`${figure.label}: a series group without a point`);
    const highlight = largerScale(made);
    entries.push({
      name: groups.length > 1 ? stripFootnoteMarkers(group.name) : "",
      series: series.filter((entry) => keyOf(entry) === group.key).length,
      key: keyHere && sameFigure(highlight, key),
      highlight,
    });
  }
  if (keyHere && entries.filter((entry) => entry.key).length !== 1)
    throw new Error(
      `The key figure of "${result.title}" matches ${entries.filter((entry) => entry.key).length} groups of ${figure.label}`,
    );
  const unitOf = (entry: FigureSeriesEntry) =>
    [
      entry.highlight.percent,
      entry.highlight.scale,
      entry.highlight.currency,
      entry.highlight.measure,
    ].join("|");
  const top = (entry: FigureSeriesEntry) =>
    Math.max(
      ...[...entry.highlight.actual, ...entry.highlight.planned].map(
        (point) => point.value,
      ),
    );
  const tops = entries.map(top);
  // One scale compares like with like: shares of one whole (percentages),
  // or counts of a similar size. Not 17 fellows beside 370 news stories
  // (Fig. 28.IX): the smaller series would lie flat on the axis.
  const comparable =
    entries.every((entry) => entry.highlight.percent) ||
    Math.max(...tops) <= maxScaleRatio * Math.max(Math.min(...tops), 0);
  const shared =
    entries.length > 1 &&
    !twoAxes(series) &&
    new Set(entries.map(unitOf)).size === 1 &&
    comparable;
  const domain = shared ? Math.max(...tops) : undefined;
  return {
    kind: "series",
    entries,
    ...(domain ? { domain } : {}),
    ...(unitNote ? { unitNote } : {}),
  };
}

/** The same figure values: label and every point. */
function sameFigure(a: FigureHighlight, b: FigureHighlight) {
  const points = (highlight: FigureHighlight) =>
    JSON.stringify([highlight.actual, highlight.planned]);
  return a.label === b.label && points(a) === points(b);
}

/** The cells of a printed table that a key statement shows: the chosen
 * cell, the cells of the same year in the other rows, and the target
 * cell. Empty for a figure or no highlight. */
export function highlightCells(
  highlight: ResultHighlight | undefined,
  measures: BudgetResult["measures"],
): Set<BudgetResult["measures"][number]> {
  if (highlight?.kind !== "statement") return new Set();
  const own = measures.filter((measure) => measure.table === highlight.source);
  const text = (measure: BudgetResult["measures"][number]) =>
    cleanCell(measure.value);
  return new Set(
    own.filter(
      (measure) =>
        (measure.year === highlight.year &&
          measure.type === highlight.type &&
          ((measure.row === highlight.row &&
            text(measure) === highlight.text) ||
            !!highlight.otherRows?.some(
              (other) =>
                other.row === measure.row && other.text === text(measure),
            ))) ||
        (!!highlight.target &&
          measure.type === "planned" &&
          measure.year === highlight.target.year &&
          measure.row === highlight.row &&
          text(measure) === highlight.target.text),
    ),
  );
}

type Measure = BudgetResult["measures"][number];

/** What the result panel shows under "over the years" (E1, E2): each
 * printed figure with the series groups the key figure does not show
 * (a figure whose only group is the key figure is left out), or as a
 * table; then each printed table, whole, that has a value the key
 * statement does not show. Every series shows once; every cell with a
 * value shows below or in the key, the key cells of a table shown below
 * in both (tests/result-panel-formats.test.mjs).
 * Throws when a measure names a table the record does not list. */
export function resultDetailBlocks(
  record: BudgetResult,
  highlight: ResultHighlight | undefined,
  reportedThrough: number,
) {
  type FigureBlock = {
    figure: BudgetResult["figures"][number];
    view: FigureSeriesView;
    /** The groups to draw (the key figure's group left out); none for a
     * table. */
    entries: FigureSeriesEntry[];
  };
  const figures = record.figures.flatMap((figure): FigureBlock[] => {
    const view = figureSeriesHighlights(
      record,
      figure,
      reportedThrough,
      highlight,
    );
    if (view.kind === "table") return [{ figure, view, entries: [] }];
    const entries = view.entries.filter((entry) => !entry.key);
    return entries.length ? [{ figure, view, entries }] : [];
  });
  const shown = highlightCells(highlight, record.measures);
  const blank = (cell: Measure) => /^[\s–—-]*$/.test(cell.value);
  const tables = [...Map.groupBy(record.measures, (measure) => measure.table)]
    .map(([label, cells]: [string, Measure[]]) => {
      const table = record.tables.find((entry) => entry.label === label);
      if (!table)
        throw new Error(
          `No table ${label} in ${record.symbol}: ${record.title}`,
        );
      return { table, cells };
    })
    // A table shows with every printed year, the key year too (owner,
    // 21 Dec 2026: "over the years" without 2025 was a gap), when it says
    // more than the key value: a cell with a value that the key does not
    // show. Else it would only repeat the key, or show blanks ("–").
    .filter(({ cells }) =>
      cells.some((cell) => !shown.has(cell) && !blank(cell)),
    );
  return { figures, tables };
}
