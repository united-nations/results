"use client";

import { useRef, useState } from "react";
import { ArrowRight, ArrowUp } from "lucide-react";
import {
  ActionPill,
  DisplayTitle,
  Eyebrow,
  PillToggle,
  SectionTitle,
  textStyles,
} from "@/components/look";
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
  spendingOf,
  stripLevel,
  unName,
} from "./data";
import { CountryIndicators } from "./Indicators";
import { Panel, PanelHeading } from "./Panel";
import { noSdgColor, sdgs } from "./sdg";
import styles from "./country-teams.module.css";

type SdgFile = Record<
  string,
  {
    color: string | null;
    name: string;
    countries: Record<string, { spent: number }>;
  }
>;

/** Plans and money of the UN System: SDG 17 navy (not UN blue). */
const NAVY = "#19486a";

const linkClass =
  "rounded-full font-semibold text-[var(--link)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]";

/** Required → available → spent as one bar (each layer on the same scale). */
export function FundingBar({
  required,
  available,
  spent,
  className,
}: {
  required: number | null;
  available: number | null;
  spent: number | null;
  className?: string;
}) {
  const maximum = Math.max(required ?? 0, available ?? 0, spent ?? 0, 1);
  const width = (value: number | null) =>
    `${Math.max(0, ((value ?? 0) / maximum) * 100)}%`;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative block h-2 overflow-hidden rounded-full bg-[var(--data-track)]",
        className,
      )}
    >
      {required != null && (
        <span
          className="absolute inset-y-0 start-0 rounded-full bg-[var(--data-navy-25)]"
          style={{ width: width(required) }}
        />
      )}
      {available != null && (
        <span
          className="absolute inset-y-0 start-0 rounded-full bg-[var(--data-navy-45)]"
          style={{ width: width(available) }}
        />
      )}
      {spent != null && (
        <span
          className="absolute inset-y-0 start-0 rounded-full bg-[var(--data-navy)]"
          style={{ width: width(spent) }}
        />
      )}
    </span>
  );
}

function FundingKey({
  required,
  available,
  spent,
}: {
  required: number | null;
  available: number | null;
  spent: number | null;
}) {
  return (
    <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {(
        [
          ["bg-[var(--data-navy)]", "Spent", spent],
          ["bg-[var(--data-navy-45)]", "Available", available],
          ["bg-[var(--data-navy-25)]", "Required", required],
        ] as const
      )
        .filter(([, , value]) => value != null)
        .map(([color, label, value]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={cn("size-2.5 rounded-full", color)}
            />
            {label}{" "}
            <span className="text-foreground tabular-nums">
              {money(value!)}
            </span>
          </span>
        ))}
    </span>
  );
}

