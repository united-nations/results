/* C1: every money figure says which money it is, in the same words on
 * every page. Use these constants; do not write your own variants. */

import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import { formatMoneyOn } from "./format";
import { allocationMoney, selectionMoney, sumMoney, type Money } from "./money";

/** The scope of a money figure, in words. */
export const moneyScope = {
  /** S-all: the sum of all budget sections (Home). */
  all: "All Secretariat spending in 2025 (programme budget, all funding sources; peacekeeping not included)",
  /** S-results: selectionMoney over all results (results views). */
  results: "Spending of the offices with results in 2025",
  /** A filtered selection in the results views. */
  matching: "Spending of the programmes with matching results in 2025",
  /** UN System figures (organizations page, home UN System card). */
  ceb: "As reported to the UN System Chief Executives Board (CEB)",
} as const;

/** Under an S-results total: what it leaves out. `all` is allSecretariatMoney. */
export function resultsScopeNote(all: Money) {
  return `Offices with no results in this budget are not included (all Secretariat spending: ${formatMoneyOn(all)}).`;
}

/** On the UN Secretariat card of the UN System pages. */
export const cebSecretariatNote =
  "CEB scope differs from the programme budget.";

/** Where UNHCR or UNRWA money appears next to UN System data. */
export const separateOrganizationsNote =
  "UNHCR and UNRWA are sections of the Secretariat budget and also separate organizations in CEB data.";

/** A region figure from the annual report: quote it as the report's own
 * figure, never next to programme totals as if comparable. */
export function annualReportQuote(text: string) {
  return `Annual report: ${text}, including peacekeeping`;
}

/** One phrase each, in every view, for a programme without a figure. */
export const noMoneyPhrase = {
  /** The office reports spending only as a whole. */
  officeOnly: "spending reported only for the whole office",
  /** Only the whole budget section reports spending (Section 23). */
  sectionOnly: "spending reported only for the whole budget section",
  /** Nothing above zero is reported. */
  none: "no reported spending",
} as const;

/** E5: "Spending reported only for the whole office (OHCHR: $454.5M)".
 * `total` must be officeTotal (the whole office), never the rest. */
export function officeOnlyText(officeLabel: string, total: Money) {
  return `Spending reported only for the whole office (${officeLabel}: ${formatMoneyOn(total)})`;
}

/** "Spending reported only for the whole budget section (Section 23,
 * Regular programme of technical cooperation: $44.3M)". */
export function sectionOnlyText(section: {
  label: string;
  name: string;
  money: Money;
}) {
  return `Spending reported only for the whole budget section (${section.label}, ${section.name}: ${formatMoneyOn(section.money)})`;
}

/** S-all: the sum of all budget sections, or null when none is reported. */
export function allSecretariatMoney(budget: SecretariatBudget): Money | null {
  return sumMoney(Object.values(budget.sections).map(allocationMoney));
}

/** S-results: the money of all offices that have results. */
export function resultsMoney(
  budget: SecretariatBudget,
  results: ExplorerResult[],
): Money | null {
  return selectionMoney({
    budget,
    results,
    universe: results,
    filtered: false,
  });
}
