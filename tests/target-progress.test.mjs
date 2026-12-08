// The target bar (r10; R1 #9–#11): the 2025 actual against the 2025
// planned target that the budget's own verdict sentence names. The guards
// keep D4: printed words only, printed numbers only, never the 2027
// target, no ratio, no bar against the verdict's direction.
//
// The snapshot (tests/fixtures/target-progress-2027.json) holds every bar,
// so a parser change shows in review. After a new budget import, check the
// changed bars against the PDF, then write the snapshot again:
//   UPDATE_PROGRESS_SNAPSHOT=1 node --test tests/target-progress.test.mjs
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const H = await moduleAt("src/lib/result-highlight.ts");
const { targetProgress } = await moduleAt("src/lib/target-progress.ts");
const { resultVerdict } = await moduleAt("src/lib/result-verdict.ts");
const V = await moduleAt("src/lib/target-verdict.ts");
const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const snapshotPath = "tests/fixtures/target-progress-2027.json";
const edition = 2027;

const records = ppb.entities.flatMap((entity) =>
  [
    ...entity.overview,
    ...entity.subprogrammes.flatMap((subprogramme) => subprogramme.sections),
  ].flatMap((section) =>
    ["performance", "planned"].flatMap((kind) =>
      section[kind].map((result) => ({ entity: entity.id, kind, result })),
    ),
  ),
);
const progressOf = ({ result, kind }) =>
  targetProgress(result, H.resultHighlight(result, kind, edition), edition);
const achieved = records.filter(({ result }) =>
  H.resultAchievement(result, edition),
);
const all = achieved.map((record) => ({
  ...record,
  progress: progressOf(record),
}));
const bars = all.filter((entry) => entry.progress?.bar);
const find = (entity, title) => {
  const found = all.filter(
    (entry) => entry.entity === entity && entry.result.title === title,
  );
  assert.equal(found.length, 1, `${entity}: ${title}`);
  return found[0].progress;
};

test("review cases: a bar from the printed pair, in the budget's words", () => {
  const desa = find(
    "desa",
    "accelerated achievement of the Sustainable Development Goals through an effective preparatory process for voluntary national reviews",
  );
  assert.equal(desa.verdict, "exceeded");
  assert.equal(desa.printed, "exceeded the planned target of 90 per cent");
  assert.equal(desa.label, "Target exceeded");
  assert.equal(desa.planned, "90%");
  assert.equal(desa.actual, "91%");
  assert.deepEqual(
    { ...desa.bar },
    {
      actual: 91,
      plan: 90,
      year: 2025,
      actualText: "91%",
      planText: "90%",
      percent: true,
      from: "chart",
    },
  );
  const dgc = find(
    "dgc",
    "increased action on the 2030 Agenda for Sustainable Development",
  );
  assert.equal(dgc.bar.actualText, "28.2 million");
  assert.equal(dgc.bar.planText, "26.5 million");
  const dgacm = find(
    "dgacm",
    "increased interpretation services available to meet the growing demand of Member States for meetings with interpretation",
  );
  assert.equal(dgacm.verdict, "not met");
  assert.equal(dgacm.bar.actual, 5828);
  assert.equal(dgacm.bar.plan, 7236);
  // From the text (no chart pair): the per cent written as on the charts.
  const unov = find(
    "unov",
    "improved financial accounting and reporting through implementation of IPSAS 47: Revenue",
  );
  assert.equal(unov.bar.from, "text");
  assert.equal(unov.bar.actualText, "93%");
  // The labels never round away from the quoted words (V1 #4).
  const ece = find(
    "ece",
    "Economic Commission for Europe statistical database for improved research and decision-making",
  );
  assert.equal(ece.bar.planText, "1,029,333");
  assert.equal(ece.bar.actualText, "2,141,963");
});

