import type { ReactNode } from "react";
import { SiteShell } from "@/components/SiteShell";
import { SectionIntro } from "@/components/site/PageIntro";

export function SystemPage({
  children,
  activeView,
  topBar,
}: {
  children: ReactNode;
  activeView: "organizations" | "results" | "country-teams";
  topBar?: ReactNode;
}) {
  const activeHref = `/system/${activeView}/`;
  return (
    <SiteShell
      activeHref={activeHref}
      topBar={topBar}
      intro={<SectionIntro section="system" activeHref={activeHref} />}
    >
      {children}
    </SiteShell>
  );
}
