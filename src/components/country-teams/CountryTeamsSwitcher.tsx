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
  group: "default" | "other";
  label: string;
  description: string;
}[] = [
  {
    id: "panel",
    group: "default",
    label: "Side panel",
    description:
      "Map and expenditure; a country opens in the side panel: first where the team reports its results (large link cards), then a small preview of its plan as a chart and a link to the plan on UN INFO, then its evaluations.",
  },
  {
    id: "entry",
    group: "other",
    label: "Framework chart",
    description:
      "Map and expenditure above; a country opens in a box below the map: where the team reports its results and a preview of its plan as a chart: priorities, outcomes and outputs in rows.",
  },
  {
    id: "full",
    group: "other",
    label: "Full detail",
    description:
      "Map and expenditure, then each plan with its priorities, outcomes, outputs, expenditure and indicator results.",
  },
];

/* Review V-impl3 S3: the group names say what is the default. */
const groups = [
  { id: "default", label: "Default" },
  { id: "other", label: "Other versions" },
] as const;

/** A switch keeps the chosen country. */
const carry = ["country"] as const;

/** The side panel is the default (owner, 10 Dec 2026); the in-page
 * framework chart stays as `?view=entry`. */
export const defaultCountryTeamsView: CountryTeamsDetail = "panel";

export function CountryTeamsPrototypeBar() {
  return (
    <PrototypeBar
      options={views}
      groups={groups}
      defaultId={defaultCountryTeamsView}
      carry={carry}
      switches={["panel"]}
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
