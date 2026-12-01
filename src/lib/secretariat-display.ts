/** Scope shared by result cards and deliverable cards. */
export type SecretariatDisplayRecord = {
  id: string;
  priority: string;
  budgetSection?: {
    id: string;
    number: string;
    name: string;
    programme?: { number: number; title: string } | null;
  };
  component?: string | null;
  detailsAvailable?: boolean;
  scopeAvailable?: boolean;
  reference: {
    entity: string;
    context: {
      entity: { id: string; name: string; code?: string | null };
      subprogramme?: { id: string; name: string };
    };
  };
};

/** A section can belong to a programme while having a different title. */
export function budgetSectionCategory(
  section: SecretariatDisplayRecord["budgetSection"],
) {
  if (!section) return "Entity";
  const normalize = (title: string) =>
    title.trim().replace(/\s+/g, " ").toLowerCase();
  return section.programme &&
    normalize(section.name) === normalize(section.programme.title)
    ? "Budget section / programme"
    : "Budget section / not a programme";
}
