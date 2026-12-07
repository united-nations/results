"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { SectionTitle } from "@/components/look";
import { UninfoEvaluationLinks } from "@/components/UninfoEvaluationLinks";
import { usePublicJson } from "@/hooks/usePublicJson";
import { cn } from "@/lib/utils";
import type {
  UninfoAnnualExpenditure,
  UninfoManifest,
  UninfoPlan,
} from "@/lib/uninfo";
import { CountryIntro, FundingBar } from "./CountryIntro";
import {
  countNodes,
  money,
  planForYear,
  planYears,
  resourcesOf,
  stripLevel,
} from "./data";
import { coveringTeam, reportingLinks } from "./links";
import styles from "./country-teams.module.css";

/** One place a country team reports its results (opens a new tab). */
function OutLink({
  href,
  source,
  title,
  text,
}: {
  href: string;
  source: string;
  title: string;
  text: string;
}) {
  const host = new URL(href).host;
  return (
    <li className="flex">
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className={cn(
          styles.card,
          "group flex w-full flex-col p-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]",
        )}
      >
        <span className="text-xs font-semibold tracking-wider text-[var(--data-navy)] uppercase">
          {source}
        </span>
        <span className="mt-2 text-lg leading-snug font-bold text-foreground group-hover:underline">
          {title}
        </span>
        <span className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {text}
        </span>
        <span className="mt-auto flex items-center justify-between gap-2 pt-5 text-sm font-semibold text-[var(--link)]">
          {host}
          <ArrowUpRight aria-hidden="true" className="size-4" />
        </span>
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    </li>
  );
}

/** Entry point view: the country's plan and money in short, and links to
 * where its team reports the results. No indicator detail here. */
