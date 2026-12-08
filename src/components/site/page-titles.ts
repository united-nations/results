import systemEntities from "../../../data/system-entities.json";

/** The page title in header version B (prototype, r10): a 700 part
 * and a 300 rest, as the Results display titles. The Results and Deliverables titles are the owner's sentences of
 * 7 Dec 2026; the others match the view titles. The
 * year comes from the data file, never typed. Server only. */
export type PageTitle = { strong: string; rest: string };

export const pageTitles: Readonly<Record<string, PageTitle>> = {
  "/secretariat/results/": {
    strong: "What the Secretariat does,",
    rest: " for whom, and what it achieves in its priority areas",
  },
  "/secretariat/deliverables/": {
    strong: "The work behind the results",
    rest: ": meetings, documents, training and publications",
  },
  "/system/organizations/": {
    strong: "What UN organizations report",
    rest: ` they achieved in ${systemEntities.year}`,
  },
  "/system/country-teams/": {
    strong: "A shared UN plan in each country,",
    rest: " agreed with the government",
  },
};
