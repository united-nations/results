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
      "Map and expenditure, then each plan with its priorities, outcomes, outputs, expenditure and indicator results.",
  },
  {
    id: "entry",
    group: "new",
    label: "Framework chart",
    description:
      "Map and expenditure above; in the country box, where the team reports its results and a preview of its plan as a chart: priorities, outcomes and outputs in rows.",
  },
  {
    id: "panel",
    group: "new",
    label: "Side panel",
    description:
      "Map and expenditure; a country opens in the side panel, not below: where the team reports its results, its plan as a list of priorities and outcomes, and its evaluations.",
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
      switches={["header", "panel"]}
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
