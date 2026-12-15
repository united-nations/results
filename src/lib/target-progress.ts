// The target bar (r10, owner request; reviewed in R1 #9–#11): the 2025
// actual value against the 2025 planned target that the budget's own
// verdict sentence names. Pure (tests load this file directly).
//
// Guards (they keep owner decision D4: the site writes no verdict and
// computes no score of its own):
// - Only a result with one clear PPB verdict (targetVerdict). The words
//   shown are the printed verdict phrase (first letter may change case).
// - The plan is the 2025 planned target of the verdict sentence: from the
//   chart only for the 2025 planned point, never the 2027 target.
// - Both numbers are printed: in the verdict sentence, or in the chart.
// - Digits only (no number words). One plan number that leads the "of …"
//   part; no lists of targets ("respectively", "N and M").
// - The direction must agree with the verdict (exceeded ⇒ actual > plan,
//   not met ⇒ actual < plan, met ⇒ actual ≥ plan); a lower-is-better
//   measure gets no bar. Never a flipped bar.
// - Chart values first (the text rounds). When text and chart disagree
//   beyond rounding: no bar. A chart pair that the text does not check is
//   used only when the result has exactly one measure (figure or table),
//   so the verdict can only be about that measure, and only when the
//   verdict words name no number (so words and bar never disagree).
// - Nothing derived from the pair is returned (no ratio, no gap).
//
// Structured verdict (r10, owner: no quoted words; T2): the kind and its
// label ("Target exceeded"), and the printed figures as plain values:
// `planned` and `actual` from the bar; without a bar, `planned` only where
// the "of …" part is one digit number with a short unit ("of 350 hours"),
// so the value names its own measure. A bare number ("of 1,400") gives no
// figure: it could be another measure than the card's key figure.
import type { BudgetResult } from "./programme-budget";
import { figureValueText, type ResultHighlight } from "./result-highlight";
import { targetVerdict } from "./target-verdict";

export type TargetVerdictKind = "met" | "exceeded" | "not met";

export type TargetBar = {
  /** The 2025 actual and the 2025 planned target, as printed. */
  actual: number;
  plan: number;
  year: number;
  /** The values as the page prints them ("91%", "28.2 million"), never
   * in a compact form that differs from the quoted words ("1M"). The plan
   * is the number of the words where they name one. */
  actualText: string;
  planText: string;
  /** Percentages: the bar draws on a 0–100 scale. */
  percent: boolean;
  from: "chart" | "text";
};

export type TargetProgress = {
  verdict: TargetVerdictKind;
  /** The short label of the kind, singular or plural as printed ("Target
   * exceeded", "Targets met", "Target not fully met"). Site words for the
   * budget's own verdict (D4), never a verdict of the site. */
  label: string;
  /** The verdict phrase exactly as printed in the narrative (for checks
   * and traceability; the page shows `label` and the figures, no quote). */
  printed: string;
  /** The reported year of the verdict (the 2025 planned target). */
  year: number;
  /** The 2025 planned target as printed ("90%", "350 hours"), where it
   * can be read safely; see the header. */
  planned?: string;
  /** The 2025 actual as printed; only with a bar (the guards hold). */
  actual?: string;
  /** The key figure is a lower-is-better measure: the page shows no mark
   * with a direction (an up arrow next to a falling value misleads). */
  lowerIsBetter?: true;
  bar?: TargetBar;
};

const scales: Record<string, number> = {
  thousand: 1e3,
  million: 1e6,
  billion: 1e9,
};

type Printed = {
  value: number;
  percent: boolean;
  text: string;
  at: number;
};

/** Digits only: "1,000", "26.5 million", "90 per cent", "$43.9 million".
 * Years (1990–2035 with no separator, unit or $) and numbers inside
 * parentheses are left out. */
const numberPattern =
  /(?<![\w.,/$])(\$\s?)?(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?![\w/])(?:\s+(million|billion|thousand))?(\s+per\s+cent|%)?/gi;

function printedNumbers(text: string): Printed[] {
  const clean = text.replace(/\([^)]*\)/g, (match) => " ".repeat(match.length));
  return [...clean.matchAll(numberPattern)]
    .map((match) => {
      const value =
        Number(match[2].replace(/,/g, "")) *
        (match[3] ? scales[match[3].toLowerCase()] : 1);
      return {
        value,
        percent: !!match[4],
        text: match[0].trim(),
        at: match.index,
        year:
          !match[1] &&
          !match[3] &&
          !match[4] &&
          /^\d{4}$/.test(match[2]) &&
          value >= 1990 &&
          value <= 2035,
      };
    })
    .filter((entry) => !entry.year)
    .map(({ value, percent, text, at }) => ({ value, percent, text, at }));
}

function verdictKind(printed: string): TargetVerdictKind {
  if (/^(?:did not|without)\b/i.test(printed) || /\bnot\b/i.test(printed))
    return "not met";
  if (/^(?:exceed|surpass)/i.test(printed) || /\bexceeded\b/i.test(printed))
    return "exceeded";
  return "met";
}

