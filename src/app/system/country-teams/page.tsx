import type { Metadata } from "next";
import Link from "next/link";
import { SystemPage } from "@/components/SystemPage";
import {
  CountryTeamsPrototypeBar,
  CountryTeamsSwitcher,
} from "@/components/country-teams/CountryTeamsSwitcher";
import { RelatedResources } from "@/components/RelatedResources";
import { DataDownloads } from "@/components/site/DataDownloads";
import { countryTeamResources } from "@/lib/related-resources";
import manifest from "../../../../public/data/uninfo/plans/manifest.json";

export const metadata: Metadata = { title: "Country teams" };

export default function CountryTeams() {
  return (
    <SystemPage
      activeView="country-teams"
      topBar={<CountryTeamsPrototypeBar />}
    >
      <CountryTeamsSwitcher manifest={manifest} />
      <p className="mt-12 text-base text-foreground/75">
        What UN organizations report they achieved, their expenditure and their
        annual reports:{" "}
        <Link
          href="/system/organizations/"
          className="font-medium text-un-blue-text underline underline-offset-4"
        >
          Organizations
        </Link>
        .
      </p>
      <DataDownloads set="country-teams" />
      <RelatedResources
        id="country-team-resources"
        resources={countryTeamResources}
      />
    </SystemPage>
  );
}
