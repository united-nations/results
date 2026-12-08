/* The UN system organizations page content lives in ./system-orgs. This
 * server wrapper adds the Secretariat total (programme budget) and each
 * organization's results and annual report link, so that the client bundle
 * does not carry the budget and report files. */
import {
  allSecretariatMoney,
  formatMoneyOn,
} from "@/components/variants/shared/money";
import {
  resultReports,
  systemResults,
  unImpacts,
} from "@/lib/system-results-data";
import secretariatBudget from "../../data/secretariat-expenditure-2025.json";
import { OrganizationsExplorer } from "./system-orgs/OrganizationsExplorer";

export function SystemEntityDocuments() {
  const total = formatMoneyOn(allSecretariatMoney(secretariatBudget));
  if (!total)
    throw new Error("Organizations: no Secretariat spending reported");
  return (
    <OrganizationsExplorer
      secretariatTotal={total}
      results={systemResults}
      resultReports={resultReports}
      highlightsSource={{
        attribution: unImpacts.attribution,
        site: unImpacts.site,
        url: unImpacts.source.url,
      }}
    />
  );
}
