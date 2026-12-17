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
  PanelText,
  PillToggle,
  SidePanel,
} from "@/components/look";
import { usePublicJson } from "@/hooks/usePublicJson";
import { SHOW_PREVIEW } from "@/lib/site-variant";
import type { UninfoManifest } from "@/lib/uninfo";
import {
  endedYear,
  inSentence,
  periodLabels,
  planKind,
  planYears,
} from "./data";
import styles from "./country-teams.module.css";
import { FrameworkPreview } from "./FrameworkPreview";
import { countPhrase } from "./preview";
import { useCountryPlan } from "./useCountryPlan";

/* The "Side panel" view (the default since 10 Dec 2026): the country team
 * in the site's side panel (the panel kit of the Secretariat and
 * Organizations panels). Order as the framework version: where the team
 * reports its results (large link cards, the core), a small preview of the
 * plan with a link to it on UN INFO, then the evaluations (extended only,
 * owner 15 Dec 2026). No money: UN INFO owns that content. One width for
 * text and cards, one gap (1rem) between the parts of a section. */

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

/** The kit's meta size (14/1.45) without its colour. */
const metaSize =
  "text-[length:var(--panel-meta)] leading-[var(--panel-meta-leading)]";

/** One place where the team reports its results: a large link card (the
 * core of the panel), opening a new tab. Hairline border, no coloured
 * edge. The title is 16/600 (below the 18 px section question, review
 * V-impl3 S4); the card is prominent by its padding, border and arrow. */
function ReportCard({
  href,
  site,
  title,
  text,
}: {
  href: string;
  site: string;
  title: string;
  text: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="group flex w-full items-start gap-4 rounded-[var(--radius-card)] border border-[var(--panel-rule)] bg-white p-5 transition-[border-color,box-shadow] hover:border-[var(--link)] hover:shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] motion-reduce:transition-none"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`${metaSize} font-semibold text-[var(--data-navy)]`}>
          {site}
        </span>
        <span className="mt-1 text-[length:var(--panel-sub)] leading-[var(--panel-sub-leading)] font-semibold text-foreground group-hover:underline">
          {title}
        </span>
        <span className={`${metaSize} mt-1.5 text-muted-foreground`}>
          {text}
        </span>
        <span
          className={`${metaSize} mt-3 font-medium break-all text-[var(--link)]`}
        >
          {new URL(href).host}
        </span>
      </span>
      <ArrowUpRight
        aria-hidden="true"
        className="mt-0.5 size-5 shrink-0 text-[var(--link)]"
      />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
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
  const seePlan = (
    <div>
      <ActionPill
        href={links.uninfoOverview}
        target="_blank"
        rel="noreferrer"
        variant="primary"
        icon={ArrowUpRight}
      >
        {older ? "See the current plan on UN INFO" : "See the plan on UN INFO"}
        <span className="sr-only"> (opens in a new tab)</span>
      </ActionPill>
      {older && <PanelMeta>UN INFO opens on the current plan.</PanelMeta>}
    </div>
  );
  const reports = [
    {
      key: "uninfo",
      href: links.uninfo,
      site: "UN INFO",
      title: "Country team overview",
      text: "The country team's page on the data portal of the UN country teams. From there: the plan, its indicators and who does what.",
    },
    links.unsdg && {
      key: "unsdg",
      href: links.unsdg,
      site: "UNSDG",
      title: `The UN in ${inSentence(country.name)}`,
      text: "The Resident Coordinator, the plan, annual results reports and evaluations.",
    },
    links.website && {
      key: "website",
      href: links.website,
      site: "Country team website",
      title: "News and reports",
      text: "Stories, publications and annual results reports.",
    },
  ].filter((report) => !!report);
  return (
    <PanelSections className={styles.panelBody}>
      {/* The core of the panel (owner, 10 Dec 2026): first, and as cards. */}
      <PanelSection
        id="country-panel-reports"
        question="Where does the team report its results?"
      >
        <div className="space-y-4">
          <PanelText>
            {reporter} Go there for the indicators, the annual results reports
            and the news.
          </PanelText>
          <ul
            aria-label="Where the team reports its results"
            className="grid gap-3"
          >
            {reports.map(({ key, ...report }) => (
              <li key={key} className="flex">
                <ReportCard {...report} />
              </li>
            ))}
          </ul>
        </div>
      </PanelSection>

      {/* A small preview of the plan, in the structure of the framework
       * chart (priorities → outcomes → outputs), then the plan on UN INFO. */}
      <PanelSection
        id="country-panel-plan"
        question={`What is in the ${planKind(summary)}?`}
      >
        {failed ? (
          <div role="alert" className="space-y-4">
            <PanelText>The plan could not be loaded.</PanelText>
            <ActionPill onClick={retry}>Try again</ActionPill>
            {seePlan}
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
            {seePlan}
          </div>
        ) : (
          <div className="space-y-4">
            <PanelText>
              The {years} plan has {countPhrase(shape)}. In short:
            </PanelText>
            <FrameworkPreview
              compact
              shape={shape}
              name={`${country.name} ${years}`}
            />
            {seePlan}
          </div>
        )}
      </PanelSection>

      {SHOW_PREVIEW && (
        <Evaluations
          code={code}
          period={planYears(manifest.plans[String(country.latest_plan_id)])}
        />
      )}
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
  // The latest plan has ended and UN INFO has no later one (as the map's
  // tooltip says). The date is the reader's.
  const ended = data.older ? null : endedYear(summary);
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
          {ended && (
            <>
              <br />
              Ended {ended}; UN INFO publishes no later plan
            </>
          )}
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
