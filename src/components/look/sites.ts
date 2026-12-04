/* The three sister sites, with one set of names and one order everywhere:
 * Mandates, Resources, Results, as the visitor's three questions. The same
 * list is in the Open UN and Mandate Registry prototypes (look/sites.ts);
 * keep them in step. */
export const sisterSites = [
  { id: "mandates", facet: "Mandates", name: "UN Mandate Registry" },
  { id: "open", facet: "Resources", name: "UN Transparency Portal" },
  { id: "results", facet: "Results", name: "UN Results" },
] as const;

export type SisterSiteId = (typeof sisterSites)[number]["id"];
