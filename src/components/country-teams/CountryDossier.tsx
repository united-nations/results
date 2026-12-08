"use client";

import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { ActionPill, SectionTitle } from "@/components/look";
import { UninfoEvaluationLinks } from "@/components/UninfoEvaluationLinks";
import { usePublicJson } from "@/hooks/usePublicJson";
import { cn } from "@/lib/utils";
import type {
  UninfoAnnualExpenditure,
  UninfoFrameworkNode,
  UninfoManifest,
  UninfoPlan,
} from "@/lib/uninfo";
import type { ResultFramework } from "@/lib/uninfo-results";
import {
  countNodes,
  countryRegion,
  firstSentence,
  money,
  planForYear,
  planKind,
  planYears,
  resourcesOf,
  stripLevel,
  unName,
} from "./data";
import {
  CountryIntro,
  CountryMoney,
  FundingBar,
  FundingKey,
  linkClass,
} from "./CountryIntro";
import { CountryIndicators } from "./Indicators";
import { Panel, PanelHeading } from "./Panel";
import styles from "./country-teams.module.css";

/** Plans and money of the UN System: SDG 17 navy (not UN blue). */
const NAVY = "#19486a";

function PriorityCard({
  node,
  index,
  onOpen,
}: {
  node: UninfoFrameworkNode;
  index: number;
  onOpen: (node: UninfoFrameworkNode) => void;
}) {
  const resources = resourcesOf(node);
  const outcomes = node.children?.length ?? 0;
  const outputs = countNodes(node.children ?? [], 1);
  const title = stripLevel(node.name);
  // The first outcome says what the priority wants to change. The official
  // description often opens with boilerplate ("This first Strategic
  // Priority "…" of the UNSDCF addresses…"), so it is only the fallback.
  const firstOutcome = node.children?.[0];
  // On the card, drop an aside between dashes ("– particularly all women
  // and girls, … –"): plans repeat it in every outcome, so all cards would
  // start the same. The panel shows the full wording.
  const summaryLine = firstOutcome
    ? stripLevel(firstOutcome.name).replace(/\s[–—]\s[^–—]+?\s[–—]\s/, " ")
    : node.description && node.description.trim() !== node.name.trim()
      ? firstSentence(node.description).lead
      : null;
  return (
    <article className={cn(styles.card, "p-6")}>
      <span
        aria-hidden="true"
        className="text-[2.75rem] leading-none font-light text-[var(--data-navy)] tabular-nums"
      >
        {String(index + 1).padStart(2, "0")}
      </span>
      <h4 className="mt-4 text-lg leading-snug font-bold text-foreground">
        <button
          type="button"
          className={cn(styles.stretch, styles.clamp3)}
          onClick={() => onOpen(node)}
        >
          {title}
        </button>
      </h4>
      {summaryLine && (
        <p
          className={cn(
            styles.clamp3,
            "mt-2 text-sm leading-relaxed text-muted-foreground",
          )}
        >
          {summaryLine}
        </p>
      )}
      <div className="mt-auto pt-5">
        {resources.spent != null || resources.required != null ? (
          <>
            <p className="flex items-baseline justify-between gap-2 text-sm">
              <span>
                <span className="text-xl font-light tabular-nums">
                  {resources.spent != null ? money(resources.spent) : "—"}
                </span>{" "}
                <span className="text-muted-foreground">expenditure</span>
              </span>
              {resources.required != null && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  of {money(resources.required)} required
                </span>
              )}
            </p>
            <FundingBar {...resources} className="mt-2" />
          </>
        ) : (
          <p className="text-sm text-muted-foreground">No amounts reported</p>
        )}
        <p className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {outcomes} {outcomes === 1 ? "outcome" : "outcomes"}
            {outputs > 0 &&
              ` · ${outputs} ${outputs === 1 ? "output" : "outputs"}`}
          </span>
          <ArrowRight
            aria-hidden="true"
            className="size-4 text-[var(--link)]"
          />
        </p>
      </div>
    </article>
  );
}

/** One outcome with its outputs, in the full official wording: the panel
 * is the place for the full text. */
