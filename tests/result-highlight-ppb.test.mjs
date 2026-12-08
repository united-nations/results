// The card fact of every PPB 2027 result (resultHighlight on all 951
// records of data/ppb-2027.json), against the findings of the PPB review
// (A5–A8, A12, A15, A16): year, unit, direction, series and labels.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const H = await moduleAt("src/lib/result-highlight.ts");
const V = await moduleAt("src/lib/target-verdict.ts");
const R = await moduleAt("src/lib/result-verdict.ts");
const { shortEntityName } = await moduleAt(
  "src/components/variants/shared/units.ts",
);
const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const direction = JSON.parse(
  readFileSync("tests/fixtures/ppb-figure-direction.json", "utf8"),
);
const edition = ppb.edition;
const reported = edition - 2;

const records = ppb.entities.flatMap((entity) =>
  [
    ...entity.overview,
    ...entity.subprogrammes.flatMap((programme) => programme.sections),
  ].flatMap((block) =>
    ["performance", "planned"].flatMap((kind) =>
      block[kind].map((result) => ({ entity, block, kind, result })),
    ),
  ),
);
const highlight = ({ result, kind }) =>
  H.resultHighlight(result, kind, edition);
const withFigure = (label) => {
  const found = records.filter(({ result }) =>
    result.figures.some((figure) => figure.label === label),
  );
  assert.equal(found.length, 1, `one record with ${label}`);
  return found[0];
};
const withTitle = (pattern) => {
  const found = records.filter(({ result }) => pattern.test(result.title));
  assert.equal(found.length, 1, `one record with title ${pattern}`);
  return found[0];
};

test("the data has the 951 records the review checked", () => {
  assert.equal(records.length, 951);
});

test("lower-is-better agrees with the reviewed direction of all 401 figures (A7)", () => {
  const expected = new Map(
    direction.figures.map((row) => [
      `${row.symbol}|${row.figure}`,
      row.lowerIsBetter,
    ]),
  );
  let figures = 0;
  let checked = 0;
  const wrong = [];
  for (const { block, kind, result } of records)
    for (const figure of result.figures) {
      figures += 1;
      const key = `${block.symbol}|${figure.label}`;
      assert.ok(expected.has(key), `no reviewed direction for ${key}`);
      const want = expected.get(key);
      // The figure alone, as the card would show it.
      const shown = H.resultHighlight(
        { ...result, figures: [figure], measures: [] },
        kind,
        edition,
      );
      if (shown?.kind !== "figure" || want === null) continue;
      checked += 1;
      if (!!shown.lowerIsBetter !== want)
        wrong.push(`${key}: site ${!!shown.lowerIsBetter}, PPB ${want}`);
    }
  assert.equal(figures, direction.figures.length);
  assert.equal(figures, 401);
  assert.ok(checked >= 383, `only ${checked} figures checked`);
  assert.deepEqual(wrong, []);
});

test("the reviewed lower-is-better figures exist once each", () => {
  for (const label of H.lowerIsBetterFigures) {
    const count = records.flatMap(({ result }) =>
      result.figures.filter((figure) => figure.label === label),
    ).length;
    assert.equal(count, 1, label);
  }
});

test("declines and notes respect the direction (A7)", () => {
  // 29E.60: lines cut from 6,896 to 2,327, the main achievement.
  const phones = highlight(withFigure("Figure 29E.II"));
  assert.equal(phones.lowerIsBetter, true);
  assert.equal(H.declined(phones), false);
  // 30.49: seven days against a target of nine days, "exceeded".
  const days = highlight(withFigure("Figure 30.VIII"));
  assert.equal(days.lowerIsBetter, true);
  assert.equal(H.declined(days), false);
  // 29C.III: 102 data centres, target 92.
  const centres = highlight(withFigure("Figure 29C.III"));
  assert.equal(H.targetBelowValue(centres), false);
});

test("the card shows the 2025 cell, never another year in its place (A6)", () => {
  const charter = highlight(
    withTitle(/^Special Committee on the Charter of the United Nations/),
  );
  assert.equal(charter.year, reported);
  assert.match(charter.text, /adopted a substantive report \(A\/80\/33\)/);
  const somalia = highlight(withTitle(/^Somalia launches Centennial Vision/));
  assert.equal(somalia.year, reported);
  assert.match(somalia.text, /endorsed and launched the Centennial Vision/);
  for (const record of records) {
    const shown = highlight(record);
    if (shown?.kind !== "statement") continue;
    const where = `${record.block.symbol}: ${record.result.title}`;
    if (shown.type === "actual") assert.equal(shown.year, reported, where);
    else {
      assert.equal(record.kind, "planned", where);
      assert.equal(shown.year, edition, where);
      // Only when the table has no 2025 text.
      assert.ok(
        !record.result.measures.some(
          (measure) =>
            measure.type === "actual" &&
            measure.year === reported &&
            /[A-Za-z]/.test(measure.value),
        ),
        where,
      );
    }
  }
});

