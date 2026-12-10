"use client";

import { ArrowUpRight } from "lucide-react";
import {
  ActionPill,
  PanelDisclosure,
  PanelLink,
  PanelLinks,
  PanelMeta,
  PanelSection,
  PanelSections,
  PanelSiteLink,
  PanelText,
  PillToggle,
  SidePanel,
} from "@/components/look";
import { usePublicJson } from "@/hooks/usePublicJson";
import type { UninfoManifest } from "@/lib/uninfo";
import { periodLabels, planKind, planYears } from "./data";
import { FrameworkOutline } from "./FrameworkPreview";
import { countPhrase } from "./preview";
import { useCountryPlan } from "./useCountryPlan";

/* The "Side panel" view: the country team in the site's side panel (the
 * panel kit of the Secretariat and Organizations panels), laid out for a
 * narrow column. No money: UN INFO owns that content. */

const evaluationsOverview =
  "https://unsdg.un.org/resources/unct-key-documents?f%5B0%5D=country_document_type_api:Eval&page=0";

type EvaluationReport = {
  title: string;
  url: string;
  period: string;
  publicationDate?: string;
};
type EvaluationIndex = {
  countries: Record<
    string,
    { current: EvaluationReport[]; previous: EvaluationReport[] }
  >;
};

/** Independent evaluations of the country's plans (closed by default). */
function Evaluations({ code, period }: { code: string; period: string }) {
  const { data, failed } = usePublicJson<EvaluationIndex>(
    "/data/uninfo/evaluations.json",
  );
  const entry = data?.countries[code];
  const reports = [
    ...(entry?.current ?? []).map((report) => ({ report, current: true })),
    ...(entry?.previous ?? []).map((report) => ({ report, current: false })),
  ];
  return (
    <PanelDisclosure
      id="country-panel-evaluations"
      question="Has the plan been evaluated?"
      hint={
        data
          ? `${reports.length} ${reports.length === 1 ? "evaluation" : "evaluations"}`
          : undefined
      }
    >
      {failed && (
        <div role="alert">
          <PanelText>
            The evaluation links could not be loaded. All evaluations of the
            country teams are on the UNSDG website:
          </PanelText>
        </div>
      )}
      {!data && !failed && (
        <div role="status">
          <PanelMeta>Loading evaluations…</PanelMeta>
        </div>
      )}
      {(data || failed) && (
        <>
          {data && reports.length === 0 && (
            <PanelText>
              No verified evaluation report is linked yet for this country,
              including for the current plan ({period}).
            </PanelText>
          )}
          <PanelLinks>
            {[
              ...reports.map(({ report, current }) => (
                <PanelLink
                  key={report.url}
                  href={report.url}
                  external
                  description={`${current ? "Current plan" : "Earlier plan"} · ${report.period}${report.publicationDate ? ` · published ${report.publicationDate}` : ""} · PDF`}
                >
                  {report.title}
                </PanelLink>
              )),
              <PanelLink key="all" href={evaluationsOverview} external>
                All country-team evaluations
              </PanelLink>,
            ]}
          </PanelLinks>
        </>
      )}
    </PanelDisclosure>
  );
}

