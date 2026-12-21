/**
 * Pure logic of the sentence filter ("Results about any area for anyone
 * anywhere by any entity under any section"). No React here, so tests can run it with
 * `node --test` (see tests/sentence-filter.test.mjs).
 */
import type { ExplorerOption, ExplorerResult } from "@/lib/result-explorer";
import { globalLocation, unclassified } from "@/lib/result-explorer";
import { statusKind } from "@/lib/result-counts";
import { normalizeSearchText, searchTerms } from "@/lib/search-text";
import type { CountryRegion } from "@/lib/secretariat-context";

export type ResultKind = "performance" | "planned";

export type SentenceState = {
  /** null: all results. */
  kind: ResultKind | null;
  /** Priority area (area of work) name; null: any area. */
  topic: string | null;
  /** Beneficiary tag or `unclassified`; null: anyone. */
  who: string | null;
  /** Country code, `region:<name>`, `subregion:<name>`, `globalLocation` or
   * `unclassified`; null: anywhere. */
  where: string | null;
  /** Offices (`entity:<id>` keys), combined with OR; empty: any office.
   * URL `by`. */
  offices: string[];
  /** Budget structure (`part:II`, `section:3`, `entity:<id>`,
   * `programme:<entity>:<id>`), combined with OR; empty: any section. URL
   * `under`. */
  budget: string[];
  /** Free text. Entity acronyms, "section 3" and "part II" in it count as
   * offices and budget structure (see parseQuery). */
  query: string;
};

export type SentenceDimension = Exclude<keyof SentenceState, "query">;

export const emptySentence: SentenceState = {
  kind: null,
  topic: null,
  who: null,
  where: null,
  offices: [],
  budget: [],
  query: "",
};

/** True for an office key (`entity:<id>`): the keys of the entity slot. The
 * budget structure slot takes every budget key, entities included. */
export const isOfficeKey = (key: string) => key.startsWith("entity:");

/** The one Member States group. The four regional tags ("Member States in
 * Africa", …) are this group in the data (tagged-budget-results.ts); old
 * links with a region or "member-states" open it. */
export const memberStatesTag = "Member States";

/** A `for=` value of an older link → today's group: "member-states" and
 * "Member States in <region>" are "Member States". */
export function currentWho(value: string) {
  return value === "member-states" || /^member states in\b/i.test(value)
    ? memberStatesTag
    : value;
}
export const regionOrder = ["Africa", "Americas", "Asia", "Europe", "Oceania"];

export function isSentenceSet(state: SentenceState) {
  return (
    Boolean(state.kind || state.topic || state.who || state.where) ||
    state.offices.length > 0 ||
    state.budget.length > 0 ||
    state.query.trim().length > 0
  );
}

// ---- Places -----------------------------------------------------------------

/** All place keys of a result: its countries, their regions and subregions,
 * or `globalLocation` / `unclassified`. */
export function placeKeys(
  result: Pick<ExplorerResult, "locations">,
  regions: Record<string, CountryRegion>,
) {
  const keys = new Set<string>();
  if (result.locations === "global") keys.add(globalLocation);
  else if (!result.locations?.length) keys.add(unclassified);
  else
    for (const code of result.locations) {
      keys.add(code);
      const region = regions[code];
      if (region) {
        keys.add(`region:${region.region}`);
        keys.add(`subregion:${region.subregion}`);
      }
    }
  return keys;
}

// ---- Free text with structure -------------------------------------------------

export type QueryLookup = {
  /** Lower-case acronym → entity. */
  entities: Map<string, { id: string; code: string }>;
  /** Lower-case section number → name. */
  sections: Map<string, string>;
  /** Lower-case part number → title. */
  parts: Map<string, string>;
};

/** Reads entity acronyms ("dppa") in the query as offices and "section 3"
 * and "part II" as budget structure; the rest stays full text. As in the
 * sentence, offices combine with OR, budget keys with OR, and the two with
 * AND. Keys are lower case. */