test("review cases: no bar where the guards say no", () => {
  // Several targets ("respectively").
  const dos = find(
    "dos",
    "diversified participation in United Nations business opportunities",
  );
  assert.equal(dos.bar, undefined);
  assert.match(dos.printed, /respectively$/);
  // Several numbers: no figure, the label only (plural as printed).
  assert.equal(dos.planned, undefined);
  assert.equal(dos.actual, undefined);
  assert.equal(dos.label, "Targets exceeded");
  // Number words are not read ("of six"), and a chart pair is not set
  // under words that name another number.
  assert.equal(
    find(
      "dppa",
      "strengthened partnership with international financial institutions for nationally-owned peacebuilding and prevention strategies",
    ).bar,
    undefined,
  );
  // V1 #1: the text pair (operational tasks) is not the key figure
  // (observation posts): no bar under another measure.
  const unmogip = find("unmogip", "continued presence at the line of control");
  assert.equal(unmogip.bar, undefined);
  // T2: nor a bare planned number ("of 1,400") under another measure.
  assert.equal(unmogip.planned, undefined);
  assert.equal(unmogip.label, "Target not met");
  // V1 #2: "targets": the words cover more than one measure.
  assert.equal(
    find(
      "eca",
      "members of ECA implement regional frameworks on tourism and the blue economy",
    ).bar,
    undefined,
  );
  // V1 #3: the sentence prints a count (80 country teams), the chart a
  // percentage: no bar.
  assert.equal(
    find(
      "rcs",
      "increased transparency and accountability for United Nations results and the contribution to the Sustainable Development Goals through standard United Nations Sustainable Development Cooperation Framework indicators",
    ).bar,
    undefined,
  );
  // Lower is better: no bar (never a reversed one).
  for (const [entity, title] of [
    [
      "unrwa",
      "access to preconception care and reproductive planning services for Palestine refugees is improved",
    ],
    [
      "unon",
      "improved timeliness in the resolution of rejected and returned payments",
    ],
    [
      "unrod",
      "enhanced rectification process to complete deficient collected claims",
    ],
  ]) {
    const progress = find(entity, title);
    assert.ok(progress, `${entity}: verdict`);
    assert.equal(progress.bar, undefined, `${entity}: ${title}`);
  }
});

test("every bar: printed words, the 2025 plan, printed numbers, the verdict's direction, no ratio", () => {
  for (const { entity, kind, result, progress } of bars) {
    const where = `${entity}: ${result.title}`;
    const { bar } = progress;
    // The words are the printed phrase (first letter may change case).
    assert.ok(
      result.narrative.includes(progress.printed),
      `${where}: words not printed`,
    );
    // The figures are the bar's printed values.
    assert.equal(progress.planned, bar.planText, where);
    assert.equal(progress.actual, bar.actualText, where);
    // The plan is the 2025 planned target, never the 2027 one.
    assert.equal(bar.year, edition - 2, where);
    if (bar.from === "chart") {
      const highlight = H.resultHighlight(result, kind, edition);
      assert.equal(highlight.kind, "figure", where);
      assert.equal(
        highlight.planned.find((point) => point.year === 2025)?.value,
        bar.plan,
        where,
      );
      assert.equal(
        highlight.actual.find((point) => point.year === 2025)?.value,
        bar.actual,
        where,
      );
      assert.notEqual(highlight.lowerIsBetter, true, where);
    } else {
      assert.ok(
        result.narrative.includes(bar.planText.replace(/%$/, " per cent")) ||
          result.narrative.includes(bar.planText),
        `${where}: plan not printed`,
      );
      assert.ok(
        result.narrative.includes(bar.actualText.replace(/%$/, " per cent")) ||
          result.narrative.includes(bar.actualText),
        `${where}: actual not printed`,
      );
    }
    const agrees =
      progress.verdict === "exceeded"
        ? bar.actual > bar.plan
        : progress.verdict === "not met"
          ? bar.actual < bar.plan
          : bar.actual >= bar.plan;
    assert.ok(agrees, `${where}: direction`);
    // Nothing derived from the pair (D4).
    assert.deepEqual(
      Object.keys(bar).sort(),
      ["actual", "actualText", "from", "percent", "plan", "planText", "year"],
      where,
    );
  }
});

