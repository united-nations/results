import type { ReactNode } from "react";
import { SiteShell } from "@/components/SiteShell";
import { RelatedResources } from "@/components/RelatedResources";
import { secretariatResources } from "@/lib/related-resources";
import { SectionIntro } from "@/components/site/PageIntro";

export function SecretariatPage({
  children,
  activeView = "results",
  topBar,
}: {
  children: ReactNode;
  activeView?: "results" | "deliverables";
  topBar?: ReactNode;
}) {
  const activeHref = `/secretariat/${activeView}/`;
  return (
    <SiteShell
      activeHref={activeHref}
      topBar={topBar}
      intro={<SectionIntro section="secretariat" activeHref={activeHref} />}
    >
      {children}
      <RelatedResources
        id="secretariat-resources"
        resources={secretariatResources}
      />
    </SiteShell>
  );
}