export function parseQuery(query: string, lookup: QueryLookup) {
  const keys: string[] = [];
  const officeKeys: string[] = [];
  const labels: string[] = [];
  let text = query.replace(
    /\bsection\s+(\d+[a-z]?)\b/gi,
    (match, number: string) => {
      const name = lookup.sections.get(number.toLowerCase());
      if (!name) return match;
      keys.push(`section:${number.toLowerCase()}`);
      labels.push(`Section ${number.toUpperCase()} · ${name}`);
      return " ";
    },
  );
  text = text.replace(
    /\bpart\s+([ivxlcdm]+|\d+)\b/gi,
    (match, number: string) => {
      const title = lookup.parts.get(number.toLowerCase());
      if (!title) return match;
      keys.push(`part:${number.toLowerCase()}`);
      labels.push(`Part ${number.toUpperCase()} · ${title}`);
      return " ";
    },
  );
  const rest: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const entity = lookup.entities.get(word.toLowerCase());
    if (entity) {
      officeKeys.push(`entity:${entity.id}`.toLowerCase());
      labels.push(entity.code);
    } else rest.push(word);
  }
  return {
    offices: new Set(officeKeys),
    budget: new Set(keys),
    labels,
    text: rest.join(" "),
  };
}

export type ParsedQuery = ReturnType<typeof parseQuery>;

/** Results that contain every word of the free text and, when the query
 * names offices or budget structure, belong to one of the named offices
 * and to one of the named parts. */
export function searchResults<
  T extends Pick<ExplorerResult, "searchText" | "budgetKeys">,
>(results: T[], parsed: ParsedQuery) {
  const terms = searchTerms(parsed.text);
  const inAny = (result: T, keys: Set<string>) =>
    !keys.size || result.budgetKeys.some((key) => keys.has(key.toLowerCase()));
  return results.filter(
    (result) =>
      terms.every((term) => result.searchText.includes(term)) &&
      inAny(result, parsed.offices) &&
      inAny(result, parsed.budget),
  );
}

// ---- Choices ----------------------------------------------------------------

export type SentenceIndex = {
  /** Place keys by result id. */
  places: Map<string, Set<string>>;
};

export function buildSentenceIndex(
  results: Pick<ExplorerResult, "id" | "locations">[],
  regions: Record<string, CountryRegion>,
): SentenceIndex {
  return {
    places: new Map(
      results.map((result) => [result.id, placeKeys(result, regions)]),
    ),
  };
}

type Matchable = Pick<
  ExplorerResult,
  "id" | "achievement" | "priority" | "beneficiaries" | "budgetKeys"
>;

/** True when the result fits every choice, except the `omit` one. */
export function matchesChoices(
  result: Matchable,
  state: SentenceState,
  index: SentenceIndex,
  omit?: SentenceDimension,
) {
  const { kind, topic, who, where, offices, budget } = state;
  // "Achieved in 2025" or "New for 2027": the status rule of the cards
  // and the home page (D1, src/lib/result-counts.ts), not the record kind.
  if (omit !== "kind" && kind && statusKind(result) !== kind) return false;
  if (omit !== "topic" && topic && result.priority !== topic) return false;
  if (omit !== "who" && who) {
    const tags = result.beneficiaries;
    const ok = who === unclassified ? !tags.length : tags.includes(who);
    if (!ok) return false;
  }
  if (omit !== "where" && where && !index.places.get(result.id)?.has(where))
    return false;
  if (
    omit !== "offices" &&
    offices.length &&
    !offices.some((key) => result.budgetKeys.includes(key))
  )
    return false;
  if (
    omit !== "budget" &&
    budget.length &&
    !budget.some((key) => result.budgetKeys.includes(key))
  )
    return false;
  return true;
}

export type ChoiceCounts = {
  /** Results with every other choice applied (the "any" option). */
  total: number;
  /** Results per option value with every other choice applied. */
  map: Map<string, number>;
};
export type SentenceCounts = Record<SentenceDimension, ChoiceCounts>;

function tally(lists: Iterable<string>[]) {
  const map = new Map<string, number>();
  for (const list of lists)
    for (const value of new Set(list))
      map.set(value, (map.get(value) ?? 0) + 1);
  return map;
}

/** The matching results and, for each choice, how many results each of its
 * options would give together with the other current choices. `searched`
 * are the results that already match the free text (see searchResults). */
export function evaluateSentence<T extends Matchable>(
  searched: T[],
  state: SentenceState,
  index: SentenceIndex,
): { matches: T[]; counts: SentenceCounts } {
  const without = (dimension: SentenceDimension) =>
    searched.filter((result) =>
      matchesChoices(result, state, index, dimension),
    );
  const count = (
    rows: T[],
    values: (row: T) => Iterable<string>,
  ): ChoiceCounts => ({ total: rows.length, map: tally(rows.map(values)) });
  return {
    matches: searched.filter((result) => matchesChoices(result, state, index)),
    counts: {
      kind: count(without("kind"), (row) => [statusKind(row)]),
      topic: count(without("topic"), (row) => [row.priority]),
      who: count(without("who"), (row) =>
        row.beneficiaries.length ? row.beneficiaries : [unclassified],
      ),
      where: count(without("where"), (row) => index.places.get(row.id) ?? []),
      offices: count(without("offices"), (row) => row.budgetKeys),
      budget: count(without("budget"), (row) => row.budgetKeys),
    },
  };
}

