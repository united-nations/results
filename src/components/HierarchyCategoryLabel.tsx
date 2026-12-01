import { typography } from "@un-eosg/ui/typography";
import { siteConfig } from "@/lib/site-config";

export type HierarchyCategory =
  | "Priority area"
  | "Beneficiary"
  | "Budget section / programme"
  | "Budget section / not a programme"
  | "Programme"
  | "Unnumbered sections"
  | "Entity group"
  | "Entity"
  | "Subprogramme"
  | "Component"
  | "Result"
  | "Deliverable category"
  | "Deliverable subcategory"
  | "Programme-wide scope"
  | "Entity-wide scope"
  | "Deliverable";

/** Visual diagnostics only: keep accessible heading and button names unchanged. */
export function HierarchyCategoryLabel({
  category,
}: {
  category: HierarchyCategory;
}) {
  if (!siteConfig.features.debugHierarchy) return null;
  return (
    <span
      aria-hidden="true"
      data-hierarchy-category={category}
      className={`${typography.caption} ms-2 font-normal text-hierarchy-debug`}
    >
      ({category})
    </span>
  );
}
