import { formatBudget } from "@un-eosg/ui/format-budget";
import { chfBudgetRate } from "./chf-rate";
import { chfOf, moneyValue, type Money, type MoneyBasis } from "./money";

/** "$12.3M". Money is in US dollars (ITC's francs are converted at the rate of the budget document); a CHF part shows only if a caller passes francs. */
export function formatMoney(usd: number, chf = 0) {
  if (chf <= 0) return formatBudget(usd);
  const francs = `CHF ${formatBudget(chf).replace("$", "")}`;
  return usd > 0 ? `${formatBudget(usd)} + ${francs}` : francs;
}

/** A Money on a basis, formatted; null when there is nothing to show. */
export function formatMoneyOn(money: Money | null, basis: MoneyBasis = "all") {
  if (!money) return null;
  return formatMoney(moneyValue(money, basis), chfOf(money, basis));
}

/** A money figure as { main, secondary }. Since the CHF conversion
 * (round 5) every Money is one US dollar figure, so `secondary` is always
 * null; the API stays for its callers. Null when there is nothing to show. */
export function moneyParts(
  money: Money | null,
  basis: MoneyBasis = "all",
): { main: string; secondary: string | null } | null {
  if (!money) return null;
  const usd = moneyValue(money, basis);
  const chf = chfOf(money, basis);
  if (usd <= 0 && chf <= 0) return null;
  const francs = chf > 0 ? `CHF ${formatBudget(chf).replace("$", "")}` : null;
  if (usd <= 0) return { main: francs!, secondary: null };
  return {
    main: formatBudget(usd),
    secondary: francs ? `+ ${francs}` : null,
  };
}

/** Words under a money figure: which money it is. */
export function moneyWords(basis: MoneyBasis, year: number) {
  return basis === "regular"
    ? `regular-budget expenditure, ${year}`
    : `expenditure in ${year}, all sources`;
}

/** "Regular budget $4.5M · Voluntary $0.9M": the parts that are not zero. */
export function moneySplit(money: Money) {
  return [
    money.regular > 0 && `Regular budget ${formatMoney(money.regular)}`,
    money.otherAssessed > 0 &&
      `Other assessed ${formatMoney(money.otherAssessed)}`,
    (money.voluntary > 0 || money.chf > 0) &&
      `Voluntary ${formatMoney(money.voluntary, money.chf)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Name of the money that no programme with results covers. */
export const officeRestLabel = "Reported for the office as a whole";

/** Say this wherever peacekeeping is mentioned next to money. */
export const peacekeepingNote =
  "Peacekeeping operations have their own budget and are not included.";

/** Say this where a filtered selection shows money. */
export const filteredMoneyNote =
  "Money of the programmes with matching results; where expenditure is reported only for a whole office, the whole office counts.";

const rate = chfBudgetRate();

/** Say this where ITC money appears. */
export const chfNote = `ITC reports in Swiss francs; converted at the rate the budget applies to 2025 spending (CHF ${rate.chfPerUsd} per US dollar, ${rate.symbol}).`;
