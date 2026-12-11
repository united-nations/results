import type { ExplorerOptions, ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import type { SecretariatMandates } from "@/lib/secretariat-mandates";
import type { SecretariatContext } from "@/lib/secretariat-context";

/** Everything the Secretariat results view (Priority areas, n6-stories)
 * receives. */
export type VariantProps = {
  results: ExplorerResult[];
  filterOptions: ExplorerOptions;
  edition: number;
  budget: SecretariatBudget;
  mandates: SecretariatMandates;
  context: SecretariatContext;
};
