"use client";

import { Suspense, type ReactNode } from "react";
import {
  PrototypeBar,
  useVariantSelection,
} from "@/components/prototype/PrototypeBar";

/** Versions of the Organizations page (?orgcard=). "No results" (default,
 * and the only version of the public profile; owner, 15 Dec 2026): no
 * results or highlights anywhere on the page, only each organization's
 * reports and plans. "One result": one result per card (owner taste
 * choice r10). "Browse results": a small carousel of all results, which
 * the owner asked for. (C, "Rotating results", is gone: owner, 10 Dec
 * 2026; an old ?orgcard=live link shows the default.) */
export type CardVersion = "none" | "one" | "browse";

const versions: {
  id: CardVersion;
  group: "cards";
  label: string;
  description: string;
}[] = [
  {
    id: "none",
    group: "cards",
    label: "No results",
    description:
      "No results or highlights: each card and side panel shows the organization with its reports and plans.",
  },
  {
    id: "one",
    group: "cards",
    label: "One result",
    description:
      "Each card shows one result and a “More results” link to the side panel.",
  },
  {
    id: "browse",
    group: "cards",
    label: "Browse results",
    description:
      "Each card shows its results one at a time, with small Previous and Next buttons and a counter, and a “More results” link to the side panel. No automatic change.",
  },
];

/** "Card:" (owner, 8 Dec 2026: the group must be easy to find). It is
 * the first group of the bar, so it shows without a sideways scroll. */
const groups = [{ id: "cards", label: "Card:" }] as const;

export const cardParam = "orgcard";
export const defaultCardVersion: CardVersion = "none";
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
      switches={["panel"]}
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
