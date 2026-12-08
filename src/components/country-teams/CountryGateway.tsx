"use client";

import { ArrowUpRight } from "lucide-react";
import { ActionPill, SectionTitle } from "@/components/look";
import { UninfoEvaluationLinks } from "@/components/UninfoEvaluationLinks";
import { cn } from "@/lib/utils";
import type { UninfoManifest } from "@/lib/uninfo";
import { CountryIntro } from "./CountryIntro";
import { planYears } from "./data";
import { FrameworkPreview } from "./FrameworkPreview";
import { countPhrase } from "./preview";
import { useCountryPlan } from "./useCountryPlan";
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
        <span className="text-xs font-semibold text-[var(--data-navy)]">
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

/** The country box of the default views: where the team reports its
 * results, and a preview of its plan (no money: UN INFO owns that
 * content). */
export function CountryGateway({
  code,
  manifest,
  onChangeCountry,
}: {
  code: string;
  manifest: UninfoManifest;
  onChangeCountry: () => void;
}) {
  const {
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
    reporter,
  } = useCountryPlan(code, manifest);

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
            title="Indicator results"
            text={`The results framework with its indicators, and who does what. UN INFO is the data portal of the UN country teams.${older ? " UN INFO opens on the current plan." : ""}`}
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
        ) : !shape ? (
          <div role="status" className="mt-6">
            <span className="sr-only">Loading the plan…</span>
            <div aria-hidden="true" className="space-y-3">
              {[0, 1, 2].map((row) => (
                <div
                  key={row}
                  className={cn(
                    "rounded-[var(--radius-card)] bg-white/60",
                    row === 0 ? "h-28" : row === 1 ? "h-20" : "h-6",
                  )}
                />
              ))}
            </div>
          </div>
        ) : shape.priorities.length === 0 ? (
          <p className="mt-4 max-w-2xl text-base text-muted-foreground">
            UN INFO publishes no results framework for this plan.
          </p>
        ) : !shape.levelsOk ? (
          <p className="mt-4 max-w-2xl text-base text-muted-foreground">
            UN INFO publishes this framework in a form that this page cannot
            draw.
          </p>
        ) : (
          <>
            <p className="mt-2 max-w-2xl text-base text-muted-foreground">
              The {planYears(summary)} plan has {countPhrase(shape)}. A short
              preview of its results framework:
            </p>
            <FrameworkPreview
              shape={shape}
              name={`${country.name} ${planYears(summary)}`}
            />
          </>
        )}
        {(failed || shape) && (
          <div className="mt-8">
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
            <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
              {older && "UN INFO opens on the current plan. "}UN INFO shows the
              full plan: each outcome with its outputs, indicators and the UN
              organizations that work on them.
            </p>
          </div>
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
