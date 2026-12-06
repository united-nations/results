import { normalizeSearchText } from "@/lib/search-text";
import {
  hasReport2025,
  namesDocument,
  type EntityResults,
  type Highlight,
  type OtherBody,
} from "@/lib/system-results";
import {
  categoryColor,
  entities,
  entitySearchText,
  groupsByLens,
  snapshot,
  type Entity,
} from "../system-orgs/model";

export type Show = "all" | "highlights" | "report";

/** A card: the organization (CEB snapshot) and its results. */
export type Card = { entity: Entity; results: EntityResults };

/** The System Chart types. `id` is the Organizations page's group key
 * (?group=system-funds-and-programmes), so links carry over. */
export const types = groupsByLens.system.map((group, index) => ({
  id: group.id,
  key: snapshot.categories[index].key,
  label: group.short,
  count: group.members.length,
}));

/** Colour of a card on this page: its System Chart type (not a Goal). */
export const cardColor = (entity: Entity) => categoryColor(entity.category);

/** Cards in the order of the Organizations page (largest spending first). */
export function buildCards(results: readonly EntityResults[]): Card[] {
  const byCode = new Map(results.map((item) => [item.code, item]));
  return entities.map((entity) => {
    const item = byCode.get(entity.code);
    if (!item) throw new Error(`No results data for ${entity.code}`);
    return { entity, results: item };
  });
}

export type Filters = { terms: string[]; type: string | null; show: Show };

const cardText = new Map<string, string>();
function textOf(card: Card) {
  let text = cardText.get(card.entity.code);
  if (text === undefined) {
    text = [
      entitySearchText(card.entity),
      normalizeSearchText(card.results.report.title ?? ""),
      ...card.results.highlights2024.map((record) => record.searchText),
      ...card.results.highlights2024.map((record) =>
        (record.department ?? "").toLowerCase(),
      ),
    ].join(" ");
    cardText.set(card.entity.code, text);
  }
  return text;
}

export function cardMatches(card: Card, filters: Filters) {
  if (filters.type && card.entity.category !== filters.type) return false;
  if (filters.show === "highlights" && !card.results.highlights2024.length)
    return false;
  if (filters.show === "report" && !hasReport2025(card.results.report))
    return false;
  return filters.terms.every((term) => textOf(card).includes(term));
}

/** A strip highlight with its card. */
export type Quote = { record: Highlight; card: Card };

export function stripQuotes(strip: readonly Highlight[], cards: Card[]) {
  return strip.map((record) => {
    const card = cards.find((item) => item.entity.code === record.code);
    if (!card) throw new Error(`Strip highlight ${record.id} has no card`);
    return { record, card };
  });
}

/** Other bodies that name a document. The search and the Show filter
 * apply; Type does not (it comes from the cards' data). */
export function listedOthers(bodies: readonly OtherBody[]) {
  return bodies.filter((body) => namesDocument(body.report));
}

export function otherMatches(body: OtherBody, filters: Filters) {
  if (filters.show === "highlights" && !body.highlights2024.length)
    return false;
  if (filters.show === "report" && !hasReport2025(body.report)) return false;
  const text = normalizeSearchText(
    [
      body.report.acronym,
      body.report.name,
      body.report.title ?? "",
      ...body.highlights2024.map((record) => record.searchText),
    ].join(" "),
  );
  return filters.terms.every((term) => text.includes(term));
}
