// Server only: the editorial ranking of lead results per priority area
// (data/featured-results-2027.json), resolved to the budget result ids of
// this build. Result ids are hashes that change at each import, so the file
// names each result by a stable key; every key must name exactly one
// record, in the area that lists it, or loading stops with an error.
import featured from "../../data/featured-results-2027.json";
import photos from "../../data/priority-area-photos.json";
import { indexedBudgetResults } from "./budget-result-index";
import { budgetEdition, budgetEntities } from "./programme-budget";

export type EditorialKey = {
  symbol: string;
  section: string;
  subprogramme: number | null;
  component: string | null;
  partKind: string;
  title: string;
};

export type EditorialEntry = {
  /** Area id: slug of the area's web title, as the story anchors use it. */
  area: string;
  /** Priority area name, as results carry it (`ExplorerResult.priority`). */
  priority: string;
  rank: number;
  /** Budget result id of this build. */
  id: string;
};

function slug(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const records = [...indexedBudgetResults.values()].flat();
const mainPriority = new Map(
  budgetEntities.map((entity) => [entity.id, entity.mainPriority]),
);

type IndexedRecord = (typeof records)[number];

/** The one record a key names; throws when it names none or several. */
export function resolveEditorialKey(
  key: EditorialKey,
  label: string,
  list: readonly IndexedRecord[] = records,
) {
  const found = list.filter(
    ({ result, location, reference }) =>
      result.symbol === key.symbol &&
      location.section === key.section &&
      (reference.context.subprogramme?.number ?? null) === key.subprogramme &&
      (location.component ?? null) === key.component &&
      result.part?.kind === key.partKind &&
      result.title === key.title,
  );
  if (found.length !== 1)
    throw new Error(
      `Editorial ranking: ${label} matches ${found.length} budget results (need exactly 1): ${key.title}`,
    );
  return found[0];
}

export type EditorialFile = {
  edition: string;
  areas: Record<string, { key: EditorialKey; area: string; rank: number }[]>;
};

/** Resolves every entry of the ranking file; throws on any key that names
 * no record or several, on an area mismatch, a gap in the ranks or a
 * result listed twice. */
export function loadEditorialEntries(file: EditorialFile): EditorialEntry[] {
  if (file.edition !== String(budgetEdition))
    throw new Error(
      `Editorial ranking is for ${file.edition}, the budget data for ${budgetEdition}`,
    );
  const priorityOf = new Map(
    photos.photos.map((photo) => [slug(photo.webTitle), photo.priority]),
  );
  const seen = new Set<string>();
  return Object.entries(file.areas).flatMap(([area, list]) => {
    const priority = priorityOf.get(area);
    if (!priority) throw new Error(`Editorial ranking: unknown area ${area}`);
    return list.map((entry, index) => {
      const label = `${area} #${entry.rank}`;
      if (entry.area !== area || entry.rank !== index + 1)
        throw new Error(`Editorial ranking: ${label} is out of place`);
      const { reference } = resolveEditorialKey(entry.key, label);
      if (mainPriority.get(reference.entity) !== priority)
        throw new Error(
          `Editorial ranking: ${label} belongs to ${mainPriority.get(reference.entity)}, not ${priority}`,
        );
      if (seen.has(reference.id))
        throw new Error(`Editorial ranking: ${label} is listed twice`);
      seen.add(reference.id);
      return { area, priority, rank: entry.rank, id: reference.id };
    });
  });
}

/** All ranked results, area by area in the file's order, rank 1 first. */
export const editorialEntries = loadEditorialEntries(featured as EditorialFile);

const rankById = new Map(
  editorialEntries.map((entry) => [entry.id, entry.rank]),
);

/** `{ editorialRank }` for a ranked result, else nothing: spread it into
 * an ExplorerResult. */
export function editorialRankOf(id: string): { editorialRank?: number } {
  const rank = rankById.get(id);
  return rank === undefined ? {} : { editorialRank: rank };
}
