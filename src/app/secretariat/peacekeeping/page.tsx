import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SecretariatPage } from "@/components/SecretariatPage";
import {
  Peacekeeping,
  PeacekeepingPrototypeBar,
} from "@/components/peacekeeping/Peacekeeping";
import { highlights, missions } from "@/lib/peacekeeping-data";
import { SHOW_PREVIEW } from "@/lib/site-variant";

export const metadata: Metadata = { title: "Peacekeeping results" };

/** Peacekeeping missions and their results frameworks (cycle 2026/27).
 * In review: extended profile only (branch peacekeeping/explore). */
export default function PeacekeepingResults() {
  if (!SHOW_PREVIEW) notFound();
  return (
    <SecretariatPage
      activeView="peacekeeping"
      topBar={<PeacekeepingPrototypeBar />}
    >
      <Peacekeeping missions={missions} highlights={highlights} />
    </SecretariatPage>
  );
}
