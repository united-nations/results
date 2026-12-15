import type { ComponentType } from "react";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import type { SecretariatMandates } from "@/lib/secretariat-mandates";
import type { SecretariatContext } from "@/lib/secretariat-context";
import type { BudgetSectionInfo } from "./shared/filter";

/** Props of every deliverables view. The deliverables themselves load in the
 * browser with `useDeliverables()` (shared/data.ts). */
export type DeliverableViewProps = {
  budget: SecretariatBudget;
  mandates: SecretariatMandates;
  context: SecretariatContext;
  /** Budget sections with their parts, for the budget structure of the
   * office chooser. */
  sections?: BudgetSectionInfo[];
};

export type DeliverableVariant = {
  id: string;
  group: "versions";
  label: string;
  date?: string;
  description: string;
  Component: ComponentType<DeliverableViewProps>;
};