function SdgMix({ code, year }: { code: string; year: number }) {
  const { data } = usePublicJson<SdgFile>(
    `/data/uninfo/${year}/uninfo-sdgs.json`,
  );
  if (!data) return null;
  const parts = Object.entries(data)
    .map(([goal, entry]) => ({
      goal,
      amount: entry.countries[code]?.spent ?? 0,
    }))
    .filter((part) => part.amount > 0);
  const total = parts.reduce((sum, part) => sum + part.amount, 0);
  if (!total) return null;
  const linked = parts
    .filter((part) => part.goal !== "unclassified")
    .sort((a, b) => b.amount - a.amount);
  const unlinked = parts.find((part) => part.goal === "unclassified");
  const share = (amount: number) => Math.round((amount / total) * 100);
  const describe = linked
    .slice(0, 3)
    .map(
      (part) =>
        `SDG ${part.goal} ${sdgs[Number(part.goal)].name} ${share(part.amount)}%`,
    )
    .join(", ");
  return (
    <figure className="mt-8 border-t border-[#e2ddd3] pt-6">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-foreground">
          Where the {year} money went, by Sustainable Development Goal
        </span>
        <span className="text-xs text-muted-foreground">
          Share of {money(total)} spent
        </span>
      </figcaption>
      <div
        role="img"
        aria-label={`Largest shares: ${describe}.`}
        className="mt-3 flex h-4 overflow-hidden rounded-full bg-white"
      >
        {[...linked, ...(unlinked ? [unlinked] : [])].map((part) => (
          <span
            key={part.goal}
            title={`${part.goal === "unclassified" ? "Not linked to a Goal" : `SDG ${part.goal} ${sdgs[Number(part.goal)].name}`}: ${money(part.amount)}`}
            className="h-full border-e border-white last:border-e-0"
            style={{
              width: `${(part.amount / total) * 100}%`,
              background:
                part.goal === "unclassified"
                  ? noSdgColor
                  : sdgs[Number(part.goal)].color,
            }}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {linked.slice(0, 4).map((part) => (
          <li key={part.goal} className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-flex size-6 items-center justify-center rounded-md text-[0.6875rem] font-bold text-white"
              style={{ background: sdgs[Number(part.goal)].color }}
            >
              {part.goal}
            </span>
            <span>
              {sdgs[Number(part.goal)].name}{" "}
              <span className="font-semibold tabular-nums">
                {share(part.amount)}%
              </span>
            </span>
          </li>
        ))}
        {linked.length > 4 && (
          <li className="text-muted-foreground">
            +{linked.length - 4} more goals
          </li>
        )}
        {unlinked && share(unlinked.amount) > 0 && (
          <li className="text-muted-foreground">
            {share(unlinked.amount)}% not linked to a Goal
          </li>
        )}
      </ul>
    </figure>
  );
}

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
                <span className="text-muted-foreground">spent</span>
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
          spent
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
          <PanelHeading>Who spent it</PanelHeading>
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
  featured,
  onSelect,
  onChangeCountry,
}: {
  code: string;
  manifest: UninfoManifest;
  annual: UninfoAnnualExpenditure;
  results: ResultFramework[];
  withResults: Set<string>;
  featured: boolean;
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
  const spending = spendingOf(code, annual);
  const resultsFramework = results.find((item) => item.planId === planId);
  const [open, setOpen] = useState<UninfoFrameworkNode>();
  const [showAll, setShowAll] = useState(false);
  const [priorityFocus, setPriorityFocus] = useState<{
    id: string;
    at: number;
  }>();
  const indicatorsRef = useRef<HTMLDivElement>(null);
  const region = countryRegion(code);
  const plans = [...country.plan_ids]
    .map((id) => manifest.plans[String(id)])
    .sort((a, b) => (b.start ?? "").localeCompare(a.start ?? ""));
  const sharedWith = plan?.workspace_countries
    .map(unName)
    .filter((name) => name !== country.name);

  const framework = plan?.framework ?? [];
  const visible = showAll ? framework : framework.slice(0, 6);
  const total = plan?.resources;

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
  const place = spending.shared
    ? `the shared ${unName(spending.shared.label.split(" ·")[0])} plan`
    : country.name;

  return (
    <section
      aria-labelledby="country-dossier-title"
      className={cn(styles.reveal, "mt-14 scroll-mt-24")}
      id="country-dossier"
    >
      <div className="rounded-[var(--radius-band)] bg-[var(--surface-warm)] px-5 py-8 sm:px-10 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Eyebrow>
            {featured ? "Featured country team" : "UN country team"}
            {region && ` · ${region}`}
          </Eyebrow>
          <button
            type="button"
            onClick={onChangeCountry}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-[var(--link)] shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-lift)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
          >
            <ArrowUp aria-hidden="true" className="size-4" />
            Choose another country
          </button>
        </div>
        <DisplayTitle
          as="h2"
          id="country-dossier-title"
          lead={country.name}
          className="mt-3"
        />
        <p className="mt-3 text-lg font-light text-foreground/80 sm:text-xl">
          {planKind(summary)}{" "}
          <span className="font-semibold text-foreground">
            {planYears(summary)}
          </span>
          {sharedWith && sharedWith.length > 0 && (
            <>
              , shared with {sharedWith.length}{" "}
              {sharedWith.length === 1 ? "other country" : "other countries"}
            </>
          )}
        </p>
        {plans.length > 1 && (
          <div className={cn(styles.scroller, "mt-5")}>
            <PillToggle
              label="Framework period"
              value={String(planId)}
              onChange={(value) => {
                setPlanId(Number(value));
                setShowAll(false);
              }}
              options={plans.map((item) => ({
                value: String(item.id),
                label: planYears(item),
              }))}
            />
          </div>
        )}

        {!withResults.has(code) && (
          <p className="mt-6 max-w-3xl rounded-[var(--radius-tile)] border border-[#e2ddd3] bg-white/70 px-4 py-3 text-sm leading-relaxed">
            <span className="font-semibold">
              No indicators for {country.name} on this page yet.
            </span>{" "}
            You see its plan and its money.{" "}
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

        {/* One figure and one sentence, then the bar. */}
        <div className="mt-8 max-w-3xl">
          {spending.amount != null ? (
            <>
              <p className={textStyles.figure}>{money(spending.amount)}</p>
              <p className="mt-2 text-lg leading-relaxed font-light">
                spent by the UN in {place} in {annual.year}
                {spending.shared && " (one total for all its countries)"}.
                {total?.spent != null && (
                  <>
                    {" "}
                    Over the plan so far:{" "}
                    <strong className="font-semibold">
                      {money(total.spent)}
                    </strong>{" "}
                    spent
                    {total.required != null && (
                      <>
                        {" "}
                        of the{" "}
                        <strong className="font-semibold">
                          {money(total.required)}
                        </strong>{" "}
                        it requires
                      </>
                    )}
                    .
                  </>
                )}
              </p>
            </>
          ) : (
            <p className="text-lg leading-relaxed font-light">
              UN INFO has no {annual.year} spending for {place}.
              {total?.spent != null && (
                <>
                  {" "}
                  Over the plan so far:{" "}
                  <strong className="font-semibold">
                    {money(total.spent)}
                  </strong>{" "}
                  spent
                  {total.required != null && (
                    <>
                      {" "}
                      of the{" "}
                      <strong className="font-semibold">
                        {money(total.required)}
                      </strong>{" "}
                      it requires
                    </>
                  )}
                  .
                </>
              )}
            </p>
          )}
          {total && (total.required != null || total.spent != null) && (
            <div className="mt-4">
              <FundingBar {...total} className="h-2.5" />
              <div className="mt-2.5">
                <FundingKey {...total} />
              </div>
            </div>
          )}
        </div>
        <SdgMix code={code} year={annual.year} />
      </div>

      <div className="mt-14">
        <SectionTitle as="h3">What the team set out to do</SectionTitle>
        <p className="mt-2 max-w-2xl text-base text-muted-foreground">
          The plan’s strategic priorities. Open one for its outcomes, outputs
          and who spent the money.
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
