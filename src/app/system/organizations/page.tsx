import type { Metadata } from "next";
import { SystemPage } from "@/components/SystemPage";
import { SystemEntityDocuments } from "@/components/SystemEntityDocuments";
import { RelatedResources } from "@/components/RelatedResources";
import { DataDownloads } from "@/components/site/DataDownloads";
import { OrganizationsPrototypeBar } from "@/components/system-orgs/OrganizationsSwitcher";
import { organizationResources } from "@/lib/related-resources";

export const metadata: Metadata = { title: "Organizations" };

export default function Organizations() {
  return (
    <SystemPage
      activeView="organizations"
      topBar={<OrganizationsPrototypeBar />}
    >
      <SystemEntityDocuments />
      <DataDownloads set="system-organizations" />
      <RelatedResources
        id="organization-resources"
        resources={organizationResources}
      />
    </SystemPage>
  );
}
