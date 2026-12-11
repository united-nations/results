/**
 * The rows of the search dialog (pure, so node tests can check what the
 * dialog shows and selects): the groups of a query in their order, at
 * most PER_GROUP hits per group unless the reader asked for all, the
 * budget hits under their ancestors, and the programme-text hits.
 */
import {
  budgetTree,
  search,
  sortGroups,
  SEARCH_TYPES,
  type PreparedRecord,
  type SearchRecord,
  type SearchType,
} from "./index";
import {
  searchTexts,
  TEXT_SCORE,
  type PreparedText,
  type TextHit,
} from "./text";

export const PER_GROUP = 5;

export interface DialogRow {
  record: SearchRecord;
  /** 0, or the level under a section (1) and an office (2). */
  depth: number;
  /** False for an ancestor that only frames a hit. */
  hit: boolean;
  /** The labels of the ancestors (for screen readers). */
  path: string[];
}

export type DialogGroup =
  | {
      kind: "records";
      type: SearchType;
      title: string;
      best: number;
      total: number;
      rows: DialogRow[];
    }
  | {
      kind: "texts";
      type: "text";
      title: string;
      best: number;
      total: number;
      hits: TextHit[];
    };

export function dialogGroups({
  prepared,
  texts,
  query,
  all,
  budgetById,
}: {
  prepared: readonly PreparedRecord[];
  /** Null while the texts are not loaded. */
  texts: readonly PreparedText[] | null;
  query: string;
  /** Groups the reader opened with "Show all". */
  all: ReadonlySet<SearchType>;
  budgetById: ReadonlyMap<string, SearchRecord>;
}): DialogGroup[] {
  const groups: DialogGroup[] = search(prepared, query).map((group) => {
    const records = all.has(group.type)
      ? group.records
      : group.records.slice(0, PER_GROUP);
    return {
      kind: "records",
      type: group.type,
      title: group.title,
      best: group.best,
      total: group.total,
      rows:
        group.type === "budget"
          ? budgetTree(records, budgetById)
          : records.map((record) => ({
              record,
              depth: 0,
              hit: true,
              path: [],
            })),
    };
  });
  const hits = texts ? searchTexts(texts, query) : [];
  if (hits.length)
    groups.push({
      kind: "texts",
      type: "text",
      title: SEARCH_TYPES.text,
      best: hits[0].phrase ? TEXT_SCORE.phrase : TEXT_SCORE.words,
      total: hits.length,
      hits: all.has("text") ? hits : hits.slice(0, PER_GROUP),
    });
  return sortGroups(groups);
}

/** The cmdk value of the row a new query selects: the first hit, never a
 * grey ancestor above it. Null without hits. */
export function firstHitValue(groups: readonly DialogGroup[]): string | null {
  const first = groups[0];
  if (!first) return null;
  if (first.kind === "texts") return `text:${first.hits[0].record.id}`;
  const row = first.rows.find((entry) => entry.hit);
  if (!row) throw new Error(`Search group ${first.type} has no hit`);
  return `hit:${row.record.id}`;
}
