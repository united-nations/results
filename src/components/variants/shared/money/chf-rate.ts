/* The one place for the Swiss franc conversion (OpenUN's rule,
 * /home/agent/open/python/ppb_chf_layout.py and
 * data/un-chf-budget-rates.json there).
 *
 * ITC reports its extrabudgetary spending in Swiss francs. USD = CHF ÷ the
 * UN budget rate of the year AFTER the spending year (the rate-year
 * convention of the annual report's ITC notes). These are budget-rate USD
 * equivalents, not transaction-date USD expenditure.
 *
 * Do not use `chf.usdForLayout` of the expenditure JSON: it uses the UN
 * operational rate (1.2018 USD per CHF), not the budget rate. */

export type ChfBudgetRate = {
  /** CHF per USD. */
  chfPerUsd: number;
  /** The budget year of the rate (spending year + 1). */
  rateYear: number;
  symbol: string;
  url: string;
  location: string;
};

/** UN budget rates by budget year, with their source documents. */
const ratesByBudgetYear: Record<number, ChfBudgetRate> = {
  2026: {
    chfPerUsd: 0.7737,
    rateYear: 2026,
    symbol: "A/80/480",
    url: "https://documents.un.org/doc/undoc/gen/n25/276/53/pdf/n2527653.pdf#page=3",
    location: "paragraph 4: forward purchases for 2026",
  },
};

/** The spending year of the expenditure data these helpers convert. */
export const expenditureYear = 2025;

/** The rate for spending in `year`: the budget rate of the next year.
 * Throws when no rate is stored (add it here with its document symbol). */
export function chfBudgetRate(year = expenditureYear): ChfBudgetRate {
  const rate = ratesByBudgetYear[year + 1];
  if (!rate)
    throw new Error(
      `No UN budget CHF rate stored for ${year + 1} (spending year ${year})`,
    );
  return rate;
}

/** Swiss francs in US dollars at the UN budget rate. */
export function chfToUsd(chf: number, year = expenditureYear) {
  return chf / chfBudgetRate(year).chfPerUsd;
}
