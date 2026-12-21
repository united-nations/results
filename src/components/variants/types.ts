import type {
  ExplorerOption,
  ExplorerOptions,
  ExplorerResult,
} from "@/lib/result-explorer";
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
  /** Preview only: the peacekeeping results and their filter options,
   * added to the page with ?pk=with (docs/peacekeeping/PLAN.md §9). */
  peacekeeping?: {
    results: ExplorerResult[];
    budget: ExplorerOption[];
    locations: ExplorerOption[];
  };
};
