import type { ReactNode } from "react";
import { SectionNavigation } from "@/components/SectionNavigation";
import { secretariatNavigation } from "@/lib/navigation";

export function SecretariatContent({
  children,
  activeView = "results",
}: {
  children: ReactNode;
  activeView?: "results" | "deliverables";
}) {
  return (
    <>
      <SectionNavigation
        items={secretariatNavigation}
        label="UN Secretariat views"
        activeHref={`/secretariat/${activeView}`}
      />
      <div className="pt-6">{children}</div>
    </>
  );
}
