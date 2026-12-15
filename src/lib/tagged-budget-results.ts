import tags from "../../data/oict-result-tags-2027.json";
import tagOverrides from "../../data/result-tag-overrides.json";
import {
  indexedBudgetResults,
  type BudgetResultReference,
} from "./budget-result-index";
import { budgetEntities } from "./programme-budget";
import {
  applyTagOverrides,
  type TagKey,
  type TagOverride,
  type TagValues,
} from "./result-tag-overrides";

export type TaggedResultSummary = BudgetResultReference & {
  beneficiaries: string[];
  locations: string[] | "global";
};

export type TaggedEntity = {
  id: string;
  code: string | null;
  name: string;
  results: TaggedResultSummary[];
};

const budgetEntityIds = new Set(budgetEntities.map(({ id }) => id));

/** The one beneficiary group for Member States. The tags name four
 * regions ("Member States in Africa", …); the site shows one group (owner,
 * 15 Dec 2026). The region stays findable through the place filter: each
 * of these results has a country of that region in its places (checked on
 * 15 Dec 2026; 3 are tagged "global" by review), so the region is not lost. */
export const memberStatesTag = "Member States";

/** "Member States in Africa" → "Member States"; other tags unchanged. */
export function beneficiaryGroup(tag: string) {
  return /^member states in\b/i.test(tag.trim()) ? memberStatesTag : tag;
}

/** The beneficiary tags of a result with the regional Member States tags
 * as one group, each group once, in the order of the tags. */
export function groupBeneficiaries(tags: readonly string[]) {
  return [...new Set(tags.map(beneficiaryGroup))];
}

const allEntries = [...indexedBudgetResults.values()].flat();
const keyOf = (entry: (typeof allEntries)[number]): TagKey => ({
  symbol: entry.symbol,
  section: entry.location.section,
  subprogramme: entry.reference.context.subprogramme?.number ?? null,
  partKind: entry.kind,
  title: entry.result.title,
});

// Each raw tag row with its budget result and the stable key that the
// reviewed overrides use. A row of an office the budget does not have
// (e.g. an office id renamed by a re-import) stops the build: its tags
// would vanish from "For whom" and "Where".
const tagged = new Map<(typeof allEntries)[number], TagValues>();
for (const tag of tags) {
  if (!budgetEntityIds.has(tag.entity))
    throw new Error(
      `Tagged result ${tag.id} names the office "${tag.entity}", which the budget does not have. Run scripts/match-oict-results.mjs after updating the budget.`,
    );
  const matches = (indexedBudgetResults.get(tag.entity) ?? []).filter(
    ({ kind, symbol, result }) =>
      kind === tag.kind && symbol === tag.symbol && result.title === tag.title,
  );
  if (matches.length !== 1 || tagged.has(matches[0])) {
    throw new Error(
      `Cannot resolve tagged result ${tag.id}. Run scripts/match-oict-results.mjs after updating the budget.`,
    );
  }
  tagged.set(matches[0], {
    beneficiaries: tag.beneficiaries,
    locations:
      tag.locations === "global" ? "global" : (tag.locations as string[]),
  });
}

// Every budget result, with its raw tag or null when it has no tag row; the
// overrides can add a tag to such a result (see result-tag-overrides.ts).
const rows = allEntries.map((entry) => ({
  entity: entry.reference.entity,
  entry,
  key: keyOf(entry),
  tag: tagged.get(entry) ?? null,
}));

// The JSON shape is checked field by field in applyTagOverrides.
const corrected = applyTagOverrides(
  rows,
  tagOverrides.overrides as unknown as TagOverride[],
);

const rowsByEntity = Map.groupBy(
  rows.flatMap((row, i) => {
    const tag = corrected[i];
    return tag ? [{ ...row, tag }] : [];
  }),
  ({ entity }) => entity,
);
export const taggedEntities: TaggedEntity[] = [];

for (const { id, code, name } of budgetEntities) {
  const entityRows = rowsByEntity.get(id);
  if (!entityRows) continue;
  const results = entityRows.map(({ entry, tag }): TaggedResultSummary => {
    const beneficiaries = groupBeneficiaries(tag.beneficiaries);
    return {
      ...entry.reference,
      beneficiaries,
      locations: tag.locations,
      cardMetadata: {
        entity: { name, code },
        beneficiaries,
        locations: tag.locations,
      },
    };
  });
  taggedEntities.push({ id, code, name, results });
}
