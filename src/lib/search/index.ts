/**
 * Site search: the record format of the search files and a pure matcher.
 * Ported from Open UN (src/lib/search/index.ts): `fold`, `SCORE`,
 * `prepare`, `scoreRecord` and `search` keep its rules. src/lib/search/
 * build-index.ts writes the files (static route handlers under
 * src/app/data/); the OmniSearch dialog loads them on first open.
 *
 * Names are matched (results, budget structure, deliverables,
 * organizations, countries, pages). The programme texts of the budget
 * (objectives, strategies, mandates and background) are a separate file,
 * searched as text with a snippet (src/lib/search/text.ts). No database
 * and no document store: all from the static data of this site.
 */

/** Group titles in their fixed order (ties between groups): the budget
 * structure first, as Open UN puts its structure (entities, budget) first. */
export const SEARCH_TYPES = {
  budget: "Budget structure",
  result: "UN Secretariat results",
  text: "Programme texts",
  deliverable: "Deliverables",
  organization: "UN System organizations",
  orgResult: "Organization results",
  country: "Countries and regions",
  area: "Areas of work",
  who: "Who benefits",
  // After places: a search for "Kosovo" or "Golan" finds the place first.
  mission: "Peacekeeping missions",
  page: "Pages",
} as const;

export type SearchType = keyof typeof SEARCH_TYPES;

/** Example queries of the empty dialog: real queries with hits
 * (tests/search.test.mjs). */
export const SEARCH_EXAMPLES = [
  "DPPA",
  "Section 24",
  "UNICEF",
  "Ghana",
  "climate",
];
export const SEARCH_TYPE_ORDER = Object.keys(SEARCH_TYPES) as SearchType[];

/**
 * A target: [path, key, value, label, ...more]. `path` is a page with its
 * trailing slash ("/secretariat/results/"), `key` and `value` the URL key
 * that opens the panel ("office", "3:dppa"; "" and "" for the page
 * itself), `label` names the view ("Results", "Deliverables") and `more`
 * holds further key, value pairs (a deliverable's office: "by",
 * "entity:dgacm").
 */
export type IndexTarget = [
  path: string,
  key: string,
  value: string,
  label: string,
  ...more: string[],
];

export interface SearchRecord {
  id: string;
  type: SearchType;
  label: string;
  /** Acronym, ISO code or section number, shown next to the label. */
  code?: string;
  aliases?: string[];
  /** One line under the label, e.g. "Section 3 · DPPA". */
  context?: string;
  /** Budget structure only: the id of the record above (section above an
   * office, office above a subprogramme). */
  parent?: string;
  /** First = default target. */
  targets: IndexTarget[];
}

export interface SearchIndex {
  records: SearchRecord[];
}

/** The URL keys of a target, the panel key first. */
export function targetParams(target: IndexTarget): [string, string][] {
  const [, key, value, , ...more] = target;
  if (more.length % 2) throw new Error(`Search target: ${target.join(" ")}`);
  const pairs: [string, string][] = key ? [[key, value]] : [];
  for (let index = 0; index < more.length; index += 2)
    pairs.push([more[index], more[index + 1]]);
  return pairs;
}

/** The URL of a target (no base path). */
export function targetHref(target: IndexTarget): string {
  const params = new URLSearchParams(targetParams(target));
  return params.size ? `${target[0]}?${params}` : target[0];
}

/** Routes that show the same page as another route: /secretariat/ renders
 * the Results page (src/app/secretariat/page.tsx). */
const ROUTE_ALIASES: Record<string, string> = {
  "/secretariat": "/secretariat/results",
};

function canonicalRoute(route: string): string {
  const bare = route.replace(/\/+$/, "") || "/";
  return ROUTE_ALIASES[bare] ?? bare;
}

/** True when a target's path shows the page the reader is on (`route`,
 * with or without its trailing slash), so a hit opens in place. */
export function sameRoute(path: string, route: string): boolean {
  return canonicalRoute(path) === canonicalRoute(route);
}

/** The Results page, filtered by a text query (the filter bar's ?q=). */
export const RESULTS_PATH = "/secretariat/results/";

export function resultsQueryTarget(query: string): IndexTarget {
  return [RESULTS_PATH, "q", query.trim(), "Results page"];
}

/** Lower case, no diacritics, punctuation as spaces, single spaces. */
export function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export const SCORE = {
  exactCode: 1000,
  exact: 900,
  prefix: 700,
  wordStart: 500,
  substring: 300,
} as const;

/** Inside-word matches only from this query length. */
export const SUBSTRING_MIN = 3;

/** Long labels (result statements): a hit in the first characters ranks
 * first within its score. */
export const EARLY_HIT = 40;

export interface PreparedRecord {
  record: SearchRecord;
  code: string;
  names: string[];
  words: string[][];
}

