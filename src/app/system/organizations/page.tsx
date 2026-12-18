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
  // Outside the extended profile: the title and a "coming soon" box, no
  // other content (owner, 18 Dec 2026).
  if (!SHOW_ORG_RESULTS)
    return (
      <SystemPage activeView="organizations">
        <p className="rounded-[var(--radius-band)] bg-[var(--surface-warm)] px-5 py-8 text-lg leading-relaxed font-light sm:px-10 sm:py-10">
          The results of UN organizations will be added to this website soon.
        </p>
      </SystemPage>
    );
  return (
    <SystemPage
      activeView="organizations"
      topBar={<OrganizationsPrototypeBar />}
    >
      <SystemEntityDocuments />
      <DataDownloads set="system-organization-results" />
      <RelatedResources
        id="organization-resources"
        resources={organizationResources}
      />
    </SystemPage>
  );
}