test("structured verdict (T2): label from the kind, figures only as printed", () => {
  const labels = new Set([
    "Target met",
    "Target exceeded",
    "Target not met",
    "Target not fully met",
    "Targets met",
    "Targets exceeded",
    "Targets not met",
    "Targets not fully met",
  ]);
  const counts = { both: 0, planned: 0, label: 0 };
  for (const { entity, result, progress } of all) {
    if (!progress) continue;
    const where = `${entity}: ${result.title}`;
    assert.ok(labels.has(progress.label), `${where}: ${progress.label}`);
    assert.ok(
      progress.label.replace(" fully", "").endsWith(progress.verdict),
      where,
    );
    assert.ok(result.narrative.includes(progress.printed), where);
    assert.equal(progress.year, edition - 2, where);
    // An actual only with a bar (its guards hold).
    if (progress.actual) assert.ok(progress.bar, `${where}: actual`);
    // A plan without a bar: digits from the "of …" part, with a unit.
    if (progress.planned && !progress.bar) {
      const of = progress.printed.match(/\bof\s+(.*)$/i)[1];
      const plain = progress.planned.replace(/%/, " per cent");
      assert.ok(
        of === plain || of === progress.planned,
        `${where}: ${progress.planned} vs ${of}`,
      );
      assert.match(progress.planned, /\d[^\s]*\s+\S/, where);
    }
    // No quotation marks in what the page shows.
    assert.doesNotMatch(
      `${progress.label} ${progress.planned ?? ""} ${progress.actual ?? ""}`,
      /[“”"]/,
      where,
    );
    if (progress.actual) counts.both += 1;
    else if (progress.planned) counts.planned += 1;
    else counts.label += 1;
  }
  // Measured 8 Dec 2026: 142 with both values, 11 with the plan only,
  // 276 with the label only.
  assert.ok(counts.both >= 138, JSON.stringify(counts));
  assert.ok(counts.planned >= 8, JSON.stringify(counts));
  // "exceeded the planned target of 350 hours": the plan with its unit.
  const hours = all.find(
    ({ progress }) =>
      progress?.printed === "exceeded the planned target of 350 hours",
  );
  assert.equal(hours?.progress.planned, "350 hours");
  // V8 C3: a plan from the words agrees with the chart's 2025 plan
  // (within the printed rounding: "23 million" vs 22.5 million).
  const fake = (value) => ({
    kind: "figure",
    percent: false,
    actual: [],
    planned: [{ year: 2025, period: "2025", value, decimals: 0 }],
  });
  assert.equal(
    targetProgress(hours.result, fake(350), edition).planned,
    "350 hours",
  );
  assert.equal(
    targetProgress(hours.result, fake(400), edition).planned,
    undefined,
  );
  const views = all.find(
    ({ progress }) =>
      progress?.printed ===
      "did not meet the planned target of 23 million views",
  );
  assert.equal(views?.progress.planned, "23 million views");
  // Lower-is-better key figures carry the flag (no arrow mark).
  const lower = all.filter(({ progress }) => progress?.lowerIsBetter);
  assert.ok(lower.length >= 8, String(lower.length));
  for (const { progress } of lower) assert.equal(progress.bar, undefined);
  assert.equal(hours?.progress.actual, undefined);
});

test("coverage floor: a parser change that loses many bars shows", () => {
  // Measured 8 Dec 2026 after the V1 fixes: 142 bars (135 chart, 7
  // text), 287 verdicts with words only, 496 results with no single
  // verdict.
  assert.ok(bars.length >= 138, `only ${bars.length} bars`);
  assert.ok(
    all.filter((entry) => entry.progress && !entry.progress.bar).length >= 250,
  );
});

test("resultVerdict carries the progress with every verdict", () => {
  const { targetVerdict } = V;
  for (const { result } of achieved) {
    const row = resultVerdict(result, edition);
    assert.equal(
      Boolean(targetVerdict(result.narrative)),
      Boolean(row.progress),
      result.title,
    );
    assert.ok(!("verdict" in row), "no second copy of the words");
  }
});

test("snapshot of every bar", () => {
  const current = Object.fromEntries(
    bars.map(({ entity, result, progress }) => [
      `${entity} | ${result.title}`,
      `${progress.printed} | ${progress.bar.actualText} vs ${progress.bar.planText} (${progress.bar.from})`,
    ]),
  );
  if (process.env.UPDATE_PROGRESS_SNAPSHOT) {
    writeFileSync(snapshotPath, `${JSON.stringify(current, null, 2)}\n`);
    return;
  }
  const saved = JSON.parse(readFileSync(snapshotPath, "utf8"));
  assert.deepEqual(current, saved);
});
