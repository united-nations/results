import type { Metadata } from "next";
import { SecretariatPage } from "@/components/SecretariatPage";
import { SecretariatDeliverables } from "@/components/SecretariatDeliverables";
import budget from "../../../../data/secretariat-expenditure-2025.json";
import mandates from "../../../../data/secretariat-mandates-2027.json";

export const metadata: Metadata = { title: "UN Secretariat Deliverables" };

export default function Deliverables() {
  return (
    <SecretariatPage activeView="deliverables">
      <SecretariatDeliverables budget={budget} mandates={mandates} />
    </SecretariatPage>
  );
}
