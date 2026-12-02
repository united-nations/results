import { formatBudget } from "@un-eosg/ui/format-budget";
import { chfOf, moneyValue, type Money, type MoneyBasis } from "./money";

/** "$12.3M", or "$22.5M + CHF 109.4M": Swiss francs are never converted. */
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

/** E5: a money figure in two parts, so that Swiss francs are set as
 * smaller secondary text after the big $ figure: { main: "$22.5M",
 * secondary: "+ CHF 109.4M" }. Only francs: { main: "CHF 109.4M",
 * secondary: null }. Null when there is nothing to show. */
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
    ? `regular budget, spent in ${year}`
    : `spent in ${year}, all sources`;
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
  "Money of the programmes with matching results; where spending is reported only for a whole office, the whole office counts.";

/** Say this where Swiss francs can appear. */
export const chfNote =
  "Swiss francs (ITC) are shown as printed, not converted.";
