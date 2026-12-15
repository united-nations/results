import type { ReactNode } from "react";
import { SourceLink } from "./SourceLink";

/** The page header of the sister sites (owner, 14–15 Dec 2026): a
 * question, all bold; under it one lead of at most two lines (about 170
 * characters), with its sources inline as on Open UN; then an optional
 * short note. Server only. */
export type PageTitle = {
  title: string;
  lead: ReactNode;
  note?: ReactNode;
};

/** The Fifth Committee page of the proposed programme budget for 2027
 * (the same link as on Open UN). */
export const programmeBudgetUrl =
  "https://www.un.org/en/ga/fifth/81/ppb2027.shtml";
const ceb = "https://unsceb.org/financial-statistics";
const uninfo = "https://uninfo.org/";

export const pageTitles: Readonly<Record<string, PageTitle>> = {
  "/secretariat/results/": {
    title: "What does the UN Secretariat achieve, and for whom?",
    lead: (
      <>
        Results are changes that offices of the UN Secretariat help bring about.
        Each office reports a few in the{" "}
        <SourceLink href={programmeBudgetUrl}>
          proposed programme budget for 2027
        </SourceLink>
        , also{" "}
        <SourceLink href="?budget=1" internal>
          by budget section
        </SourceLink>
        .
      </>
    ),
  },
  "/secretariat/deliverables/": {
    title: "What does the UN Secretariat produce?",
    lead: (
      <>
        Deliverables are what each office produces: meetings, reports, training
        and advice. The{" "}
        <SourceLink href={programmeBudgetUrl}>
          proposed programme budget for 2027
        </SourceLink>{" "}
        lists them, as planned and delivered.
      </>
    ),
  },
  "/system/organizations/": {
    title: "What do UN organizations achieve?",
    lead: (
      <>
        The funds, programmes and specialized agencies of the UN system, with
        their plans, results frameworks and annual reports. Spending by
        Sustainable Development Goal: <SourceLink href={ceb}>CEB</SourceLink>.
      </>
    ),
    note: "This page is a work in progress. More detailed information on results will follow soon.",
  },
  "/system/country-teams/": {
    title: "What does the UN do in each country?",
    lead: (
      <>
        In each country, the UN country team and the government agree a
        Cooperation Framework. Select a country to see it and its results, from{" "}
        <SourceLink href={uninfo}>UN INFO</SourceLink>.
      </>
    ),
  },
};
