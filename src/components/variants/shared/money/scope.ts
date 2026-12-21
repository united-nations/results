/* C1: every money figure says which money it is, in the same words on
 * every page. Use these constants; do not write your own variants. */

import type { ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import { formatMoneyOn } from "./format";
import {
  addMoney,
  allocationMoney,
  checkBudgetYear,
  noMoney,
  officeLine,
  selectionMoney,
  subtractMoney,
  sumMoney,
  type Money,
} from "./money";

/** The scope of a money figure, in words. */
export const moneyScope = {
  /** S-all: the sum of all budget sections (Home). */
  all: "All UN Secretariat expenditure in 2025 (programme budget, all funding sources; peacekeeping not included; ITC's Swiss francs converted at the rate of the budget document)",
  /** S-results: selectionMoney over all results (results views). */
  results: "Expenditure of the entities with results in 2025",
  /** A filtered selection in the results views. */
  matching: "Expenditure of the programmes with matching results in 2025",
  /** UN System figures (organizations page, home UN System card). */
  ceb: "As reported to the UN System Chief Executives Board (CEB)",
} as const;

/** Under an S-results total: what it leaves out. `all` is allSecretariatMoney. */
export function resultsScopeNote(all: Money) {
  return `Entities with no results in this budget are not included (all UN Secretariat expenditure: ${formatMoneyOn(all)}).`;
}

/** On the UN Secretariat card of the UN System pages. */
export const cebSecretariatNote =
  "CEB scope differs from the programme budget.";

/** Where UNHCR or UNRWA money appears next to UN System data. */
export const separateOrganizationsNote =
  "UNHCR and UNRWA are sections of the UN Secretariat budget and also separate organizations in CEB data.";

/** A region figure from the annual report: quote it as the report's own
 * figure, never next to programme totals as if comparable. */
export function annualReportQuote(text: string) {
  return `Annual report: ${text}, including peacekeeping`;
}

/** "expenditure reported only for the whole department" (the entity's
 * own noun, entityNoun). */
export function officeOnlyPhrase(noun: string) {
  return `expenditure reported only for the whole ${noun}`;
}

/** One phrase each, in every view, for a programme without a figure. */
export const noMoneyPhrase = {
  /** Only the whole budget section reports spending (Section 23). */
  sectionOnly: "expenditure reported only for the whole budget section",
  /** Nothing above zero is reported. */
  none: "no reported expenditure",
} as const;

/** E5: "Expenditure reported only for the whole office (OHCHR:
 * $454.5M)", with the entity's own noun ("department", "mission").
 * `total` must be officeTotal (the whole entity), never the rest. */
export function officeOnlyText(
  officeLabel: string,
  noun: string,
  total: Money,
) {
  return `Expenditure reported only for the whole ${noun} (${officeLabel}: ${formatMoneyOn(total)})`;
}

/** "Spending reported only for the whole budget section (Section 23,
 * Regular programme of technical cooperation: $44.3M)". */
export function sectionOnlyText(section: {
  label: string;
  name: string;
  money: Money;
}) {
  return `Expenditure reported only for the whole budget section (${section.label}, ${section.name}: ${formatMoneyOn(section.money)})`;
}

/** S-all: the sum of all budget sections, or null when none is reported. */
export function allSecretariatMoney(budget: SecretariatBudget): Money | null {
  checkBudgetYear(budget);
  return sumMoney(Object.values(budget.sections).map(allocationMoney));
}

/** The seven separately governed entities: their own governing bodies and
 * mostly voluntary funding, with a section in the programme budget. */
export const separatelyGovernedEntities = [
  { id: "unhcr", label: "UNHCR" },
  { id: "unep", label: "UNEP" },
  { id: "unrwa", label: "UNRWA" },
  { id: "un-women", label: "UN-Women" },
  { id: "unodc", label: "UNODC" },
  { id: "un-habitat", label: "UN-Habitat" },
  { id: "itc", label: "ITC" },
] as const;

/** Labels of the two parts of the Secretariat total. */
export const splitLabels = {
  core: "UN Secretariat",
  separatelyGoverned:
    "Voluntary funding of UNHCR, UNEP, UNRWA, UN-Women, UNODC, UN-Habitat and ITC",
  /** One line under the split. */
  note: "These seven entities have their own governing bodies; their voluntary funding is in the programme budget but is not core UN Secretariat money.",
} as const;

export type SecretariatSplit = {
  /** Everything except the voluntary funding of the seven entities. */
  core: Money;
  /** The voluntary (extrabudgetary) funding of the seven entities. */
  separatelyGoverned: Money;
  /** Each entity's voluntary funding. */
  entities: { id: string; label: string; money: Money }[];
};

/** The Secretariat total in two parts: "Secretariat" (core) and the
 * voluntary funding of the separately governed entities. core +
 * separatelyGoverned = allSecretariatMoney. */
export function secretariatSplit(budget: SecretariatBudget): SecretariatSplit {
  const all = allSecretariatMoney(budget);
  if (!all) throw new Error("Money: no Secretariat spending reported");
  const entities = separatelyGovernedEntities.map((entity) => {
    const line = officeLine(budget, entity.id);
    if (!line || line.voluntary <= 0)
      throw new Error(
        `Money: no voluntary funding reported for ${entity.label}`,
      );
    return {
      id: entity.id,
      label: entity.label,
      money: { ...noMoney, usd: line.voluntary, voluntary: line.voluntary },
    };
  });
  const separatelyGoverned = entities.reduce(
    (sum, entity) => addMoney(sum, entity.money),
    noMoney,
  );
  return {
    core: subtractMoney(all, separatelyGoverned),
    separatelyGoverned,
    entities,
  };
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
