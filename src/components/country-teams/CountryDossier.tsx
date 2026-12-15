"use client";

import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { ActionPill, SectionTitle } from "@/components/look";
import {
  PanelLink,
  PanelLinks,
  PanelReadMore,
  PanelSection,
  PanelSections,
  PanelText,
} from "@/components/look/PanelKit";
import { UninfoEvaluationLinks } from "@/components/UninfoEvaluationLinks";
import { usePublicJson } from "@/hooks/usePublicJson";
import { cn } from "@/lib/utils";
import type {
  UninfoFrameworkNode,
  UninfoManifest,
  UninfoPlan,
} from "@/lib/uninfo";
import type { ResultFramework } from "@/lib/uninfo-results";
import {
  countNodes,
  countryRegion,
  firstSentence,
  planForYear,
  planKind,
  planYears,
  stripLevel,
  unName,
} from "./data";
import { CountryIntro, linkClass } from "./CountryIntro";
import { CountryIndicators } from "./Indicators";
import { Panel, bodyText } from "./Panel";
import styles from "./country-teams.module.css";

/** Plans of the UN System: SDG 17 navy (not UN blue). */
const NAVY = "#19486a";

/** The first plan shown: the one that covers the year of the results on
 * this page, else the latest. No money in this view either (owner, 15 Dec
 * 2026). */
const RESULTS_YEAR = 2025;

function PriorityCard({
  node,
  index,
  onOpen,
}: {
  node: UninfoFrameworkNode;
  index: number;
  onOpen: (node: UninfoFrameworkNode) => void;
}) {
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
        <p className="flex items-center justify-between text-sm text-muted-foreground">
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
 * is the place for the full text. A row of the panel list (kit rhythm:
 * hairlines, body size, no cards). */
function OutcomeItem({ outcome }: { outcome: UninfoFrameworkNode }) {
  const outputs = outcome.children ?? [];
  const title = stripLevel(outcome.name);
  return (
    <li className="border-t border-[var(--panel-rule)] pt-4 first:border-t-0 first:pt-0">
      <p className="text-[length:var(--panel-meta)] leading-[var(--panel-meta-leading)] text-muted-foreground">
        Outcome {outcome.code}
      </p>
      <p className="font-semibold text-foreground">{title}</p>
      {outputs.length > 0 && (
        <ul className="mt-3 space-y-3">
          {outputs.map((output) => {
            const name = stripLevel(output.name);
            return (
              <li key={output.id}>
                <span className="me-1.5 text-muted-foreground tabular-nums">
                  {output.code}
                </span>
                {name}
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

/** The body of a strategic-priority panel, on the panel kit (r11): one
 * level of questions with hairlines, body 16/1.5, meta 14, the plan's
 * description behind the panel "Read more". No cards. */
function PriorityPanelBody({
  node,
  onIndicators,
}: {
  node: UninfoFrameworkNode;
  onIndicators?: () => void;
}) {
  const description =
    node.description && node.description.trim() !== node.name.trim()
      ? node.description.trim()
      : null;
  const outcomes = node.children ?? [];
  return (
    <PanelSections>
      {outcomes.length > 0 && (
        <PanelSection
          question="What are its outcomes?"
          hint={`${outcomes.length} ${outcomes.length === 1 ? "outcome" : "outcomes"}, with their outputs`}
        >
          <ol className={bodyText}>
            {outcomes.map((outcome) => (
              <OutcomeItem key={outcome.id} outcome={outcome} />
            ))}
          </ol>
          {onIndicators && (
            <PanelLinks className="mt-3">
              <PanelLink onClick={onIndicators}>
                See the indicators of this priority
              </PanelLink>
            </PanelLinks>
          )}
        </PanelSection>
      )}
      {description && (
        <PanelSection question="What does the plan say?">
          <PanelReadMore length={description.length}>
            <PanelText className="whitespace-pre-line">{description}</PanelText>
          </PanelReadMore>
        </PanelSection>
      )}
    </PanelSections>
  );
}

export function CountryDossier({
  code,
  manifest,
  results,
  withResults,
  onSelect,
  onChangeCountry,
}: {
  code: string;
  manifest: UninfoManifest;
  results: ResultFramework[];
  withResults: Set<string>;
  onSelect: (code: string) => void;
  onChangeCountry: () => void;
}) {
  const country = manifest.countries[code];
  const [planId, setPlanId] = useState(() =>
    planForYear(manifest, code, RESULTS_YEAR),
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
            You see its plan.{" "}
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

      <div className="mt-14">
        <SectionTitle as="h3">What the team set out to do</SectionTitle>
        <p className="mt-2 max-w-2xl text-base text-muted-foreground">
          The plan’s strategic priorities. Open one for its outcomes and
          outputs.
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
