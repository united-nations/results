import type { Metadata } from "next";
import { SecretariatPage } from "@/components/SecretariatPage";
import {
  DeliverablesPrototypeBar,
  DeliverablesSwitcher,
} from "@/components/deliverable-variants/DeliverablesSwitcher";
import { buildSecretariatContext } from "@/lib/secretariat-context";
import { m49CountryRegions } from "@/lib/m49-regions";
import budget from "../../../../data/secretariat-expenditure-2025.json";
import mandates from "../../../../data/secretariat-mandates-2027.json";

export const metadata: Metadata = { title: "UN Secretariat Deliverables" };

export default function Deliverables() {
  return (
    <SecretariatPage
      activeView="deliverables"
      topBar={<DeliverablesPrototypeBar />}
    >
      <DeliverablesSwitcher
        budget={budget}
        mandates={mandates}
        context={buildSecretariatContext(m49CountryRegions())}
      />
    </SecretariatPage>
  );
}
