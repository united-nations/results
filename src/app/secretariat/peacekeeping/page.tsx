import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SecretariatPage } from "@/components/SecretariatPage";
import { DataDownloads } from "@/components/site/DataDownloads";
import {
  Peacekeeping,
  PeacekeepingPrototypeBar,
} from "@/components/peacekeeping/Peacekeeping";
import { highlights, missions } from "@/lib/peacekeeping-data";
import { peacekeepingMap } from "@/lib/peacekeeping-map";
import { SHOW_PREVIEW } from "@/lib/site-variant";

export const metadata: Metadata = { title: "Peacekeeping results" };

/** Peacekeeping missions and their results frameworks (cycle 2026/27).
 * In review: preview profiles only (branch peacekeeping/explore). The
 * export still writes this page in other profiles (notFound() renders a
 * file); scripts/prune-site-variant.mjs removes it there. */
export default function PeacekeepingResults() {
  if (!SHOW_PREVIEW) notFound();
  return (
    <SecretariatPage
      activeView="peacekeeping"
      topBar={<PeacekeepingPrototypeBar />}
      downloads={<DataDownloads set="peacekeeping" />}
    >
      <Peacekeeping
        missions={missions}
        highlights={highlights}
        map={peacekeepingMap(missions.map((m) => m.id))}
      />
    </SecretariatPage>
  );
}
