import type { SecretariatDisplayRecord } from "./secretariat-display";

export type MandateScope = {
  count: number;
  href: string;
  label: string;
  rowId: string;
};
export type SecretariatMandates = {
  budgetVersion: string;
  retrievedAt: string;
  sourceUrl: string;
  sections: Record<string, MandateScope[]>;
  entities: Record<string, MandateScope[]>;
  subprogrammes: Record<string, MandateScope[]>;
};

export function sectionMandatesHref(
  data: SecretariatMandates,
  section: string,
) {
  const scopes = data.sections[section];
  if (scopes?.length) return scopes[0].href;
  const params = new URLSearchParams({
    section,
    ppb_version: data.budgetVersion,
    budget_document: "ppb",
    cited: "1",
    group: "0",
  });
  return `https://mandates.un.org/secretariat?${params}`;
}

export function resultGroupMandates(
  data: SecretariatMandates,
  results: SecretariatDisplayRecord[],
) {
  const entries = new Map<string, MandateScope>();
  let unmatched = false;
  for (const result of results) {
    const entity = result.reference.entity;
    const programme = result.reference.context.subprogramme;
    const scopes = programme
      ? data.subprogrammes[`${entity}:${programme.id}`]
      : data.entities[`${result.budgetSection?.number}:${entity}`];
    if (!scopes?.length) unmatched = true;
    for (const scope of scopes ?? []) entries.set(scope.href, scope);
  }
  return { scopes: [...entries.values()], unmatched };
}

/** The mandates the budget lists for a whole office in one budget section
 * (`entities["3:dppa"]`; DPPA: 217). Empty when there is no such list. */
export function officeMandates(
  data: SecretariatMandates,
  section: string,
  entityId: string,
): MandateScope[] {
  return data.entities[`${section}:${entityId}`] ?? [];
}

/** The mandates the budget lists for a budget section, one scope per
 * fascicle (Section 3: 253; Add.2: 77; Add.3: 60; Add.4: 43). The scopes
 * can overlap: never add them up. */
export function sectionMandates(
  data: SecretariatMandates,
  section: string,
): MandateScope[] {
  return data.sections[section] ?? [];
}
