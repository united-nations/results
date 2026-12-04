"use client";

import { Suspense } from "react";
import {
  PrototypeBar,
  useVariantSelection,
} from "@/components/prototype/PrototypeBar";
import {
  CountryResultsFrameworks,
  type CountryTeamsDetail,
} from "@/components/CountryResultsFrameworks";
import type { UninfoManifest } from "@/lib/uninfo";

const views: {
  id: CountryTeamsDetail;
  group: "current" | "new";
  label: string;
  description: string;
}[] = [
  {
    id: "full",
    group: "current",
    label: "Full detail",
    description:
      "Map and money, then each plan with its priorities, outcomes, outputs and indicator results.",
  },
  {
    id: "entry",
    group: "new",
    label: "Entry point",
    description:
      "Map and money, each plan in short, its evaluations, and links to where the team reports results: UN INFO, the UNSDG and its website.",
  },
];

const groups = [
  { id: "current", label: "Current version" },
  { id: "new", label: "New concepts" },
] as const;

/** A switch keeps the chosen country. */
const carry = ["country"] as const;

export const defaultCountryTeamsView: CountryTeamsDetail = "entry";

export function CountryTeamsPrototypeBar() {
  return (
    <PrototypeBar
      options={views}
      groups={groups}
      defaultId={defaultCountryTeamsView}
      carry={carry}
    />
  );
}

function Content({ manifest }: { manifest: UninfoManifest }) {
  const { active } = useVariantSelection(views, defaultCountryTeamsView);
  return (
    <CountryResultsFrameworks
      key={active.id}
      manifest={manifest}
      detail={active.id}
    />
  );
}

export function CountryTeamsSwitcher({
  manifest,
}: {
  manifest: UninfoManifest;
}) {
  return (
    <Suspense
      fallback={
        <CountryResultsFrameworks
          manifest={manifest}
          detail={defaultCountryTeamsView}
        />
      }
    >
      <Content manifest={manifest} />
    </Suspense>
  );
}
