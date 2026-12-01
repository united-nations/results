import type { ReactNode } from "react";
import { SectionNavigation } from "@/components/SectionNavigation";
import { systemNavigation } from "@/lib/navigation";

export function SystemOverviewTabs({
  children,
  activeView,
}: {
  children: ReactNode;
  activeView: "organizations" | "country-teams";
}) {
  return (
    <>
      <SectionNavigation
        items={systemNavigation}
        label="UN System views"
        activeHref={`/system/${activeView}`}
      />
      <div className="pt-6">{children}</div>
    </>
  );
}
