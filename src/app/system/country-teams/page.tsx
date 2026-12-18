import type { Metadata } from "next";
import { SystemPage } from "@/components/SystemPage";
import {
  CountryTeamsPrototypeBar,
  CountryTeamsSwitcher,
} from "@/components/country-teams/CountryTeamsSwitcher";
import { RelatedResources } from "@/components/RelatedResources";
import { DataDownloads } from "@/components/site/DataDownloads";
import { countryTeamResources } from "@/lib/related-resources";
import { withoutMoney } from "@/lib/uninfo";
import manifest from "../../../../public/data/uninfo/plans/manifest.json";

export const metadata: Metadata = { title: "Country teams" };

export default function CountryTeams() {
  return (
    <SystemPage
      activeView="country-teams"
      topBar={<CountryTeamsPrototypeBar />}
    >
      <CountryTeamsSwitcher manifest={withoutMoney(manifest)} />
      <DataDownloads set="country-teams" />
      <RelatedResources
        id="country-team-resources"
        resources={countryTeamResources}
      />
    </SystemPage>
  );
}
