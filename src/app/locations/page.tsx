import type { Metadata } from "next";
import { SiteShell } from "@/components/SiteShell";
import { MovedPage } from "@/components/MovedPage";

export const metadata: Metadata = { title: "Secretariat Results by Location" };

export default function Locations() {
  return (
    <SiteShell activeHref="/secretariat">
      <MovedPage
        href="/secretariat/results/"
        label="Secretariat results by priority area"
      />
    </SiteShell>
  );
}
