"use client";

import { useMemo, useState } from "react";
import { usePublicJson } from "@/hooks/usePublicJson";
import type { UninfoManifest, UninfoPlan } from "@/lib/uninfo";
import { coveringTeam, reportingLinks } from "./links";
import { inSentence, planCountries } from "./data";
import { previewShape } from "./preview";

/** The data of one country for the country box and the country panel:
 * the chosen plan (the current one first: the one UN INFO opens on), its
 * framework shape, the places the team reports, and who reports. */
export function useCountryPlan(code: string, manifest: UninfoManifest) {
  const country = manifest.countries[code];
  const [planId, setPlanId] = useState(country.latest_plan_id);
  const summary = manifest.plans[String(planId)];
  const {
    data: plan,
    failed,
    retry,
  } = usePublicJson<UninfoPlan>(`/data/uninfo/plans/${planId}.json`);
  const links = reportingLinks(code, summary.workspace_id);
  const shape = useMemo(
    () => (plan ? previewShape(plan.framework) : undefined),
    [plan],
  );
  /* UN INFO opens on the workspace's current plan; its URLs take no plan. */
  const older = planId !== country.latest_plan_id;
  /* A shared (multi-country) plan: say which team covers this country. */
  const sharedWith = planCountries(summary).length - 1;
  const team = sharedWith > 0 ? coveringTeam(code) : null;
  const sharedOthers = `${sharedWith} other ${sharedWith === 1 ? "country or territory" : "countries and territories"}`;
  const name = inSentence(country.name);
  const Name = inSentence(country.name, true);
  const reporter =
    sharedWith === 0
      ? `The UN team in ${name} reports its results itself.`
      : team
        ? team.includes(country.name.replace(/ \(.*\)$/, ""))
          ? `The UN team in ${team} covers several countries and territories and reports its results itself.`
          : `${Name} shares its plan with ${sharedOthers}. The UN team in ${team} covers ${name} and reports its results itself.`
        : `${Name} shares its plan with ${sharedOthers}. The UN teams of this plan report its results themselves.`;
  return {
    country,
    planId,
    setPlanId,
    summary,
    plan,
    failed,
    retry,
    links,
    shape,
    older,
    sharedWith,
    sharedOthers,
    reporter,
  };
}