/** Adds the value, or removes it when present; null clears all. */
export function toggleValue(values: string[], value: string | null) {
  if (value === null) return [];
  return values.includes(value)
    ? values.filter((entry) => entry !== value)
    : [...values, value];
}

// ---- Budget structure -----------------------------------------------------------

export type BudgetNodeKind = "part" | "section" | "entity" | "programme";

export type BudgetNode = {
  key: string;
  kind: BudgetNodeKind;
  /** "Part II", "Section 3", "DPPA", "Subprogramme 2". */
  number: string;
  /** "Political affairs", "Political and Peacebuilding Affairs", … */
  title: string;
  /** Lower-case text of the node itself that the tree search looks in. */
  search: string;
  parent?: string;
  children: string[];
  depth: number;
};

export type BudgetTree = {
  roots: string[];
  nodes: Map<string, BudgetNode>;
};

export type EntityNames = Map<
  string,
  { code: string; short: string; name: string }
>;

const nodeKind = (key: string): BudgetNodeKind | null => {
  const prefix = key.split(":")[0];
  return prefix === "part" ||
    prefix === "section" ||
    prefix === "entity" ||
    prefix === "programme"
    ? prefix
    : null;
};

/** "Section 3 · Political affairs" → ["Section 3", "Political affairs"]. */
function splitLabel(label: string) {
  const at = label.indexOf(" · ");
  return at < 0 ? [label, ""] : [label.slice(0, at), label.slice(at + 3)];
}

/** Part → Section → Entity → Subprogramme from the budget filter options
 * (components are left out), in the order of the options. */
export function buildBudgetTree(
  options: ExplorerOption[],
  entities: EntityNames,
): BudgetTree {
  const nodes = new Map<string, BudgetNode>();
  for (const option of options) {
    const kind = nodeKind(option.value);
    if (!kind) continue;
    let number: string;
    let title: string;
    if (kind === "entity") {
      const id = option.value.slice("entity:".length);
      const names = entities.get(id);
      number = names?.code ?? splitLabel(option.label)[0];
      title = names && names.short !== names.code ? names.short : "";
    } else {
      [number, title] = splitLabel(option.treeLabel ?? option.label);
    }
    const names =
      kind === "entity"
        ? entities.get(option.value.slice("entity:".length))
        : undefined;
    nodes.set(option.value, {
      key: option.value,
      kind,
      number,
      title,
      search: normalizeSearchText(
        [number, title, names?.name].filter(Boolean).join(" "),
      ),
      parent: option.parent,
      children: [],
      depth: 0,
    });
  }
  const roots: string[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent && nodes.get(node.parent);
    if (parent) parent.children.push(node.key);
    else {
      node.parent = undefined;
      roots.push(node.key);
    }
  }
  const setDepth = (key: string, depth: number) => {
    const node = nodes.get(key)!;
    node.depth = depth;
    for (const child of node.children) setDepth(child, depth + 1);
  };
  for (const root of roots) setDepth(root, 0);
  return { roots, nodes };
}

/** Keys of the node and its ancestors, from the root down. */
export function budgetPath(tree: BudgetTree, key: string) {
  const path: string[] = [];
  let node = tree.nodes.get(key);
  while (node) {
    path.unshift(node.key);
    node = node.parent ? tree.nodes.get(node.parent) : undefined;
  }
  return path;
}

const codeQuery =
  /^(?:(section|sec\.?|§)|(part)|(subprogramme|sp))\s*([0-9]+[a-z]?|[ivxlcdm]+)$/i;

/** Nodes to show for a search term: every match, its ancestors (expanded
 * so the match is visible) and its descendants (collapsed). Null when the
 * term is empty, i.e. show the whole tree.
 *
 * - "Section 3", "sec 3", "Part II", "SP 2" match the number exactly.
 * - Otherwise the term matches as a phrase in the node's own text.
 * - Only when no node has the phrase, each word may match the node or its
 *   ancestors ("dppa electoral"), with at least one word in the node.
 *
 * `ranked` lists the matches best first (exact code, then text starting
 * with the term, then the rest, each in tree order). */
