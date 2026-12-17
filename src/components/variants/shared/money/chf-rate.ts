/* The CHF rate of ITC's expenditure (Open UN's rule,
 * `budget_document_expenditure_year`, in public/data/budget-ppb-expenditure-2025.json
 * there).
 *
 * ITC reports its extrabudgetary spending in Swiss francs. USD = CHF ÷ the
 * rate that the budget document applies to the same year's expenditure: the
 * footnote to the ITC resource table gives the United Nations share of that
 * year's expenditure in francs and in US dollars, and the rate is their
 * ratio. These are budget-document USD equivalents, not transaction-date
 * USD expenditure.
 *
 * The expenditure data holds that equivalent itself (`chf.usdEquivalent`,
 * already in `amount` and `extrabudgetary`). The site does not convert
 * again: this file names the rate for the page note and checks that the
 * data used the same rate (money.ts allocationMoney). */

export type ChfBudgetRate = {
  /** CHF per USD. */
  chfPerUsd: number;
  /** The year whose expenditure the rate converts. */
  rateYear: number;
  symbol: string;
  url: string;
  location: string;
};

/** Rates by expenditure year, with their source documents. */
const ratesByExpenditureYear: Record<number, ChfBudgetRate> = {
  // SwF 18,725,200 = $22,500,100, so 0.8322 CHF per USD (rounded to four
  // decimals, as the UN budget rates are).
  2025: {
    chfPerUsd: 0.8322,
    rateYear: 2025,
    symbol: "A/81/6 (Sect. 13)",
    url: "https://documents.un.org/api/symbol/access?s=A%2F81%2F6%20%28Sect.%2013%29&l=en&t=pdf#page=12",
    location:
      "table 13.5, footnote a: the United Nations share of 2025 expenditure",
  },
};

/** The spending year of the expenditure data these helpers convert. */
export const expenditureYear = 2025;

/** The rate for spending in `year`. Throws when no rate is stored (add it
 * here with its document symbol). */
export function chfBudgetRate(year = expenditureYear): ChfBudgetRate {
  const rate = ratesByExpenditureYear[year];
  if (!rate) throw new Error(`No CHF rate stored for spending year ${year}`);
  return rate;
}