// Figures whose latest actual value is before 2025 because the 2025 point
// is missing or a "–" placeholder in the data (extractor issues A4/A9).
// The card names the year before the number (FigureSummary).
const earlierYearFigures = new Map([
  ["Figure 2.III", 2024],
  ["Figure 2.IV", 2024],
  ["Figure 29A.IV", 2023],
  ["Figure 24.III", 2024],
  ["Figure 1.XXXV", 2024],
  ["Figure 26.VII", 2024],
  // School year 2024/25, the latest printed period (Sect. 26 p. 21,
  // "(Percentage)"); shown since the unit line came with the PPB fidelity
  // export.
  ["Figure 26.IX", 2024.5],
]);

test("figure cards show a 2025 value, a target, or a named earlier year", () => {
  const earlier = new Map();
  for (const record of records) {
    const shown = highlight(record);
    if (shown?.kind !== "figure") continue;
    if (shown.valueType === "planned") {
      assert.ok(shown.year >= reported, record.result.title);
      continue;
    }
    assert.ok(shown.year <= reported, record.result.title);
    if (shown.year < reported) {
      const figure = record.result.figures.find((entry) =>
        shown.fullLabel.startsWith(
          H.stripFootnoteMarkers(entry.title).replace(/\s+/g, " ").trim(),
        ),
      );
      earlier.set(figure.label, shown.year);
    }
  }
  assert.deepEqual([...earlier].toSorted(), [...earlierYearFigures].toSorted());
});

test("units: percentages show as percentages, fractions have a unit (A5)", () => {
  for (const record of records) {
    const shown = highlight(record);
    if (shown?.kind !== "figure") continue;
    const where = `${record.block.symbol}: ${shown.fullLabel}`;
    const values = [shown.value, shown.target?.value ?? 0];
    // A count with a fraction would be a wrong number without its unit.
    if (values.some((value) => !Number.isInteger(value)))
      assert.ok(shown.percent || shown.scale || shown.currency, where);
    // A title that only measures a percentage shows "%".
    if (
      /^percentage of\b/i.test(shown.fullLabel) &&
      !/\bnumber\b/i.test(shown.fullLabel)
    )
      assert.equal(shown.percent, true, where);
  }
  // 2.56: "a global timely issuance rate of 93 per cent".
  const issuance = highlight(withFigure("Figure 2.VI"));
  assert.equal(issuance.percent, true);
  assert.equal(H.figureValueText(issuance, issuance.value), "93%");
  // 2.66: "notional savings … of $754,200 in 2025".
  const savings = highlight(withFigure("Figure 2.VIII"));
  assert.equal(savings.currency, "USD");
});

test("the card shows the budget's verdict on the target, never a share (D4)", () => {
  assert.equal(H.targetShare, undefined);
  // 30.49: seven days against a target of nine days; the budget says
  // whether the target was met, the site shows it.
  const days = withFigure("Figure 30.VIII").result;
  const verdict = V.targetVerdict(days.narrative);
  assert.ok(verdict, "Fig. 30.VIII prints a verdict");
  assert.ok(days.narrative.includes(verdict.printed));
  // The card shows a label and printed figures, no quote (T2); the
  // phrase it reads is the printed one.
  const progress = R.resultVerdict(days, edition).progress;
  assert.equal(progress.printed, verdict.printed);
  assert.match(progress.label, /^Targets? (met|exceeded|not (fully )?met)$/);
  // Every quote is the printed phrase or its start: never site words.
  let quoted = 0;
  for (const { result } of records) {
    const found = V.targetVerdict(result.narrative);
    if (!found) continue;
    quoted += 1;
    assert.ok(result.narrative.includes(found.printed), result.title);
    const start = found.quote.replace(/ …$/, "");
    assert.ok(found.printed.startsWith(start), result.title);
    assert.ok(found.quote.length <= 92, result.title);
  }
  assert.ok(quoted > 300, String(quoted));
  // Two verdicts in one text: no quote (the card could not say which).
  assert.equal(
    V.targetVerdict(
      "A met the planned target. B did not meet the target of 5.",
    ),
    null,
  );
  assert.equal(V.targetVerdict("No verdict here."), null);
});

