import {
  filterExplorerResults,
  emptyExplorerFilters,
  type ExplorerOptions,
  type ExplorerResult,
} from "@/lib/result-explorer";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
import type { ProgrammeUnit } from "../shared/units";

export type ReaderFilter = { query: string; beneficiary: string | null };

export const emptyReaderFilter: ReaderFilter = { query: "", beneficiary: null };

/** A query read as structure: entity acronyms (OR), "section 3", "part II". */
export type StructuredQuery = { keys: string[]; labels: string[] };

export function entityCodeIndex(context: SecretariatContext) {
  const index = new Map<string, string[]>();
  for (const entity of Object.values(context.entities)) {
    if (!entity.code) continue;
    const code = entity.code.toLowerCase();
    index.set(code, [...(index.get(code) ?? []), entity.id]);
  }
  return index;
}

export function parseStructuredQuery(
  query: string,
  codes: Map<string, string[]>,
  options: ExplorerOptions,
): StructuredQuery | null {
  const text = query.trim().replace(/\s+/g, " ");
  if (!text) return null;
  const labels = new Map(
    options.budget.map((option) => [option.value, option.label]),
  );
  const known = (keys: string[]) => keys.filter((key) => labels.has(key));
  const section = text.match(/^(?:section|sect\.?|s\.)\s*(\d{1,2}[a-z]?)$/i);
  const part = text.match(/^part\s+([ivxlcdm]+)$/i);
  let keys: string[] = [];
  if (section) keys = known([`section:${section[1].toUpperCase()}`]);
  else if (part) keys = known([`part:${part[1].toUpperCase()}`]);
  else {
    const tokens = text.toLowerCase().split(" ");
    if (tokens.every((token) => codes.has(token)))
      keys = known(
        [...new Set(tokens.flatMap((token) => codes.get(token)!))].map(
          (id) => `entity:${id}`,
        ),
      );
  }
  if (!keys.length) return null;
  // Entities read best by acronym; sections and parts by number and title.
  return {
    keys,
    labels: keys.map((key) =>
      key.startsWith("entity:")
        ? labels.get(key)!.split(" · ")[0]
        : labels.get(key)!,
    ),
  };
}

export function matchResults(
  results: ExplorerResult[],
  filter: ReaderFilter,
  structured: StructuredQuery | null,
) {
  const filters = {
    ...emptyExplorerFilters,
    beneficiary: filter.beneficiary ? [filter.beneficiary] : [],
    budget: structured?.keys ?? [],
  };
  return filterExplorerResults(
    results,
    filters,
    structured ? "" : filter.query,
  );
}

/** A programme matches by its own name or entity as well as by its results. */
export function unitMatchesText(unit: ProgrammeUnit, query: string) {
  const terms = searchTerms(query);
  if (!terms.length) return false;
  const text = normalizeSearchText(
    [unit.name, unit.entity.name, unit.entity.code].filter(Boolean).join(" "),
  );
  return terms.every((term) => text.includes(term));
}
