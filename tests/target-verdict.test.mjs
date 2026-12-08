// The verdict quote on the cards (D4; final review r7, B1 and B2): the
// exact printed phrase, with whole numbers and their units, with its
// negation, one verdict per quote, and no quote when a sentence holds two
// verdicts or the phrase is unclear.
//
// The snapshot (tests/fixtures/target-verdicts-2027.json) holds the phrase
// of every result that the cards quote, so a change of a phrase boundary
// shows in review. After a new budget import, check the changed phrases
// against the PDF, then write the snapshot again:
//   UPDATE_VERDICT_SNAPSHOT=1 node --test tests/target-verdict.test.mjs
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { test } from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const V = await moduleAt("src/lib/target-verdict.ts");
const { resultVerdict } = await moduleAt("src/lib/result-verdict.ts");
const indexed = await moduleAt("src/lib/budget-result-index.ts");
const ppb = JSON.parse(readFileSync("data/ppb-2027.json", "utf8"));
const snapshotPath = "tests/fixtures/target-verdicts-2027.json";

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
const recordOf = (entity, title) => {
  const found = records.filter(
    (record) => record.entity === entity && record.result.title === title,
  );
  assert.equal(found.length, 1, `${entity}: ${title}`);
  return found[0].result;
};

test("the review cases quote the exact printed phrase", () => {
  const cases = [
    [
      "dmspc",
      "improved client experience with United Nations global payment systems",
      "exceeding the planned target of 1,000 clients",
    ],
    [
      "dgc",
      "increased action on the 2030 Agenda for Sustainable Development",
      "exceeding the planned target of 26.5 million actions",
    ],
    [
      "odet",
      "strengthened multi-stakeholder commitment to the Global Digital Compact",
      "did not meet the planned target of 1,000",
    ],
    [
      "unrwa",
      "improved youth employment opportunities through vocational training",
      "did not meet the planned target of 87.6 per cent",
    ],
    [
      "un-ohrlls",
      "strategic financing for development initiatives to enhance landlocked developing countries’ economic resilience",
      "exceeded the planned target of $19,721 million",
    ],
    [
      "unscol",
      "political and diplomatic efforts to delineate Lebanon’s international borders",
      "without meeting the planned target for 2025",
    ],
    [
      "un-women",
      "a gender perspective mainstreamed in United Nations Sustainable Development Cooperation Frameworks",
      "did not meet the target of 57 per cent",
    ],
  ];
  for (const [entity, title, phrase] of cases) {
    const verdict = V.targetVerdict(recordOf(entity, title).narrative);
    assert.ok(verdict, title);
    assert.equal(verdict.printed, phrase, title);
    assert.equal(verdict.quote, phrase, title);
  }
  // ITC prints two verdicts in one sentence ("exceeded the target of 60
  // business support organizations and did not meet the planned target of
  // 34,500 small businesses"): no quote.
  assert.equal(
    V.targetVerdict(
      recordOf(
        "itc",
        "strengthened services provided by local business support organizations to small businesses to capitalize on the African Continental Free Trade Area",
      ).narrative,
    ),
    null,
  );
});

