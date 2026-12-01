import type { Metadata } from "next";
import { SystemPage } from "@/components/SystemPage";
import { SystemEntityDocuments } from "@/components/SystemEntityDocuments";
import { RelatedResources } from "@/components/RelatedResources";
import { organizationResources } from "@/lib/related-resources";

export const metadata: Metadata = { title: "Results by Organization" };

export default function Organizations() {
  return (
    <SystemPage activeView="organizations">
      <SystemEntityDocuments />
      <RelatedResources
        id="organization-resources"
        resources={organizationResources}
      />
    </SystemPage>
  );
}