function OutcomeItem({ outcome }: { outcome: UninfoFrameworkNode }) {
  const resources = resourcesOf(outcome);
  const outputs = outcome.children ?? [];
  const maximum = Math.max(
    1,
    ...outputs.map((output) => resourcesOf(output).spent ?? 0),
  );
  const title = stripLevel(outcome.name);
  return (
    <li className="rounded-[var(--radius-card)] bg-white p-5 shadow-[var(--shadow-card)]">
      <p className="text-xs font-semibold tracking-wider text-[var(--data-navy)] uppercase">
        Outcome {outcome.code}
      </p>
      <p className="mt-1.5 leading-snug font-semibold">{title}</p>
      {resources.spent != null && (
        <p className="mt-2 text-sm text-muted-foreground tabular-nums">
          <span className="font-semibold text-foreground">
            {money(resources.spent)}
          </span>{" "}
          expenditure
          {resources.required != null &&
            ` of ${money(resources.required)} required`}
        </p>
      )}
      {outputs.length > 0 && (
        <ul className="mt-4 space-y-3 border-t pt-4">
          {outputs.map((output) => {
            const spent = resourcesOf(output).spent;
            const name = stripLevel(output.name);
            return (
              <li key={output.id} className="text-sm">
                <div className="flex items-start justify-between gap-4">
                  <span className="min-w-0 leading-snug">
                    <span className="me-1.5 font-semibold text-muted-foreground tabular-nums">
                      {output.code}
                    </span>
                    {name}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {spent != null ? money(spent) : "—"}
                  </span>
                </div>
                {spent != null && spent > 0 && (
                  <span
                    aria-hidden="true"
                    className="mt-1.5 block h-1 rounded-full bg-[var(--data-navy-70)]"
                    style={{ width: `${(spent / maximum) * 100}%` }}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

function PriorityPanelBody({
  node,
  onIndicators,
}: {
  node: UninfoFrameworkNode;
  onIndicators?: () => void;
}) {
  const resources = resourcesOf(node);
  const [more, setMore] = useState(false);
  const agencies = [...(node.agencies ?? [])]
    .filter((agency) => (agency.spent ?? 0) > 0)
    .sort((a, b) => (b.spent ?? 0) - (a.spent ?? 0));
  const topAgency = agencies[0]?.spent ?? 1;
  const description =
    node.description && node.description.trim() !== node.name.trim()
      ? node.description.trim()
      : null;
  const lead = description ? firstSentence(description, 80) : null;
  const outcomes = node.children ?? [];
  return (
    <div className="space-y-10">
      {outcomes.length > 0 && (
        <section>
          <PanelHeading>
            {outcomes.length} {outcomes.length === 1 ? "outcome" : "outcomes"},
            with their outputs
          </PanelHeading>
          <ol className="space-y-4">
            {outcomes.map((outcome) => (
              <OutcomeItem key={outcome.id} outcome={outcome} />
            ))}
          </ol>
        </section>
      )}
      {onIndicators && (
        <ActionPill variant="primary" icon={ArrowRight} onClick={onIndicators}>
          See the indicators of this priority
        </ActionPill>
      )}
      {(resources.spent != null || resources.required != null) && (
        <section>
          <PanelHeading>Money over the plan period</PanelHeading>
          <div className="rounded-[var(--radius-card)] bg-white p-5 shadow-[var(--shadow-card)]">
            <FundingBar {...resources} className="h-2.5" />
            <div className="mt-3">
              <FundingKey {...resources} />
            </div>
          </div>
        </section>
      )}
      {agencies.length > 0 && (
        <section>
          <PanelHeading>Expenditure by organization</PanelHeading>
          <ul className="space-y-2.5 rounded-[var(--radius-card)] bg-white p-5 shadow-[var(--shadow-card)]">
            {agencies.slice(0, 10).map((agency) => (
              <li
                key={agency.id}
                className="grid grid-cols-[5.5rem_1fr_4.5rem] items-center gap-3 text-sm"
              >
                <abbr
                  title={agency.name}
                  className="font-semibold break-words no-underline"
                >
                  {agency.code || agency.name}
                </abbr>
                <span
                  aria-hidden="true"
                  className="h-2 rounded-full bg-[var(--data-track)]"
                >
                  <span
                    className="block h-full rounded-full bg-[var(--data-navy)]"
                    style={{
                      width: `${((agency.spent ?? 0) / topAgency) * 100}%`,
                    }}
                  />
                </span>
                <span className="text-end tabular-nums">
                  {money(agency.spent!)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {description && lead && (
        <section>
          <PanelHeading>The plan’s description</PanelHeading>
          <p className="text-sm leading-relaxed whitespace-pre-line text-foreground/85">
            {more ? description : lead.lead}
          </p>
          {lead.more && (
            <button
              type="button"
              aria-expanded={more}
              onClick={() => setMore(!more)}
              className={cn(linkClass, "mt-2 text-sm")}
            >
              {more ? "Show less" : "Read the full text"}
            </button>
          )}
        </section>
      )}
    </div>
  );
}

export function CountryDossier({
  code,
  manifest,
  annual,
  results,
  withResults,
  onSelect,
  onChangeCountry,
}: {
  code: string;
  manifest: UninfoManifest;
  annual: UninfoAnnualExpenditure;
  results: ResultFramework[];
  withResults: Set<string>;
  onSelect: (code: string) => void;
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
  const resultsFramework = results.find((item) => item.planId === planId);
  const [open, setOpen] = useState<UninfoFrameworkNode>();
  const [showAll, setShowAll] = useState(false);
  const [priorityFocus, setPriorityFocus] = useState<{
    id: string;
    at: number;
  }>();
  const indicatorsRef = useRef<HTMLDivElement>(null);
  const region = countryRegion(code);

  const framework = plan?.framework ?? [];
  const visible = showAll ? framework : framework.slice(0, 6);

  // Plans with indicators on this page, one country each; same region
  // first. Few plans have indicators, so none of them is "near".
  const suggestions = withResults.has(code)
    ? []
    : results
        .map((item) => {
          const codes = Object.entries(manifest.countries)
            .filter(([, entry]) => entry.plan_ids.includes(item.planId))
            .map(([key]) => key);
          const pick =
            codes.find((key) => countryRegion(key) === region) ?? codes[0];
          return pick
            ? {
                code: pick,
                label: unName(item.label.split(" ·")[0]),
                near: countryRegion(pick) === region,
              }
            : null;
        })
        .filter((item) => item !== null)
        .sort((a, b) => Number(b.near) - Number(a.near));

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
        onPlanChange={(id) => {
          setPlanId(id);
          setShowAll(false);
        }}
        onChangeCountry={onChangeCountry}
      >
        {!withResults.has(code) && (
          <p className="mt-6 max-w-3xl rounded-[var(--radius-tile)] border border-[var(--panel-rule)] bg-white/70 px-4 py-3 text-sm leading-relaxed">
            <span className="font-semibold">
              No indicators for {country.name} on this page yet.
            </span>{" "}
            You see its plan and its expenditure.{" "}
            {suggestions.length > 0 && (
              <>
                Plans with indicators:{" "}
                {suggestions.map((item, index) => (
                  <span key={item.code}>
                    {index > 0 && ", "}
                    <button
                      type="button"
                      onClick={() => onSelect(item.code)}
                      className={linkClass}
                    >
                      {item.label}
                    </button>
                  </span>
                ))}
                .
              </>
            )}
          </p>
        )}
      </CountryIntro>
      <CountryMoney
        code={code}
        manifest={manifest}
        annual={annual}
        plan={plan}
      />

      <div className="mt-14">
        <SectionTitle as="h3">What the team set out to do</SectionTitle>
        <p className="mt-2 max-w-2xl text-base text-muted-foreground">
          The plan’s strategic priorities. Open one for its outcomes, outputs
          and the expenditure by organization.
        </p>
        {failed ? (
          <div role="alert" className="mt-6 flex items-center gap-4">
            <p>The plan could not be loaded.</p>
            <ActionPill onClick={retry}>Try again</ActionPill>
          </div>
        ) : !plan ? (
          <div
            role="status"
            aria-label="Loading the plan"
            className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3"
          >
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-64 animate-pulse rounded-[var(--radius-card)] bg-[var(--surface-warm-strong)]"
              />
            ))}
          </div>
        ) : framework.length === 0 ? (
          <p className="mt-6 text-muted-foreground">
            UN INFO publishes no results framework for this plan.
          </p>
        ) : (
          <>
            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visible.map((node, index) => (
                <PriorityCard
                  key={node.id}
                  node={node}
                  index={index}
                  onOpen={setOpen}
                />
              ))}
            </div>
            {framework.length > visible.length && (
              <div className="mt-6 flex justify-center">
                <ActionPill onClick={() => setShowAll(true)}>
                  Show all {framework.length} priorities
                </ActionPill>
              </div>
            )}
          </>
        )}
      </div>

      <div ref={indicatorsRef} className="mt-16 scroll-mt-24">
        {resultsFramework ? (
          <CountryIndicators
            key={resultsFramework.planId}
            framework={resultsFramework}
            priorities={framework}
            focus={priorityFocus}
          />
        ) : null}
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

      <Panel
        open={!!open}
        onClose={() => setOpen(undefined)}
        color={NAVY}
        eyebrow={`Strategic priority ${open ? framework.indexOf(open) + 1 : ""} · ${country.name}`}
        title={open ? stripLevel(open.name) : ""}
        subtitle={`${planKind(summary)} ${planYears(summary)}`}
      >
        {open && (
          <PriorityPanelBody
            node={open}
            onIndicators={
              resultsFramework
                ? () => {
                    setPriorityFocus({ id: String(open.id), at: Date.now() });
                    setOpen(undefined);
                    requestAnimationFrame(() =>
                      indicatorsRef.current?.scrollIntoView({
                        behavior: window.matchMedia(
                          "(prefers-reduced-motion: reduce)",
                        ).matches
                          ? "auto"
                          : "smooth",
                      }),
                    );
                  }
                : undefined
            }
          />
        )}
      </Panel>
    </section>
  );
}