export function CountryGateway({
  code,
  manifest,
  annual,
  onChangeCountry,
}: {
  code: string;
  manifest: UninfoManifest;
  annual: UninfoAnnualExpenditure;
  onChangeCountry: () => void;
}) {
  const country = manifest.countries[code];
  const [planId, setPlanId] = useState(() =>
    planForYear(manifest, code, annual.year),
  );
  const summary = manifest.plans[String(planId)];
  const {
    data: plan,
    failed,
    retry,
  } = usePublicJson<UninfoPlan>(`/data/uninfo/plans/${planId}.json`);
  const links = reportingLinks(code, summary.workspace_id);
  const framework = plan?.framework ?? [];
  const outcomes = countNodes(framework, 1);
  const outputs = countNodes(framework, 2);
  /* A shared (multi-country) plan: say which team covers this country. */
  const sharedWith = (summary.workspace_countries?.length ?? 1) - 1;
  const team = sharedWith > 0 ? coveringTeam(code) : null;
  const reporter =
    sharedWith === 0
      ? `The UN team in ${country.name} reports its results itself.`
      : team
        ? team.includes(country.name.replace(/ \(.*\)$/, ""))
          ? `The UN team in ${team} covers several countries and territories and reports its results itself.`
          : `${country.name} shares its plan with ${sharedWith} other countries and territories. The UN team in ${team} covers ${country.name} and reports its results itself.`
        : `${country.name} shares its plan with ${sharedWith} other countries and territories. The UN teams of this plan report its results themselves.`;

  return (
    <section
      aria-labelledby="country-dossier-title"
      className={cn(
        styles.reveal,
        "mt-14 scroll-mt-24 rounded-[var(--radius-band)] bg-[var(--surface-warm)] px-5 py-8 sm:px-10 sm:py-10",
      )}
      id="country-dossier"
    >
      <CountryIntro
        code={code}
        manifest={manifest}
        annual={annual}
        planId={planId}
        plan={plan}
        onPlanChange={setPlanId}
        onChangeCountry={onChangeCountry}
      />

      <div className="mt-14">
        <SectionTitle
          as="h3"
          id="country-reports-title"
          light=" reports its results"
        >
          Where the team
        </SectionTitle>
        <p className="mt-2 max-w-2xl text-base text-muted-foreground">
          {reporter} Go there for the indicators, the annual results reports and
          the news.
        </p>
        <ul
          aria-labelledby="country-reports-title"
          className="mt-6 grid gap-4 md:grid-cols-3"
        >
          <OutLink
            href={links.uninfo}
            source="UN INFO"
            title="Results of the plan"
            text="The results framework with its indicators, and who does what with which money. UN INFO is the data portal of the UN country teams."
          />
          {links.unsdg && (
            <OutLink
              href={links.unsdg}
              source="UNSDG"
              title={`The UN in ${country.name}`}
              text="The country page of the UN Sustainable Development Group: the Resident Coordinator, the plan, annual results reports and evaluations."
            />
          )}
          {links.website && (
            <OutLink
              href={links.website}
              source="Country team website"
              title="News and reports"
              text={`The website of the UN team that covers ${country.name}: stories, publications and annual results reports.`}
            />
          )}
        </ul>
      </div>

      <div className="mt-14">
        <SectionTitle as="h3" light=" in short">
          The plan
        </SectionTitle>
        {failed ? (
          <div role="alert" className="mt-4 flex items-center gap-4">
            <p>The plan could not be loaded.</p>
            <button
              type="button"
              onClick={retry}
              className="font-semibold text-[var(--link)] hover:underline"
            >
              Try again
            </button>
          </div>
        ) : !plan ? (
          <p role="status" className="mt-4 text-muted-foreground">
            Loading the plan…
          </p>
        ) : framework.length === 0 ? (
          <p className="mt-4 text-muted-foreground">
            UN INFO publishes no results framework for this plan.
          </p>
        ) : (
          <>
            <p className="mt-2 max-w-2xl text-base text-muted-foreground">
              The {planYears(summary)} plan has {framework.length} strategic{" "}
              {framework.length === 1 ? "priority" : "priorities"}, {outcomes}{" "}
              {outcomes === 1 ? "outcome" : "outcomes"} and {outputs}{" "}
              {outputs === 1 ? "output" : "outputs"}. The full results framework
              is in UN INFO.
            </p>
            <ol className="mt-6 divide-y divide-[#e2ddd3] border-y border-[#e2ddd3]">
              {framework.map((node, index) => {
                const resources = resourcesOf(node);
                const nodeOutcomes = node.children?.length ?? 0;
                const nodeOutputs = countNodes(node.children ?? [], 1);
                return (
                  <li
                    key={node.id}
                    className="grid gap-x-6 gap-y-2 py-4 sm:grid-cols-[3rem_minmax(0,1fr)_minmax(0,16rem)] sm:items-center"
                  >
                    <span
                      aria-hidden="true"
                      className="text-2xl leading-none font-light text-[var(--data-navy)] tabular-nums"
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span>
                      <span className="block leading-snug font-semibold">
                        {stripLevel(node.name)}
                      </span>
                      <span className="mt-0.5 block text-sm text-muted-foreground">
                        {nodeOutcomes}{" "}
                        {nodeOutcomes === 1 ? "outcome" : "outcomes"}
                        {nodeOutputs > 0 &&
                          ` · ${nodeOutputs} ${nodeOutputs === 1 ? "output" : "outputs"}`}
                      </span>
                    </span>
                    {resources.spent != null || resources.required != null ? (
                      <span className="text-sm">
                        <span className="flex items-baseline justify-between gap-2">
                          <span>
                            <span className="font-semibold tabular-nums">
                              {resources.spent != null
                                ? money(resources.spent)
                                : "—"}
                            </span>{" "}
                            <span className="text-muted-foreground">spent</span>
                          </span>
                          {resources.required != null && (
                            <span className="text-xs text-muted-foreground tabular-nums">
                              of {money(resources.required)}
                            </span>
                          )}
                        </span>
                        <FundingBar {...resources} className="mt-1.5" />
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">
                        No amounts reported
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>

      <div className="mt-16">
        <UninfoEvaluationLinks
          key={code}
          countryCode={code}
          currentPeriod={planYears(
            manifest.plans[String(country.latest_plan_id)],
          )}
        />
      </div>
    </section>
  );
}
