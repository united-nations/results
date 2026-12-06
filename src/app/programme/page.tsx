import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteShell } from "@/components/SiteShell";
import { PrototypeBar } from "@/components/prototype/PrototypeBar";
import { ProgrammeRoute } from "@/components/programme/ProgrammeRoute";
import type { ProgrammeBackbone } from "@/components/look/programme-backbone";
import backbone from "../../../data/programme-backbone.json";
import systemEntities from "../../../data/system-entities.json";

export const metadata: Metadata = { title: "Programme" };

/** The shared programme page (`/programme/?entity=DESA&sp=9-1`). The record
 * is chosen in the browser from the query (static export). */
export default function ProgrammePageRoute() {
  return (
    <SiteShell
      activeHref="/secretariat/results/"
      topBar={<PrototypeBar options={[]} groups={[]} defaultId="" />}
    >
      <Suspense
        fallback={
          <p role="status" className="py-12 text-sm text-muted-foreground">
            Loading the programme…
          </p>
        }
      >
        <ProgrammeRoute
          backbone={backbone as unknown as ProgrammeBackbone}
          organizations={systemEntities.entities.map((entity) => entity.code)}
        />
      </Suspense>
    </SiteShell>
  );
}
