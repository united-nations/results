import type { ReactNode } from "react";
import { typography } from "@un-eosg/ui/typography";
import { SiteShell } from "@/components/SiteShell";
import { RelatedResources } from "@/components/RelatedResources";
import { secretariatResources } from "@/lib/related-resources";
import { SecretariatContent } from "@/components/SecretariatContent";

export function SecretariatPage({
  children,
  activeView = "results",
  topBar,
}: {
  children: ReactNode;
  activeView?: "results" | "deliverables";
  topBar?: ReactNode;
}) {
  return (
    <SiteShell activeHref="/secretariat" topBar={topBar}>
      <h1 className={typography.pageTitle}>UN Secretariat</h1>
      <p className={`${typography.lead} mt-3 leading-relaxed`}>
        Explore reported results and planned deliverables across the
        departments, offices and missions of the UN Secretariat.
      </p>
      <SecretariatContent activeView={activeView}>
        {children}
      </SecretariatContent>
      <RelatedResources
        id="secretariat-resources"
        resources={secretariatResources}
      />
    </SiteShell>
  );
}
