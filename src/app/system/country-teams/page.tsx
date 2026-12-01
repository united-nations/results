import type { Metadata } from "next";
import { SystemPage } from "@/components/SystemPage";
import { CountryResultsFrameworks } from "@/components/CountryResultsFrameworks";
import { CountryReportedResults } from "@/components/CountryReportedResults";
import { RelatedResources } from "@/components/RelatedResources";
import { countryTeamResources } from "@/lib/related-resources";
import manifest from "../../../../public/data/uninfo/plans/manifest.json";

export const metadata: Metadata = { title: "Country-team Results Frameworks" };

export default function CountryTeams() {
  return (
    <SystemPage activeView="country-teams">
      <CountryResultsFrameworks manifest={manifest} />
      <CountryReportedResults />
      <RelatedResources
        id="country-team-resources"
        resources={countryTeamResources}
      />
    </SystemPage>
  );
}
