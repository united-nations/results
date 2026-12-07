import type { ExplorerResult } from "@/lib/result-explorer";
import type {
  ProgrammeUnitContext,
  SecretariatContext,
} from "@/lib/secretariat-context";
import { programmeUnitKey } from "@/lib/secretariat-context";
import {
  resultGroupBudget,
  type SecretariatBudget,
} from "@/lib/secretariat-budget";
import {
  resultGroupMandates,
  type SecretariatMandates,
} from "@/lib/secretariat-mandates";

/** A subprogramme, or an entity without subprogrammes, with its results.
 * This is the lowest level that has money, mandates, objective and strategy. */
export type ProgrammeUnit = ProgrammeUnitContext & {
  entity: { id: string; code: string | null; name: string };
  priority: string;
  section?: ExplorerResult["budgetSection"];
  part?: ExplorerResult["budgetPart"];
  results: ExplorerResult[];
  /** Results ordered with the most telling first (see headlineOrder). */
  headline: ExplorerResult;
};

/** Achieved results before planned ones, results with a measure or figure
 * before narrative-only ones; otherwise keep the budget order. */
export function headlineOrder(results: ExplorerResult[]) {
  const score = (result: ExplorerResult) =>
    (result.kind === "performance" ? 0 : 2) + (result.thumbnail ? 0 : 1);
  return results
    .map((result, index) => ({ result, index }))
    .sort((a, b) => score(a.result) - score(b.result) || a.index - b.index)
    .map(({ result }) => result);
}

export function buildProgrammeUnits(
  results: ExplorerResult[],
  context: SecretariatContext,
): ProgrammeUnit[] {
  const groups = Map.groupBy(results, programmeUnitKey);
  return [...groups].map(([key, unitResults]) => {
    const first = unitResults[0];
    const unit = context.units[key] ?? {
      key,
      entityId: first.reference.entity,
      name: first.reference.context.entity.name,
      objective: null,
      strategy: null,
    };
    const entity = first.reference.context.entity;
    const ordered = headlineOrder(unitResults);
    return {
      ...unit,
      entity: { id: entity.id, code: entity.code ?? null, name: entity.name },
      priority: first.priority,
      section: first.budgetSection,
      part: first.budgetPart,
      results: ordered,
      headline: ordered[0],
    };
  });
}

/** Money and mandates of a set of results, counted once per allocation. */
export function unitFunding(
  budget: SecretariatBudget,
  mandates: SecretariatMandates,
  results: ExplorerResult[],
) {
  return {
    money: resultGroupBudget(budget, results),
    mandates: resultGroupMandates(mandates, results),
  };
}

export function resultKindLabel(result: ExplorerResult, edition: number) {
  return result.kind === "performance"
    ? `Achieved in ${edition - 2}`
    : `Planned for ${edition}`;
}

/** "DPPA" or the full name when an entity has no abbreviation. */
export function entityLabel(entity: { code?: string | null; name: string }) {
  return entity.code && entity.code !== entity.name ? entity.code : entity.name;
}

/** Readable short form of a long office name, made by rule (no new data):
 * "Office of the Special Envoy of the Secretary-General for Yemen" →
 * "Special Envoy for Yemen". Names without such phrases stay unchanged.
 * "Support to the …" stays: without it the support office reads as the
 * body it supports ("Support to the Security Council Committee …", A15). */
export function shortEntityName(name: string) {
  const short = name
    .replace(/^Office of the /i, "")
    .replace(/\s+(?:of|to) the Secretary-General(?=\s|$)/i, "")
    .replace(/^United Nations (?!Office\b)(?=\S)/, "")
    .replace(/\s+/g, " ")
    .trim();
  return short ? short[0].toUpperCase() + short.slice(1) : name;
}