export function searchBudgetTree(tree: BudgetTree, term: string) {
  const terms = searchTerms(term);
  if (!terms.length) return null;
  const phrase = terms.join(" ");
  const visible = new Set<string>();
  const expand = new Set<string>();
  const scored: { key: string; score: number }[] = [];

  const code = term.trim().match(codeQuery);
  if (code) {
    const kind: BudgetNodeKind = code[1]
      ? "section"
      : code[2]
        ? "part"
        : "programme";
    const number = code[4].toLowerCase();
    for (const node of tree.nodes.values())
      if (
        node.kind === kind &&
        node.number.toLowerCase().split(/\s+/).pop() === number
      )
        scored.push({ key: node.key, score: 0 });
  }
  if (!scored.length)
    for (const node of tree.nodes.values()) {
      const at = node.search.indexOf(phrase);
      if (at < 0) continue;
      const boundary = at === 0 || node.search[at - 1] === " ";
      scored.push({ key: node.key, score: at === 0 ? 1 : boundary ? 2 : 3 });
    }
  if (!scored.length)
    for (const node of tree.nodes.values()) {
      if (!terms.some((entry) => node.search.includes(entry))) continue;
      const text = budgetPath(tree, node.key)
        .map((key) => tree.nodes.get(key)!.search)
        .join(" ");
      if (terms.every((entry) => text.includes(entry)))
        scored.push({ key: node.key, score: 4 });
    }

  const addDescendants = (key: string) => {
    for (const child of tree.nodes.get(key)!.children) {
      visible.add(child);
      addDescendants(child);
    }
  };
  for (const { key } of scored) {
    const path = budgetPath(tree, key);
    for (const entry of path) visible.add(entry);
    for (const entry of path.slice(0, -1)) expand.add(entry);
    addDescendants(key);
  }
  // Array.sort is stable: equal scores keep the tree order.
  const ranked = scored
    .toSorted((a, b) => a.score - b.score)
    .map((entry) => entry.key);
  return { visible, expand, matches: new Set(ranked), ranked };
}

/** Readable text of one chosen budget key: "Section 3 · Political affairs",
 * "Part II · Political affairs", "DPPA", "DPPA · Electoral assistance". */
export function budgetKeyLabel(tree: BudgetTree, key: string) {
  const node = tree.nodes.get(key);
  if (!node) return key;
  if (node.kind === "entity") return node.number;
  if (node.kind === "programme") {
    const entity = node.parent ? tree.nodes.get(node.parent) : undefined;
    return entity
      ? `${entity.number} · ${node.title || node.number}`
      : `${node.number} · ${node.title}`;
  }
  return node.title ? `${node.number} · ${node.title}` : node.number;
}

/** Short text of a chosen key when several are chosen: "Section 3", "DPPA". */
export function budgetKeyShortLabel(tree: BudgetTree, key: string) {
  const node = tree.nodes.get(key);
  if (!node) return key;
  if (node.kind === "programme") {
    const entity = node.parent ? tree.nodes.get(node.parent) : undefined;
    return `${entity?.number ?? ""} ${node.number.replace("Subprogramme", "SP")}`.trim();
  }
  return node.number;
}

/** The text of the office blank: "any entity", one readable label,
 * up to three short labels, or "5 entities". */
export function officeDisplay(tree: BudgetTree, offices: string[]) {
  if (!offices.length) return "any entity";
  if (offices.length === 1) return budgetKeyLabel(tree, offices[0]);
  if (offices.length <= 3)
    return offices.map((key) => budgetKeyShortLabel(tree, key)).join(", ");
  return `${offices.length} entities`;
}

/** The text of the budget blank: "any section", one readable label, up to
 * three short labels, or "5 sections" ("5 budget parts" when they are not
 * all sections). */
export function budgetDisplay(tree: BudgetTree, keys: string[]) {
  if (!keys.length) return "any section";
  if (keys.length === 1) return budgetKeyLabel(tree, keys[0]);
  if (keys.length <= 3)
    return keys.map((key) => budgetKeyShortLabel(tree, key)).join(", ");
  return keys.every((key) => key.startsWith("section:"))
    ? `${keys.length} sections`
    : `${keys.length} budget parts`;
}

// ---- URL ---------------------------------------------------------------------

/** Query parameters of the sentence: show, about, for, in, by (offices,
 * repeated), under (budget structure, repeated), q. */
export const sentenceParamKeys = [
  "show",
  "about",
  "for",
  "in",
  "by",
  "under",
  "q",
];

