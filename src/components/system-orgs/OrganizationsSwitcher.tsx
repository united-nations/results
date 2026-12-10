"use client";

import { Suspense, type ReactNode } from "react";
import {
  PrototypeBar,
  useVariantSelection,
} from "@/components/prototype/PrototypeBar";

/** Card versions of the Organizations page (?orgcard=, owner taste
 * choice r10). A: one result per card (default). B: a small carousel of
 * all results, which the owner asked for; built in full so that the two
 * compare fairly. (C, "Rotating results", is gone: owner, 10 Dec 2026;
 * an old ?orgcard=live link shows the default.) The rest of the page is
 * the same in all. */
export type CardVersion = "one" | "browse";

const versions: {
  id: CardVersion;
  group: "cards";
  label: string;
  description: string;
}[] = [
  {
    id: "one",
    group: "cards",
    label: "One result",
    description:
      "Each card shows one result and a link to all its results in the side panel.",
  },
  {
    id: "browse",
    group: "cards",
    label: "Browse results",
    description:
      "Each card shows its results one at a time, with small Previous and Next buttons and a counter, and a link to all its results in the side panel. No automatic change.",
  },
];

/** "Card:" (owner, 8 Dec 2026: the group must be easy to find). It is
 * the first group of the bar, so it shows without a sideways scroll. */
const groups = [{ id: "cards", label: "Card:" }] as const;

export const cardParam = "orgcard";
export const defaultCardVersion: CardVersion = "one";
/** A switch keeps the grouping and the chosen Goal. */
const carry = ["by", "group", "pillars"] as const;

export function OrganizationsPrototypeBar() {
  return (
    <PrototypeBar
      options={versions}
      groups={groups}
      defaultId={defaultCardVersion}
      carry={carry}
      param={cardParam}
      switches={["header", "panel"]}
    />
  );
}

function Live({ children }: { children: (version: CardVersion) => ReactNode }) {
  const { active } = useVariantSelection(
    versions,
    defaultCardVersion,
    carry,
    cardParam,
  );
  return children(active.id);
}

/** Renders `children` with the card version of the URL (the default while
 * the URL is not read yet: prerendering and hydration). */
export function WithCardVersion({
  children,
}: {
  children: (version: CardVersion) => ReactNode;
}) {
  return (
    <Suspense fallback={children(defaultCardVersion)}>
      <Live>{children}</Live>
    </Suspense>
  );
}
