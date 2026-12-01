import type { ReactNode } from "react";
import { typography } from "@un-eosg/ui/typography";
import { SiteShell } from "@/components/SiteShell";
import { SystemOverviewTabs } from "@/components/SystemOverviewTabs";

export function SystemPage({
  children,
  activeView,
}: {
  children: ReactNode;
  activeView: "organizations" | "country-teams";
}) {
  return (
    <SiteShell activeHref="/system">
      <h1 className={typography.pageTitle}>UN System</h1>
      <p className={`${typography.lead} mt-3 leading-relaxed`}>
        Explore results across UN organizations and the results frameworks that
        guide UN country teams’ work together.
      </p>
      <SystemOverviewTabs activeView={activeView}>
        {children}
      </SystemOverviewTabs>
    </SiteShell>
  );
}