export function slugify(text: string) {
  return normalizeSearchText(text)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const kindParam: Record<ResultKind, string> = {
  performance: "achieved",
  planned: "planned",
};

/** The sentence as query parameters; unset choices are absent. Topics are
 * written as the slug of their short name ("peace-and-security"). */
export function sentenceToParams(
  state: SentenceState,
  topicSlug: (topic: string) => string,
) {
  const params = new URLSearchParams();
  if (state.kind) params.set("show", kindParam[state.kind]);
  if (state.topic) params.set("about", topicSlug(state.topic));
  if (state.who)
    params.set("for", state.who === unclassified ? "none" : state.who);
  if (state.where)
    params.set(
      "in",
      state.where === globalLocation
        ? "global"
        : state.where === unclassified
          ? "none"
          : state.where,
    );
  for (const key of state.offices) params.append("by", key);
  for (const key of state.budget) params.append("under", key);
  if (state.query.trim()) params.set("q", state.query);
  return params;
}

/** The query parameters a sentence uses. Without the topic choice (a view
 * whose chapters are the topics), `about` is not one of them. */
export function sentenceKeys({ topic = true }: { topic?: boolean } = {}) {
  return topic
    ? sentenceParamKeys
    : sentenceParamKeys.filter((key) => key !== "about");
}

/** Reads the sentence from query parameters. Unknown values are ignored
 * (`topicFromSlug` returns undefined for an unknown topic). With
 * `topic: false`, `about` is ignored. `by` holds entities, `under` the
 * budget structure (entities in it included); older links put sections,
 * parts and subprogrammes in `by`, and they open under `under`. */
export function paramsToSentence(
  params: URLSearchParams,
  topicFromSlug: (slug: string) => string | undefined,
  { topic = true }: { topic?: boolean } = {},
): SentenceState {
  const show = params.get("show");
  const who = params.get("for");
  const where = params.get("in");
  const about = params.get("about");
  // `by`: entities; `under`: the budget structure, entities in it
  // included. A budget key in `by` (an older link) reads as `under`.
  const by = params.getAll("by").filter(Boolean);
  const under = params.getAll("under").filter(Boolean);
  return {
    kind:
      show === "achieved"
        ? "performance"
        : show === "planned"
          ? "planned"
          : null,
    topic: (topic && about && topicFromSlug(about)) || null,
    who: !who ? null : who === "none" ? unclassified : currentWho(who),
    where: !where
      ? null
      : where === "global"
        ? globalLocation
        : where === "none"
          ? unclassified
          : where,
    offices: [...new Set(by.filter(isOfficeKey))],
    budget: [...new Set([...by.filter((key) => !isOfficeKey(key)), ...under])],
    query: params.get("q") ?? "",
  };
}

/** `search` with `patch` merged in: a string sets a parameter, an array
 * sets it repeated, null removes it; other parameters (e.g. `view`) stay.
 * Returns "?…" or "" when nothing is left. */
export function mergeSearch(
  search: string,
  patch: Record<string, string | string[] | null>,
) {
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(patch)) {
    params.delete(key);
    if (value === null) continue;
    for (const entry of Array.isArray(value) ? value : [value])
      params.append(key, entry);
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** The sentence parameters as a patch for mergeSearch (absent ones null).
 * Only `keys` are patched; other parameters stay as they are. */
export function sentencePatch(
  params: URLSearchParams,
  keys: readonly string[] = sentenceParamKeys,
) {
  return Object.fromEntries(
    keys.map((key) => {
      const values = params.getAll(key);
      return [key, values.length ? values : null];
    }),
  );
}

/** Valid values of the choices, to drop unknown ones read from a URL. */
export type SentenceValues = {
  who: Set<string>;
  where: Set<string>;
  offices: Set<string>;
  budget: Set<string>;
};

/** The state without values that are not known choices (e.g. a mistyped
 * `in=africa` instead of `in=region:Africa`). */
export function sanitizeSentence(
  state: SentenceState,
  values: SentenceValues,
): SentenceState {
  return {
    ...state,
    who: state.who && values.who.has(state.who) ? state.who : null,
    where: state.where && values.where.has(state.where) ? state.where : null,
    offices: state.offices.filter((key) => values.offices.has(key)),
    budget: state.budget.filter((key) => values.budget.has(key)),
  };
}

/** A budget unit listed like an office but not one: no acronym and no
 * office word in its name ("Sectoral advisory services"). */
export function isBudgetLine(entity: { code: string; name: string }) {
  if (entity.code !== entity.name) return false;
  return !/\b(office|representative|envoy|adviser|advisor|coordinator|mission|department|commission|panel|committee|special|secretariat|centre|court|tribunal|mechanism|unit|board)\b/i.test(
    entity.name,
  );
}