function Body({
  code,
  manifest,
  data,
}: {
  code: string;
  manifest: UninfoManifest;
  data: ReturnType<typeof useCountryPlan>;
}) {
  const { country, summary, failed, retry, links, shape, older, reporter } =
    data;
  const years = planYears(summary);
  const explore = (
    <div className="space-y-2">
      <ActionPill
        href={links.uninfoOverview}
        target="_blank"
        rel="noreferrer"
        variant="primary"
        icon={ArrowUpRight}
      >
        {older
          ? "Explore the current plan on UN INFO"
          : "Explore the plan on UN INFO"}
        <span className="sr-only"> (opens in a new tab)</span>
      </ActionPill>
      <PanelMeta>
        {older && "UN INFO opens on the current plan. "}UN INFO shows the full
        plan: each outcome with its outputs, indicators and the UN organizations
        that work on them.
      </PanelMeta>
    </div>
  );
  return (
    <PanelSections>
      <PanelSection
        id="country-panel-plan"
        question="What does the plan set out to do?"
      >
        {failed ? (
          <div role="alert" className="space-y-3">
            <PanelText>The plan could not be loaded.</PanelText>
            <ActionPill onClick={retry}>Try again</ActionPill>
            {explore}
          </div>
        ) : !shape ? (
          <div role="status">
            <PanelMeta>Loading the plan…</PanelMeta>
          </div>
        ) : shape.priorities.length === 0 || !shape.levelsOk ? (
          <div className="space-y-4">
            <PanelText>
              {shape.priorities.length === 0
                ? "UN INFO publishes no results framework for this plan."
                : "UN INFO publishes this framework in a form that this page cannot draw."}
            </PanelText>
            {explore}
          </div>
        ) : (
          <div className="space-y-6">
            <PanelText>
              The {years} plan has {countPhrase(shape)}. A short preview of its
              results framework:
            </PanelText>
            {explore}
            <FrameworkOutline shape={shape} name={`${country.name} ${years}`} />
          </div>
        )}
      </PanelSection>

      <PanelSection
        id="country-panel-reports"
        question="Where does the team report its results?"
      >
        <PanelText>
          {reporter} Go there for the indicators, the annual results reports and
          the news.
        </PanelText>
        <PanelLinks label="Where the team reports its results">
          {[
            <PanelSiteLink
              key="uninfo"
              site="UN INFO"
              title="Indicator results"
              description={`Each indicator of the plan with its results, and who does what.${older ? " Opens on the current plan." : ""}`}
              href={links.uninfo}
            />,
            links.unsdg && (
              <PanelSiteLink
                key="unsdg"
                site="UNSDG"
                title={`The UN in ${country.name}`}
                description="The Resident Coordinator, the plan, annual results reports and evaluations."
                href={links.unsdg}
              />
            ),
            links.website && (
              <PanelSiteLink
                key="website"
                site="Country team website"
                title="News and reports"
                description="Stories, publications and annual results reports."
                href={links.website}
              />
            ),
          ]}
        </PanelLinks>
      </PanelSection>

      <Evaluations
        code={code}
        period={planYears(manifest.plans[String(country.latest_plan_id)])}
      />
    </PanelSections>
  );
}

/** The country team in the side panel. `onClose` clears the choice;
 * `onCloseAutoFocus` puts focus back where the reader chose the country. */
export function CountryPanel({
  code,
  manifest,
  onClose,
  onCloseAutoFocus,
}: {
  code: string;
  manifest: UninfoManifest;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const data = useCountryPlan(code, manifest);
  const { country, planId, setPlanId, summary } = data;
  const plans = [...country.plan_ids]
    .map((id) => manifest.plans[String(id)])
    .sort((a, b) => (b.start ?? "").localeCompare(a.start ?? ""));
  return (
    <SidePanel
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      onCloseAutoFocus={onCloseAutoFocus}
      eyebrow="Country team"
      title={country.name}
      meta={
        <>
          {planKind(summary)} {planYears(summary)}
          {data.sharedWith > 0 && `, shared with ${data.sharedOthers}`}
        </>
      }
      actions={
        plans.length > 1 ? (
          <PillToggle
            label="Framework period"
            value={String(planId)}
            onChange={(value) => setPlanId(Number(value))}
            options={plans.map((item, index) => ({
              value: String(item.id),
              label: periodLabels(plans)[index],
            }))}
          />
        ) : undefined
      }
      closeLabel={`Close ${country.name}`}
      // The page writes ?country= into its address and opens it on load.
      share={{ label: `Copy link to ${country.name}` }}
    >
      <Body code={code} manifest={manifest} data={data} />
    </SidePanel>
  );
}
