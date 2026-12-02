import type { ReactNode } from "react";
import { SiteShell } from "@/components/SiteShell";
import { SectionIntro } from "@/components/site/PageIntro";

export function SystemPage({
  children,
  activeView,
}: {
  children: ReactNode;
  activeView: "organizations" | "country-teams";
}) {
  const activeHref = `/system/${activeView}/`;
  return (
    <SiteShell
      activeHref={activeHref}
      intro={<SectionIntro section="system" activeHref={activeHref} />}
    >
      {children}
    </SiteShell>
  );
}
