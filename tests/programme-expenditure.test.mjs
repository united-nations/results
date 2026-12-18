// The expenditure fact of a programme panel (owner, 18 Dec 2026): the
// whole-office figure only stands in for an office without subprogrammes;
// a subprogramme without a figure of its own shows no expenditure.
import assert from "node:assert/strict";
import test from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const { programmeExpenditure } = await moduleAt(
  "src/components/variants/n6-stories/programme-expenditure.ts",
);

const own = { total: 2 };
const whole = { total: 10 };
const subprogramme = { subprogrammeId: "3-sp-2-electoral-assistance" };
const office = {};

test("a programme's own figure is shown as its own", () => {
  for (const unit of [subprogramme, office])
    assert.deepEqual(programmeExpenditure(unit, own, whole), {
      money: own,
      forOffice: false,
    });
});

test("no whole-office figure on a subprogramme without its own", () => {
  assert.equal(programmeExpenditure(subprogramme, null, whole), null);
  assert.equal(programmeExpenditure(subprogramme, null, null), null);
});

test("an office without subprogrammes shows the whole office", () => {
  assert.deepEqual(programmeExpenditure(office, null, whole), {
    money: whole,
    forOffice: true,
  });
  assert.equal(programmeExpenditure(office, null, null), null);
});
