import { normalizeSearchText } from "@/lib/search-text";
import {
  hasReport2025,
  type EntityResults,
  type Highlight,
  type OtherBody,
} from "@/lib/system-results";
import {
  entities,
  entitySearchText,
  goalAllocation,
  snapshot,
  type Entity,
} from "../system-orgs/model";

export type Show = "all" | "highlights" | "report";

/** A card: the organization (CEB snapshot) and its results. */
export type Card = { entity: Entity; results: EntityResults };

/** The System Chart types with a URL slug (?type=…). */
export const types = snapshot.categories.map((category) => ({
  key: category.key,
  slug: category.key.toLowerCase().replace(/\W+/g, "-"),
}));

/** Goals 1-17 (not "Other mandated work"): the Goal filter. */
export const goals = snapshot.goals.filter((goal) => goal.number > 0);

/** Cards in the order of the Organizations page (largest spending first). */
export function buildCards(results: readonly EntityResults[]): Card[] {
  const byCode = new Map(results.map((item) => [item.code, item]));
  return entities.map((entity) => {
    const item = byCode.get(entity.code);
    if (!item) throw new Error(`No results data for ${entity.code}`);
    return { entity, results: item };
  });
}

export type Filters = {
  terms: string[];
  type: string | null;
  goal: number | null;
  show: Show;
};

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

/** Type, Goal and Show filters (not the search). */
export function cardInScope(card: Card, filters: Filters) {
  if (filters.type && card.entity.category !== filters.type) return false;
  if (filters.goal && goalAllocation(card.entity, filters.goal) <= 0)
    return false;
  if (filters.show === "highlights" && !card.results.highlights2024.length)
    return false;
  if (filters.show === "report" && !hasReport2025(card.results.report))
    return false;
  return true;
}

export const cardMatches = (card: Card, filters: Filters) =>
  cardInScope(card, filters) &&
  filters.terms.every((term) => textOf(card).includes(term));

/** A highlight with the card it belongs to (null: no card). */
export type Quote = { record: Highlight; card: Card | null; name: string };

/** All highlights, one per organization in turn (largest spending first),
 * so that the first cards show many organizations; then the bodies
 * without a card. */
export function rotateHighlights(
  cards: readonly Card[],
  others: readonly OtherBody[],
): Quote[] {
  const queues = cards.map((card) =>
    card.results.highlights2024.map((record) => ({
      record,
      card,
      name: card.entity.code,
    })),
  );
  const out: Quote[] = [];
  for (let round = 0; queues.some((queue) => queue.length > round); round++)
    for (const queue of queues) if (queue[round]) out.push(queue[round]);
  for (const body of others)
    for (const record of body.highlights2024)
      out.push({ record, card: null, name: body.report.acronym });
  return out;
}

export function quoteMatches(quote: Quote, filters: Filters) {
  const scoped = filters.type || filters.goal || filters.show === "report";
  if (!quote.card) {
    if (scoped) return false;
    return filters.terms.every(
      (term) =>
        quote.record.searchText.includes(term) ||
        quote.name.toLowerCase().includes(term),
    );
  }
  if (!cardInScope(quote.card, filters)) return false;
  const text = `${quote.record.searchText} ${entitySearchText(quote.card.entity)} ${(quote.record.department ?? "").toLowerCase()}`;
  return filters.terms.every((term) => text.includes(term));
}

/** Other bodies: the search and the Show filter apply; Type and Goal do
 * not (they come from the CEB data of the cards). */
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
