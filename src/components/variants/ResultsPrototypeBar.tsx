"use client";

import { PrototypeBar } from "@/components/prototype/PrototypeBar";

/** The Results page has one view (Priority areas, n6-stories; owner, 10 Dec
 * 2026: the earlier versions and the other views are gone). An old
 * `?view=` value is ignored. The bar keeps the page background (r11) and
 * the side-panel style. */
const switches = ["bg", "panel"] as const;

/** The prototype bar, rendered above the site header. */
export function ResultsPrototypeBar() {
  return (
    <PrototypeBar options={[]} groups={[]} defaultId="" switches={switches} />
  );
}
