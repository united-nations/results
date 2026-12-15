"use client";

import { PrototypeBar } from "@/components/prototype/PrototypeBar";

/** The Results page has one view (Priority areas, n6-stories; owner, 10 Dec
 * 2026: the earlier versions and the other views are gone). An old
 * `?view=` value is ignored. The bar keeps the side-panel style (the
 * background switch was removed on 15 Dec 2026: the page is white). */
const switches = ["panel"] as const;

/** The prototype bar, rendered above the site header. */
export function ResultsPrototypeBar() {
  return (
    <PrototypeBar options={[]} groups={[]} defaultId="" switches={switches} />
  );
}