/** The label of a verdict: the kind in site words, singular or plural as
 * the phrase prints it; "did not fully meet" keeps "fully". */
function verdictLabel(kind: TargetVerdictKind, printed: string) {
  const noun = /\btargets\b/i.test(printed) ? "Targets" : "Target";
  if (kind === "not met")
    return `${noun} not ${/\bnot\s+fully\b/i.test(printed) ? "fully " : ""}met`;
  return `${noun} ${kind}`;
}

/** The planned target of the words alone (no bar): the "of …" part is
 * one digit number with a short unit and nothing else ("of 350 hours",
 * "of 23 million views", "of 30 per cent of …" is not). Null otherwise. */
function wordsPlan(printed: string) {
  const of = printed.match(/\bof\s+(.*)$/i)?.[1];
  if (!of || /respectively|\band\b|[,;“”"‘’]/i.test(of)) return null;
  const plans = printedNumbers(of);
  if (plans.length !== 1) return null;
  const [plan] = plans;
  const lead = of.slice(0, plan.at);
  if (!/^(?:at least |a cumulative |more than |over )?$/i.test(lead))
    return null;
  const unit = of.slice(plan.at + plan.text.length).trim();
  const words = unit ? unit.split(/\s+/) : [];
  // A bare number does not say what it counts; a long tail is a
  // description, not a unit.
  if (!words.length || words.length > 5) return null;
  // Half a unit of the last printed digit: "23 million" covers 22.5 to
  // 23.5 million (the words round the chart value).
  const digits = plan.text.match(/\.(\d+)/)?.[1].length ?? 0;
  const scale = plan.text.match(/million|billion|thousand/i)?.[0];
  return {
    text: `${lead}${percentText(plan.text)} ${unit}`,
    value: plan.value,
    percent: plan.percent,
    rounding: 0.5 * 10 ** -digits * (scale ? scales[scale.toLowerCase()] : 1),
  };
}

function agrees(kind: TargetVerdictKind, actual: number, plan: number) {
  return kind === "exceeded"
    ? actual > plan
    : kind === "not met"
      ? actual < plan
      : actual >= plan;
}

/** Same value within rounding: half a point for percentages; else 2 %
 * or half a unit of the printed text. */
function close(a: number, b: number, percent = false) {
  if (percent) return Math.abs(a - b) <= 0.5;
  return Math.abs(a - b) <= Math.max(0.02 * Math.abs(b), 0.51);
}

/** The sentence before the verdict, without a leading paragraph number. */
function sentenceBefore(narrative: string, printed: string) {
  const at = narrative.indexOf(printed);
  if (at < 0) throw new Error(`Verdict not in narrative: ${printed}`);
  let start = 0;
  for (const match of narrative.matchAll(/[.!?](?=\s)/g)) {
    if (match.index >= at) break;
    start = match.index + 1;
  }
  return narrative
    .slice(start, at)
    .replace(/^\s*\d+[A-Z]?\.[IVX]*\.?\d+\s+/, " ");
}

/** The pair the verdict sentence prints, or null. */
function textPair(narrative: string, printed: string) {
  const before = sentenceBefore(narrative, printed);
  const of = printed.match(/\bof\s+(.*)$/i)?.[1];
  if (!of || /respectively|\band\s+\$?\d/i.test(of)) return null;
  const plans = printedNumbers(of);
  if (plans.length !== 1) return null;
  const plan = plans[0];
  // The number leads the "of …" part ("of 90 per cent", "of at least 65
  // per cent"), so it is the target, not a word inside a description.
  if (
    !/^(?:at least |a cumulative |an? |more than |over )?$/i.test(
      of.slice(0, plan.at),
    )
  )
    return null;
  const total = before.match(
    /(?:cumulative total of|for a total of|to a total of|total of)\s+/i,
  );
  const candidates = (
    total ? printedNumbers(before.slice(total.index)) : printedNumbers(before)
  ).filter((entry) => entry.percent === plan.percent);
  const actual = total
    ? candidates[0]
    : candidates.length === 1
      ? candidates[0]
      : undefined;
  if (!actual) return null;
  return { actual, plan };
}

/** Words that name a number, as digits or as a word ("of six"). */
function namesNumber(text: string) {
  return /\d|\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred)\b/i.test(
    text,
  );
}

/** "93 per cent" → "93%": the number format of the charts. */
function percentText(text: string) {
  return text.replace(/\s+per\s+cent$/i, "%");
}

function measureCount(record: BudgetResult) {
  return record.figures.length + record.tables.length;
}

/** The verdict and, where the guards allow it, the bar. Null without one
 * clear PPB verdict. `highlight`: the key figure of the card. */
export function targetProgress(
  record: BudgetResult,
  highlight: ResultHighlight | undefined,
  edition: number,
): TargetProgress | null {
  const verdict = targetVerdict(record.narrative);
  if (!verdict) return null;
  const kind = verdictKind(verdict.printed);
  const year = edition - 2;
  const figure = highlight?.kind === "figure" ? highlight : undefined;
  const chartPlan = figure?.planned.find((point) => point.year === year);
  const unit = figure?.scale ? scales[figure.scale] : 1;
  // A plan from the words must agree with the chart's 2025 plan where the
  // key figure has one (V8 C3); else no figure.
  const fromWords = wordsPlan(verdict.printed);
  const plannedWords =
    fromWords &&
    (!figure ||
      !chartPlan ||
      (fromWords.percent === figure.percent &&
        (close(fromWords.value, chartPlan.value * unit, figure.percent) ||
          Math.abs(fromWords.value - chartPlan.value * unit) <=
            fromWords.rounding)))
      ? fromWords.text
      : undefined;
  const result: TargetProgress = {
    verdict: kind,
    label: verdictLabel(kind, verdict.printed),
    printed: verdict.printed,
    year,
    ...(plannedWords ? { planned: plannedWords } : {}),
    ...(figure?.lowerIsBetter ? { lowerIsBetter: true as const } : {}),
  };
  const withBar = (bar: TargetBar): TargetProgress => ({
    ...result,
    planned: bar.planText,
    actual: bar.actualText,
    bar,
  });
  if (figure?.lowerIsBetter) return result;
  // "the planned targets": the words cover more than one measure; one bar
  // would show only one of them.
  if (/\btargets\b/i.test(verdict.printed)) return result;
  const text = textPair(record.narrative, verdict.printed);
  const chartActual = figure?.actual.find((point) => point.year === year);
  if (figure && chartActual && chartPlan) {
    const actual = chartActual.value;
    const plan = chartPlan.value;
    if (text) {
      // The text and the chart must name the same pair (within rounding);
      // the text may print the unit the chart puts in its title.
      const same =
        text.actual.percent === figure.percent &&
        close(text.actual.value, actual * unit, figure.percent) &&
        close(text.plan.value, plan * unit, figure.percent);
      if (!same) return result;
    } else if (
      measureCount(record) !== 1 ||
      namesNumber(verdict.printed.match(/\bof\s+(.*)$/i)?.[1] ?? "") ||
      !sentenceAgrees(
        sentenceBefore(record.narrative, verdict.printed),
        actual * unit,
        figure.percent,
      )
    )
      // No text check: only one measure, words that name no number ("Met
      // the planned target"), and a sentence that prints no other value,
      // so they never disagree with the bar.
      return result;
    if (!agrees(kind, actual, plan)) return result;
    // The actual in the scale of the printed plan: the card may show
    // "$22.2 billion" (result-highlight largerScale), the bar pairs it with
    // "$19,721 million" from the text, so it says "$22,239 million".
    const planScale = text?.plan.text
      .match(/\b(thousand|million|billion)\b/i)?.[1]
      .toLowerCase() as "thousand" | "million" | "billion" | undefined;
    const inPlanScale =
      planScale && figure.scale && planScale !== figure.scale
        ? {
            figure: { ...figure, scale: planScale, digits: 0 },
            actual: (actual * scales[figure.scale]) / scales[planScale],
          }
        : { figure, actual };
    return withBar({
      actual,
      plan,
      year,
      // No measure word: the plan text from the narrative has none
      // ("1,582,942 vs 1,483,043", not "1,582,942 hectares vs 1,483,043").
      actualText: figureValueText(
        inPlanScale.figure,
        inPlanScale.actual,
        false,
        false,
      ),
      planText: text
        ? percentText(text.plan.text)
        : figureValueText(figure, plan, false, false),
      percent: figure.percent,
      from: "chart",
    });
  }
  if (!text || !agrees(kind, text.actual.value, text.plan.value)) return result;
  // The card shows the key figure: a text pair must be about that figure
  // (its 2025 value), else the bar would sit under another measure.
  if (
    figure &&
    !(
      chartActual &&
      text.actual.percent === figure.percent &&
      close(text.actual.value, chartActual.value * unit, figure.percent)
    )
  )
    return result;
  return withBar({
    actual: text.actual.value,
    plan: text.plan.value,
    year,
    actualText: percentText(text.actual.text),
    planText: percentText(text.plan.text),
    percent: text.plan.percent,
    from: "text",
  });
}

/** The sentence before the verdict says nothing against the chart value:
 * no number of the other kind (count vs per cent) alone, and no single
 * number of the same kind that differs from it. */
function sentenceAgrees(before: string, value: number, percent: boolean) {
  const numbers = printedNumbers(before);
  const same = numbers.filter((entry) => entry.percent === percent);
  if (!same.length) return !numbers.length;
  if (same.length === 1) return close(same[0].value, value, percent);
  return true;
}