test("no site code computes or prints a share of a target (D4)", async () => {
  const { readdirSync } = await import("node:fs");
  const files = readdirSync("src", { recursive: true })
    .filter((name) => /\.(ts|tsx)$/.test(name))
    .map((name) => `src/${name}`);
  assert.ok(files.length > 100);
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, /targetShare/, file);
    assert.doesNotMatch(text, /% of (the )?target|share of the target/i, file);
  }
});

test("values show the printed precision (A16)", () => {
  const care = highlight(withFigure("Figure 26.VIII"));
  assert.equal(H.figureValueText(care, care.value), "98.7%");
  assert.equal(H.figureDisplayNumber(98.65), 98.7);
  assert.equal(H.figureDisplayNumber(1847), 1847);
});

test("the card shows the series that the narrative reports (A12)", () => {
  // 29C.I: "expected (planned)" and "(actual)" are one measure.
  const wifi = highlight(withFigure("Figure 29C.I"));
  assert.equal(wifi.valueType, "actual");
  assert.equal(wifi.value, 5);
  assert.equal(wifi.year, reported);
  // 2.66: the global savings of $754,200, not New York.
  assert.match(highlight(withFigure("Figure 2.VIII")).fullLabel, /– Global$/);
  // 2.52: "global timely issuance being 93 per cent in 2025".
  const timely = highlight(withFigure("Figure 2.V"));
  assert.match(timely.fullLabel, /– Global$/);
  assert.equal(timely.value, 93);
  assert.equal(timely.percent, true);
  // 2.36: 17 conferences away from Headquarters.
  assert.equal(highlight(withFigure("Figure 2.II")).value, 17);
  // 5.III.12: "The mission received eight complaints".
  const complaints = highlight(withFigure("Figure 5.III.I"));
  assert.match(complaints.fullLabel, /– Received$/);
  assert.equal(complaints.value, 8);
  // 11.45: "more than 95,000 views … the planned target of 57,000 views".
  const views = highlight(withFigure("Figure 11.VI"));
  assert.match(views.fullLabel, /– Number of views$/);
  // 29D.22: "an average of 41 days taken".
  assert.equal(highlight(withFigure("Figure 29D.III")).value, 41);
  // 5.III.II: a 2025 value before a series with targets only.
  assert.equal(highlight(withFigure("Figure 5.III.II")).valueType, "actual");
});

test("a joined Section 23 record shows the measure of its first title (A12)", () => {
  const air = highlight(withFigure("Figure 23.XII"));
  assert.equal(air.kind, "statement");
  assert.match(
    air.text,
    /Convention on Long-range Transboundary Air Pollution/,
  );
  const transport = withFigure("Figure 23.X");
  assert.match(
    highlight(transport).fullLabel,
    /contracting Parties to United Nations legal instruments on transport/,
  );
  // Other records keep all their tables and figures.
  for (const record of records)
    if (!record.result.title.includes(" – "))
      assert.equal(H.firstTitleFacts(record.result), record.result);
});

test("labels keep proper nouns and lose glued footnote letters (A15)", () => {
  const changed = [];
  for (const { result } of records)
    for (const figure of result.figures)
      for (const text of [
        figure.title,
        ...figure.series.map((entry) => entry.name),
      ])
        if (H.stripFootnoteMarkers(text) !== text)
          changed.push(`${figure.label}: ${H.stripFootnoteMarkers(text)}`);
  // The superscript letters of the printed titles (checked in the PDF:
  // Fig. 15.IV, 24.I, 29B.VI, 5.I.V) no longer reach the clean text: the
  // PPB fidelity export removes them (B4) and keeps them as the markers of
  // the source block (raw text for "Show original").
  assert.deepEqual(changed, []);
  const markers = (label) =>
    withFigure(label).result.blocks.find(
      (block) =>
        block.role === "measure_heading" &&
        block.instrument ===
          withFigure(label).result.figures.find((f) => f.label === label)
            .position +
            1,
    )?.markers;
  assert.equal(markers("Figure 29B.VI"), "a");
  assert.equal(markers("Figure 5.I.V"), "a,b");
  const auditors = highlight(withFigure("Figure 29A.VIII"));
  assert.match(auditors.label, /: Board of Auditors$/);
  const offices = highlight(withFigure("Figure 15.VIII"));
  assert.match(offices.label, /: Member States$/);
  for (const record of records) {
    const shown = highlight(record);
    if (shown?.kind === "figure")
      assert.ok(!/\b\w+(?:ies|ions|ers|nel)[ab]\b|,[a-z]\s/.test(shown.label));
  }
  assert.equal(
    shortEntityName(
      "Support to the Security Council Committee established pursuant to resolution 1718 (2006) and the Panel of Experts",
    ),
    "Support to the Security Council Committee established pursuant to resolution 1718 (2006) and the Panel of Experts",
  );
  assert.equal(
    shortEntityName(
      "Office of the Special Envoy of the Secretary-General for Yemen",
    ),
    "Special Envoy for Yemen",
  );
});

