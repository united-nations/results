// Uses the report's priority-area order and open.UN.org's
// secretariatGroupings priorityAreaColor identities.
export const priorityAreaColors: Record<string, string> = {
  "Promotion of sustained economic growth and sustainable development":
    "var(--color-camouflage-green)",
  "Maintenance of international peace and security": "var(--color-un-blue)",
  "Development of Africa": "var(--color-trout)",
  "Promotion and protection of human rights": "var(--color-au-chico)",
  "Effective coordination of humanitarian assistance efforts":
    "var(--color-smoky)",
  "Promotion of international justice and law": "#9b8b7a",
  Disarmament: "var(--color-shuttle-gray)",
  "Drug control, crime prevention and combating terrorism": "#9a6b2f",
  "Effective functioning of the organization": "var(--color-faded-jade)",
};

export function priorityAreaAnchor(name: string) {
  return `priority-${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`;
}
