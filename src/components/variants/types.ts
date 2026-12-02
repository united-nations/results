import type { ComponentType } from "react";
import type { ExplorerOptions, ExplorerResult } from "@/lib/result-explorer";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import type { SecretariatMandates } from "@/lib/secretariat-mandates";
import type { SecretariatContext } from "@/lib/secretariat-context";

/** Everything a Secretariat results view receives. All views share the same
 * data, so differences between them are differences in presentation only. */
export type VariantProps = {
  results: ExplorerResult[];
  filterOptions: ExplorerOptions;
  edition: number;
  budget: SecretariatBudget;
  mandates: SecretariatMandates;
  context: SecretariatContext;
  /** Optional server-computed data of this view (see ./server-data.ts). */
  data?: unknown;
};

export type VariantGroup = "past" | "new" | "next";

export type VariantDefinition = {
  id: string;
  group: VariantGroup;
  /** Short name in the switcher. */
  label: string;
  /** Date of the historical stage (past views only). */
  date?: string;
  /** One sentence on the idea, shown under the switcher. */
  description: string;
  Component: ComponentType<VariantProps>;
};