export function prepare(records: readonly SearchRecord[]): PreparedRecord[] {
  return records.map((record) => {
    const names = [record.label, ...(record.aliases ?? [])]
      .map(fold)
      .filter(Boolean);
    return {
      record,
      code: record.code ? fold(record.code) : "",
      names,
      words: names.map((name) => name.split(" ")),
    };
  });
}

/** Score of one record for a folded, non-empty query; 0 = no match. */
export function scoreRecord(item: PreparedRecord, query: string): number {
  if (item.code && item.code === query) return SCORE.exactCode;
  let best = 0;
  const tokens = query.split(" ");
  item.names.forEach((name, index) => {
    if (name === query) best = Math.max(best, SCORE.exact);
    else if (name.startsWith(query)) best = Math.max(best, SCORE.prefix);
    else if (
      tokens.every((token) =>
        item.words[index].some((word) => word.startsWith(token)),
      )
    )
      best = Math.max(best, SCORE.wordStart);
    else if (query.length >= SUBSTRING_MIN && name.includes(query))
      best = Math.max(best, SCORE.substring);
  });
  if (!best && item.code.startsWith(query)) best = SCORE.prefix;
  return best;
}

/** True when the first query word starts a word in the first EARLY_HIT
 * characters of the label. */
function earlyHit(item: PreparedRecord, query: string) {
  const first = query.split(" ")[0];
  const label = item.names[0] ?? "";
  const at = ` ${label}`.indexOf(` ${first}`);
  return at >= 0 && at < EARLY_HIT;
}

export interface SearchGroup {
  type: SearchType;
  title: string;
  /** Score of the best hit (groups sort by it). */
  best: number;
  total: number;
  records: SearchRecord[];
}

/**
 * Results grouped by type; groups in order of their best hit, then
 * SEARCH_TYPE_ORDER. Within a group: score, then an early hit in the
 * label, then shorter label, then label.
 */
export function search(
  prepared: readonly PreparedRecord[],
  rawQuery: string,
): SearchGroup[] {
  const query = fold(rawQuery);
  if (!query) return [];
  const hits = prepared
    .map((item) => ({ item, score: scoreRecord(item, query) }))
    .filter((hit) => hit.score > 0)
    .map((hit) => ({ ...hit, early: earlyHit(hit.item, query) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.early) - Number(a.early) ||
        a.item.record.label.length - b.item.record.label.length ||
        a.item.record.label.localeCompare(b.item.record.label, "en"),
    );
  const groups = new Map<
    SearchType,
    { best: number; records: SearchRecord[] }
  >();
  for (const { item, score } of hits) {
    const group = groups.get(item.record.type);
    if (group) group.records.push(item.record);
    else groups.set(item.record.type, { best: score, records: [item.record] });
  }
  return sortGroups(
    [...groups.entries()].map(([type, group]) => ({
      type,
      title: SEARCH_TYPES[type],
      best: group.best,
      total: group.records.length,
      records: group.records,
    })),
  );
}

/** Groups by best score, then in SEARCH_TYPE_ORDER. */
export function sortGroups<T extends { type: SearchType; best: number }>(
  groups: T[],
): T[] {
  return groups.sort(
    (a, b) =>
      b.best - a.best ||
      SEARCH_TYPE_ORDER.indexOf(a.type) - SEARCH_TYPE_ORDER.indexOf(b.type),
  );
}

/**
 * The budget hits as an indented tree: each hit under its ancestors
 * (section → office → subprogramme). An ancestor shows once, also when
 * it is not a hit itself (then `hit` is false). Trees and children keep
 * the order of their first hit. Throws on a parent id that is not in
 * `byId` (a broken index must show).
 */
export function budgetTree(
  hits: readonly SearchRecord[],
  byId: ReadonlyMap<string, SearchRecord>,
): { record: SearchRecord; depth: number; hit: boolean; path: string[] }[] {
  type Node = { record: SearchRecord; hit: boolean; children: Node[] };
  const nodes = new Map<string, Node>();
  const roots: Node[] = [];
  const hitIds = new Set(hits.map((record) => record.id));
  const nodeOf = (record: SearchRecord): Node => {
    const known = nodes.get(record.id);
    if (known) return known;
    const node: Node = { record, hit: hitIds.has(record.id), children: [] };
    nodes.set(record.id, node);
    if (record.parent) {
      const parent = byId.get(record.parent);
      if (!parent)
        throw new Error(`Search index: ${record.id} has no ${record.parent}`);
      nodeOf(parent).children.push(node);
    } else roots.push(node);
    return node;
  };
  for (const record of hits) nodeOf(record);
  const rows: {
    record: SearchRecord;
    depth: number;
    hit: boolean;
    path: string[];
  }[] = [];
  const walk = (node: Node, depth: number, path: string[]) => {
    rows.push({ record: node.record, depth, hit: node.hit, path });
    for (const child of node.children)
      walk(child, depth + 1, [...path, node.record.label]);
  };
  for (const root of roots) walk(root, 0, []);
  return rows;
}
