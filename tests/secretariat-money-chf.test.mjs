// ITC's Swiss francs (owner decision, money option A): the expenditure
// data (Open UN 0594235) holds the US dollar equivalent in `amount`, at the
// rate the budget applies to 2025 expenditure (0.8322, A/81/6 (Sect. 13),
// table 13.5, footnote a); the site shows it as US dollars and never
// converts again. ITC is about $154 million; no money text is NaN.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const budget = JSON.parse(
  readFileSync("data/secretariat-expenditure-2025.json", "utf8"),
);
const M = await moduleAt("src/components/variants/shared/money/money.ts");
const F = await moduleAt("src/components/variants/shared/money/format.ts");
const S = await moduleAt("src/lib/secretariat-budget.ts");

test("ITC: one US dollar amount, the francs converted once", () => {
  const itc = budget.entities["itc|section:13"];
  assert.deepEqual(itc.chf, {
    amount: 109410100,
    usdEquivalent: 131470920.45,
    chfPerUsd: 0.8322,
    rateYear: 2025,
  });
  const money = M.allocationMoney(itc);
  assert.equal(Math.round(money.usd), 153971020);
  assert.equal(
    Math.round(money.voluntary),
    Math.round(itc.values.extrabudgetary),
  );
  assert.equal(money.chf, 0);
  assert.equal(F.formatMoneyOn(money), "$154M");
  // Open UN style: the US dollar part and the printed francs. The shared
  // formatter keeps three significant digits (ui 4f7b654), so 109.4M -> 109M.
  assert.match(
    S.formatExpenditure(itc.amount, itc.chf),
    /^\$22\.5M \+ CHF 109M$/,
  );
  // Section 13 has the same amount.
  assert.equal(
    Math.round(M.allocationMoney(budget.sections["section:13"]).usd),
    153971020,
  );
});

test("no money text is NaN, no amount is not finite", () => {
  for (const group of ["sections", "entities", "subprogrammes"])
    for (const [key, allocation] of Object.entries(budget[group])) {
      const money = M.allocationMoney(allocation);
      for (const value of Object.values(money))
        assert.ok(Number.isFinite(value), `${group} ${key}`);
      for (const text of [
        F.formatMoneyOn(money),
        F.formatMoneyOn(money, "regular"),
        S.formatExpenditure(allocation.amount, allocation.chf),
      ])
        assert.doesNotMatch(
          String(text),
          /NaN|undefined|Infinity/,
          `${group} ${key}`,
        );
    }
});

test("an allocation with another CHF rate fails loudly", () => {
  const itc = budget.entities["itc|section:13"];
  assert.throws(() =>
    M.allocationMoney({ ...itc, chf: { ...itc.chf, chfPerUsd: 0.9 } }),
  );
});
