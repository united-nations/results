import type { Metadata } from "next";
import { SystemPage } from "@/components/SystemPage";
import { SystemEntityDocuments } from "@/components/SystemEntityDocuments";
import { RelatedResources } from "@/components/RelatedResources";
import { DataDownloads } from "@/components/site/DataDownloads";
import { OrganizationsPrototypeBar } from "@/components/system-orgs/OrganizationsSwitcher";
import { organizationResources } from "@/lib/related-resources";
import { SHOW_ORG_RESULTS } from "@/lib/site-variant";

export const metadata: Metadata = { title: "Organizations" };

export default function Organizations() {
  return (
    <SystemPage
      activeView="organizations"
      topBar={<OrganizationsPrototypeBar />}
    >
      <SystemEntityDocuments />
      <DataDownloads
        set={
          SHOW_ORG_RESULTS
            ? "system-organization-results"
            : "system-organizations"
        }
      />
      <RelatedResources
        id="organization-resources"
        resources={organizationResources}
      />
    </SystemPage>
  );
}