// Iteration 2 (independent review F1, F3, F4, F5).

test("equal shown values give no 'target lower' note and no share (F1)", () => {
  // Fig. 26.XIX (Sect. 26 p. 26) prints 97.4 for 2025 and the targets;
  // the data holds 97.4 and 97.37.
  const waste = highlight(withFigure("Figure 26.XIX"));
  assert.equal(H.figureValueText(waste, waste.value), "97.4%");
  assert.equal(H.figureValueText(waste, waste.target.value), "97.4%");
  assert.equal(H.targetBelowValue(waste), false);
  for (const record of records) {
    const shown = highlight(record);
    if (shown?.kind !== "figure") continue;
    const text = (point) => H.figureValueText(shown, point.value);
    const latest = shown.actual.at(-1);
    if (H.targetBelowValue(shown))
      assert.notEqual(text(shown.target), text(latest), record.result.title);
    if (H.declined(shown))
      assert.notEqual(text(latest), text(shown.actual.at(-2)));
  }
});

const figureRecord = (narrative, value) => ({
  title: "test",
  narrative,
  measures: [],
  figures: [
    {
      label: "Figure T.I",
      title: "amount mobilized (annual)",
      subtitle: "annual",
      source: "",
      series: [
        {
          name: "Actual",
          points: [
            { category: "2024", value },
            { category: "2025", value },
          ],
        },
      ],
    },
  ],
});

test("a '$' amount with a scale word never gives '$' without the scale (F3)", () => {
  // "$7.53 million" must not be read as "$7.5", nor "$75 million" as "$7".
  for (const [narrative, value] of [
    ["generating $7.53 million in revenue", 7.5],
    ["mobilized $75 million", 7],
    ["mobilized $1,200 million", 1.2],
  ]) {
    const shown = H.resultHighlight(
      figureRecord(narrative, value),
      "performance",
      edition,
    );
    assert.ok(!(shown?.currency && !shown.scale), narrative);
  }
  const scaled = H.resultHighlight(
    figureRecord("generating $7.53 million in revenue", 7.53),
    "performance",
    edition,
  );
  assert.equal(scaled.currency, "USD");
  assert.equal(scaled.scale, "million");
  const plain = H.resultHighlight(
    figureRecord("savings of $754,200 in 2025", 754199.51),
    "performance",
    edition,
  );
  assert.equal(plain.currency, "USD");
  assert.equal(plain.scale, undefined);
});

test("glued footnote letters: the rule matches only them, in all text (F4)", () => {
  const texts = records.flatMap(({ result }) => [
    result.title,
    result.narrative,
    ...result.measures.map((measure) => measure.value),
    ...result.figures.flatMap((figure) => [
      figure.title,
      ...figure.series.map((entry) => entry.name),
    ]),
  ]);
  const removed = new Set();
  for (const text of texts) {
    const clean = H.stripFootnoteMarkers(text);
    if (clean === text) continue;
    const before = text.match(/[A-Za-z,]+/g);
    const after = clean.match(/[A-Za-z,]+/g);
    before.forEach((word, index) => {
      if (word !== after[index]) removed.add(`${word}→${after[index]}`);
    });
  }
  // The 15 glued letters (superscript in the printed PDF: Table 31.II.2
  // incl. "good practices^a", Sect. 31 p. 16, 31.III.3, 31.III.4, 17.4,
  // 9.20, 26.4; Fig. 5.I.V, 15.IV, 24.I, 29B.VI) are gone from the clean
  // text of the PPB fidelity export (B4). The rule stays as a guard and
  // must change nothing else.
  assert.deepEqual([...removed], []);
  // Statement cards: Sect. 31 Result 3 (Table 31.III.4).
  for (const record of records) {
    const shown = highlight(record);
    if (shown?.kind === "statement")
      assert.equal(
        H.stripFootnoteMarkers(shown.text),
        shown.text,
        record.result.title,
      );
  }
  assert.equal(
    H.stripFootnoteMarkers("vice versa in Malta"),
    "vice versa in Malta",
  );
});