test("the phrase rules", () => {
  const quote = (text) => V.targetVerdict(text)?.printed ?? null;
  // Numbers keep separators, decimals and units; the clause ends at a
  // comma, a full stop or a new clause.
  assert.equal(
    quote("It reached 1,200, which exceeded the planned target of 1,000."),
    "exceeded the planned target of 1,000",
  );
  assert.equal(
    quote("…, which met the planned target of 2.5 million, owing to X."),
    "met the planned target of 2.5 million",
  );
  assert.equal(
    quote("…, which did not meet the target of 48 due to delays."),
    "did not meet the target of 48",
  );
  // A comma inside the target does not end it.
  assert.equal(
    quote(
      "…, which exceeded the planned targets of 95 per cent, 92 per cent and 91 per cent, respectively. Next.",
    ),
    "exceeded the planned targets of 95 per cent, 92 per cent and 91 per cent, respectively",
  );
  assert.equal(
    quote(
      "…, which exceeded the planned target of five States, bringing the total to 49.",
    ),
    "exceeded the planned target of five States",
  );
  assert.equal(
    quote(
      "…, which exceeded the planned target of 36,000 data points, of which 27,000 were new.",
    ),
    "exceeded the planned target of 36,000 data points",
  );
  // Negations stay.
  assert.equal(
    quote("Interest grew without meeting the planned target for 2025."),
    "without meeting the planned target for 2025",
  );
  assert.equal(
    quote("…, although it did not fully meet the planned target. More."),
    "did not fully meet the planned target",
  );
  assert.equal(
    quote("The targets were not met due to lower values."),
    "The targets were not met",
  );
  // The active and the passive verdict agree: the active one is quoted.
  assert.equal(
    quote(
      "…, which did not meet the planned target of 5. The target was not met owing to X.",
    ),
    "did not meet the planned target of 5",
  );
  // Two verdicts in one sentence: none.
  assert.equal(
    quote(
      "…, which exceeded the target of 60 and did not meet the planned target of 34,500.",
    ),
    null,
  );
  assert.equal(
    quote(
      "…, which met the planned target for countries and exceeded the planned target for cities.",
    ),
    null,
  );
  // Two verdicts in two sentences, or verdicts that disagree: none.
  assert.equal(
    quote("A met the planned target. B did not meet the target of 5."),
    null,
  );
  assert.equal(
    quote("…, which met the planned target of 5. The target was not met."),
    null,
  );
  // Unclear: none.
  assert.equal(
    quote("The work contributed to meeting the target of engagement."),
    null,
  );
  assert.equal(quote("The office partially met the planned target."), null);
  assert.equal(quote("The target was not met."), "The target was not met");
  assert.equal(quote("No verdict here."), null);
});

test("every card quote is a whole printed clause (snapshot of all quotes)", () => {
  const { indexedBudgetResults } = indexed;
  const quotes = [...indexedBudgetResults.values()]
    .flat()
    .flatMap(({ result, kind }) => {
      const verdict = resultVerdict(result, ppb.edition).progress;
      if (!verdict) return [];
      const found = V.targetVerdict(result.narrative);
      // The phrase is printed. When it names its target ("of …", "for
      // …"), the text goes on with the end of that clause (never inside a
      // number: "1,000", "26.5"); else the text does not go on with the
      // target.
      const at = result.narrative.indexOf(found.printed);
      assert.ok(at >= 0, result.title);
      const after = result.narrative.slice(at + found.printed.length);
      const where = `${result.title}: "${found.printed}" then "${after.slice(0, 30)}"`;
      if (/\btargets?(?: for \d{4})? (?:of|for) /.test(found.printed))
        assert.ok(after === "" || after.search(V.clauseEnd) === 0, where);
      else assert.doesNotMatch(after, /^\s+(?:of|for)\s/, where);
      assert.doesNotMatch(after, /^[\d,.]*\d/, where);
      // The phrase never ends with a word that needs more words.
      assert.doesNotMatch(
        found.printed,
        /\b(?:of|in|for|by|with|from|to|and|or|the|a|an|its)$/i,
        where,
      );
      // The phrase starts at a word.
      assert.match(result.narrative.slice(Math.max(0, at - 1), at), /^$|\s/);
      return [
        {
          kind,
          symbol: result.symbol,
          label: result.label,
          title: result.title,
          printed: found.printed,
        },
      ];
    })
    .sort(
      (a, b) =>
        a.symbol.localeCompare(b.symbol) ||
        a.label.localeCompare(b.label) ||
        a.title.localeCompare(b.title),
    );
  if (process.env.UPDATE_VERDICT_SNAPSHOT)
    writeFileSync(snapshotPath, JSON.stringify(quotes, null, 2) + "\n");
  const snapshot = JSON.parse(readFileSync(snapshotPath, "utf8"));
  assert.deepEqual(quotes, snapshot);
  assert.equal(quotes.length, 429);
});
