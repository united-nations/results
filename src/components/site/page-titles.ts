import systemEntities from "../../../data/system-entities.json";
import { SHOW_ORG_RESULTS } from "@/lib/site-variant";

/** The page header of the sister sites (owner, 14 Dec 2026): a question,
 * all bold, and a lead of at most two lines under it. The year comes from
 * the data file, never typed. Server only. */
export type PageTitle = { title: string; lead: string };

export const pageTitles: Readonly<Record<string, PageTitle>> = {
  "/secretariat/results/": {
    title: "What does the Secretariat achieve, and for whom?",
    lead: "The results of the nine priority areas: what each office planned, and what it achieved, year by year.",
  },
  "/secretariat/deliverables/": {
    title: "What does the Secretariat produce?",
    lead: "The meetings, documents, training and publications that each office plans and delivers.",
  },
  // Without organization results (public profile): proposed wording,
  // for the owner to confirm (15 Dec 2026).
  "/system/organizations/": SHOW_ORG_RESULTS
    ? {
        title: "What do UN organizations achieve?",
        lead: `The results that funds, programmes and agencies report for ${systemEntities.year}, with their money by goal.`,
      }
    : {
        title: "Who are the UN organizations?",
        lead: "The funds, programmes and agencies of the UN System, with their annual reports, plans and money by goal.",
      },
  "/system/country-teams/": {
    title: "What does the UN do in each country?",
    lead: "Each country team agrees a shared plan with the government. See the plan and its results.",
  },
};
