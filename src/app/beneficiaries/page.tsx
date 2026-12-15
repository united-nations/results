import type { Metadata } from "next";
import { SiteShell } from "@/components/SiteShell";
import { MovedPage } from "@/components/MovedPage";

export const metadata: Metadata = { title: "UN Secretariat Results" };

export default function Beneficiaries() {
  return (
    <SiteShell activeHref="/secretariat">
      <MovedPage
        href="/secretariat/results/"
        label="UN Secretariat results by priority area"
      />
    </SiteShell>
  );
}
