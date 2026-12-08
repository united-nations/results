import type { Metadata } from "next";
import { SecretariatOverview } from "@/components/SecretariatOverview";
import { DataDownloads } from "@/components/site/DataDownloads";

export const metadata: Metadata = { title: "UN Secretariat Results" };

export default function SecretariatResults() {
  return (
    <SecretariatOverview
      downloads={<DataDownloads set="secretariat-results" />}
    />
  );
}
