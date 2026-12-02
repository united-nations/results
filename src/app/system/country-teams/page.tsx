import type { Metadata } from "next";
import { SystemPage } from "@/components/SystemPage";
import { CountryResultsFrameworks } from "@/components/CountryResultsFrameworks";
import { RelatedResources } from "@/components/RelatedResources";
import { countryTeamResources } from "@/lib/related-resources";
import manifest from "../../../../public/data/uninfo/plans/manifest.json";

export const metadata: Metadata = { title: "Country teams" };

export default function CountryTeams() {
  return (
    <SystemPage activeView="country-teams">
      <CountryResultsFrameworks manifest={manifest} />
      <RelatedResources
        id="country-team-resources"
        resources={countryTeamResources}
      />
    </SystemPage>
  );
}
