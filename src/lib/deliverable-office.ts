/** True for an office; false for the other budget units that report
 * deliverables: the two Section 23 units of the regular programme of
 * technical cooperation and unnamed source units ("source-…"). The same
 * rule as isOffice in src/components/deliverable-variants/shared/data.ts, a
 * client module; tests/search.test.mjs checks both agree. */
export function isDeliverableOffice(entity: { id: string }) {
  return (
    !entity.id.startsWith("source-") &&
    entity.id !== "sectoral-advisory-services" &&
    entity.id !== "regional-and-subregional-advisory-services"
  );
}
