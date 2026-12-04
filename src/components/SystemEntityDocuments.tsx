/* The UN system organizations page content lives in ./system-orgs. This
 * server wrapper adds the Secretariat total (programme budget), so that the
 * client bundle does not carry the budget file. */
import {
  allSecretariatMoney,
  formatMoneyOn,
} from "@/components/variants/shared/money";
import secretariatBudget from "../../data/secretariat-expenditure-2025.json";
import { OrganizationsExplorer } from "./system-orgs/OrganizationsExplorer";

export function SystemEntityDocuments() {
  const total = formatMoneyOn(allSecretariatMoney(secretariatBudget));
  if (!total)
    throw new Error("Organizations: no Secretariat spending reported");
  return <OrganizationsExplorer secretariatTotal={total} />;
}