test("figures show the decimals that the budget prints (F5)", () => {
  // Fig. 2.VIII prints whole dollars: "754 200" (2.66: "$754,200").
  const savings = highlight(withFigure("Figure 2.VIII"));
  assert.equal(H.figureValueText(savings, savings.value), "$754,200");
  // Fig. 26.V prints 30, 33, 34 for 29.88, 32.72, 34.
  const diabetes = withFigure("Figure 26.V").result.figures.find(
    (figure) => figure.label === "Figure 26.V",
  );
  const shown = H.resultHighlight(
    { ...withFigure("Figure 26.V").result, figures: [diabetes] },
    "performance",
    edition,
  );
  assert.deepEqual(
    shown.actual.map((point) => H.figureValueText(shown, point.value)),
    ["30%", "33%", "34%"],
  );
  // The decimals come from the chart's printed values (value_decimals,
  // R7), not from a list kept by the site.
  assert.equal(H.printedDigits, undefined);
  assert.equal(savings.digits, 0);
  assert.equal(shown.digits, 0);
});

// Iteration 3 (re-review R1, R2, R4).

// The glued footnote letters of A/81/6 found in the data and checked as a
// superscript "a"/"b" in the printed PDF. Independent of the rule in
// result-highlight.ts (R1).
const pdfFootnoteWords = [
  "accountabilitya",
  "analysisa",
  "authoritiesa",
  "compliancea",
  "convictionsb",
  "effectivenessa",
  "harmonizationa",
  "materialsa",
  "personnela",
  "practicesa",
  "programmea",
  "reportinga",
  "stakeholdersa",
  "systema",
];

test("no card shows a footnote letter that the PDF prints as superscript (R1)", () => {
  const raw = records
    .flatMap(({ result }) => [
      result.title,
      ...result.measures.map((measure) => measure.value),
      ...result.figures.flatMap((figure) => [
        figure.title,
        ...figure.series.map((entry) => entry.name),
      ]),
    ])
    .join(" ");
  const words = new RegExp(`\\b(?:${pdfFootnoteWords.join("|")})\\b`);
  // The clean text has none of them (B4); the raw text of the source
  // blocks ("Show original") keeps each one as printed.
  const original = records
    .flatMap(({ result }) => result.blocks.map((block) => block.raw))
    .join(" ");
  for (const word of pdfFootnoteWords) {
    assert.doesNotMatch(raw, new RegExp(`\\b${word}\\b`), word);
    assert.match(original, new RegExp(`\\b${word}\\b`), word);
  }
  for (const record of records) {
    const shown = highlight(record);
    if (!shown) continue;
    const text =
      shown.kind === "statement"
        ? [shown.text, shown.target?.text ?? ""].join(" ")
        : [shown.label, shown.fullLabel].join(" ");
    assert.doesNotMatch(text, words, record.result.title);
    // A wider net than the list: a plural with a glued "a"/"b".
    assert.doesNotMatch(text, /\b\w{4,}s[ab]\b/, record.result.title);
    assert.doesNotMatch(text, /,[a-z]\s/, record.result.title);
  }
});

test("a '$' amount at the end of a sentence still gives '$' (R2)", () => {
  const shown = H.resultHighlight(
    figureRecord("notional savings of $754,200.", 754199.51),
    "performance",
    edition,
  );
  assert.equal(shown.currency, "USD");
});

test("figures that print two decimals keep them (R4)", () => {
  // 26.IX prints "0.93", "1.97", "2.69"; 28.IV prints two decimals too.
  for (const label of ["Figure 26.IX", "Figure 28.IV"])
    assert.equal(highlight(withFigure(label)).digits, 2, label);
  // 15.IV prints "2.2" and "2.56": the most decimals of the series.
  assert.equal(
    H.printedDecimals([
      { year: 2023, period: "2023", value: 2.2, decimals: 1 },
      { year: 2024, period: "2024", value: 2.56, decimals: 2 },
    ]),
    2,
  );
  assert.equal(H.figureValueText({ percent: false, digits: 2 }, 2.56), "2.56");
  assert.equal(H.figureValueText({ percent: true, digits: 2 }, 0.93), "0.93%");
});
