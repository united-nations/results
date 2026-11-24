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
