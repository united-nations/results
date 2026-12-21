import type { Deliverable } from "./data";

/** "10-sp-1-…" → "1". */
export function subprogrammeNumber(id: string) {
  return id.match(/-sp-(\d+)/)?.[1] ?? null;
}

/** The budget keys a line falls under, from the part down to its
 * subprogramme, in the form of the results filter: "part:II",
 * "section:3", "entity:<id>", "programme:<entity>:<subprogramme id>".
 * `parts`: the part number of each section number. */
export function budgetKeys(
  item: Pick<Deliverable, "budgetSection" | "entity" | "subprogramme">,
  parts: ReadonlyMap<string, string>,
) {
  const part = parts.get(item.budgetSection.number);
  return [
    ...(part ? [`part:${part}`] : []),
    `section:${item.budgetSection.number}`,
    `entity:${item.entity.id}`,
    ...(item.subprogramme
      ? [`programme:${item.entity.id}:${item.subprogramme.id}`]
      : []),
  ];
}

/** The entity choice in the URL: `by`, repeated, `entity:<id>` each (an
 * older link may hold other budget keys here; the filter moves them to
 * `under`). An old link with one bare office id (`by=dppa`) reads as
 * `entity:dppa`; entity ids are lower case. */
export function readOffices(params: URLSearchParams) {
  return [
    ...new Set(
      params
        .getAll("by")
        .map((value) => value.trim())
        .filter(Boolean)
        .map((value) =>
          value.includes(":") && !/^entity:/i.test(value)
            ? value
            : `entity:${value.replace(/^entity:/i, "").toLowerCase()}`,
        ),
    ),
  ];
}
