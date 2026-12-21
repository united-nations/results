import type { ReactNode } from "react";
import { SourceLink } from "./SourceLink";
import { BudgetBrowserLink } from "./BudgetBrowserLink";
import { SHOW_ORG_RESULTS } from "@/lib/site-variant";

/** The page header of the sister sites (owner, 14–15 Dec 2026): a
 * question, all bold; under it one lead of at most two lines (about 170
 * characters), with its sources inline as on Open UN; then an optional
 * short note. Server only. */
export type PageTitle = {
  title: string;
  /** None on a page that is not ready yet (only a note box below). */
  lead?: ReactNode;
  note?: ReactNode;
};

/** The Fifth Committee page of the proposed programme budget
 * (the same link as on Open UN). */
export const programmeBudgetUrl =
  "https://www.un.org/en/ga/fifth/81/ppb2027.shtml";
const ceb = "https://unsceb.org/financial-statistics";
const uninfo = "https://uninfo.org/";
/** The Fifth Committee page of the session with the peacekeeping budget
 * reports for 2026/27 (the same link as on Open UN). */
const peacekeepingSession = "https://www.un.org/en/ga/fifth/80/main80.shtml";

export const pageTitles: Readonly<Record<string, PageTitle>> = {
  "/secretariat/results/": {
    title: "What does the UN Secretariat achieve, and for whom?",
    lead: (
      <>
        Results are changes that UN Secretariat entities help bring about, as
        reported in the{" "}
        <SourceLink href={programmeBudgetUrl}>
          proposed programme budget
        </SourceLink>
        . Explore them by area of work below, or{" "}
        <BudgetBrowserLink>by budget section</BudgetBrowserLink>.
      </>
    ),
  },
  "/secretariat/deliverables/": {
    title: "What does the UN Secretariat produce?",
    lead: (
      <>
        Results are the changes that entities help bring about. Deliverables are
        the work that helps get there: meetings, reports, training and advice,
        from the{" "}
        <SourceLink href={programmeBudgetUrl}>
          proposed programme budget
        </SourceLink>
        .
      </>
    ),
  },
  "/secretariat/peacekeeping/": {
    title: "What do UN peacekeeping operations achieve?",
    lead: (
      <>
        Results from July 2024 to June 2025, as each operation gives them in its{" "}
        <SourceLink href={peacekeepingSession}>budget report</SourceLink>. The
        missions work in a country; the support offices and service centres
        supply and serve them. The small bars show the two years before.
      </>
    ),
  },
  // Outside the extended profile only the title, and the page shows a
  // "coming soon" box (owner, 18 Dec 2026).
  "/system/organizations/": SHOW_ORG_RESULTS
    ? {
        title: "What do UN organizations achieve?",
        lead: (
          <>
            The UN Secretariat, funds, programmes, specialized agencies and
            other UN organizations: their plans, reports and the Sustainable
            Development Goals they report on to{" "}
            <SourceLink href={ceb}>CEB</SourceLink>.
          </>
        ),
        note: "This page is a work in progress. More detailed information on results will follow soon.",
      }
    : { title: "What do UN organizations achieve?" },
  "/system/country-teams/": {
    title: "What does the UN do in each country?",
    lead: (
      <>
        Where the UN has a country team, it agrees a Cooperation Framework with
        the government. Select a country to find its framework and results on{" "}
        <SourceLink href={uninfo}>UN INFO</SourceLink>.
      </>
    ),
  },
};
