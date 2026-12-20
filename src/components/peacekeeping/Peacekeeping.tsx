"use client";

import { Suspense, useCallback, useState } from "react";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  PrototypeBar,
  useVariantSelection,
} from "@/components/prototype/PrototypeBar";
import {
  PanelReadMore,
  PanelSection,
  PanelSections,
  SidePanel,
} from "@/components/look";
import type { Highlight, Lead, Mission } from "@/lib/peacekeeping";
import {
  indicatorCount,
  latestActual,
  printed,
  reportHref,
} from "@/lib/peacekeeping";
import { cn } from "@/lib/utils";
import { Framework } from "./Framework";
import { FrameworkTable, hasActual } from "./FrameworkTable";
import { MiniBars } from "./MiniBars";
import { SupportTable } from "./SupportTable";
import styles from "./peacekeeping.module.css";

type View = "missions" | "report";

const views: {
  id: View;
  group: "default" | "other";
  label: string;
  description: string;
}[] = [
  {
    id: "missions",
    group: "default",
    label: "Missions",
    description:
      "Six highlights, then one card per mission with two to four lead indicators (actual years as small bars). A card opens the mission's full framework in the side panel.",
  },
  {
    id: "report",
    group: "other",
    label: "Report view",
    description:
      "One mission at a time, its full framework as the report prints it (component, expected accomplishment, indicators with all years), then the mission support indicators of all missions in one table.",
  },
];

const groups = [
  { id: "default", label: "Default" },
  { id: "other", label: "Other versions" },
] as const;

const carry = ["mission"] as const;

export function PeacekeepingPrototypeBar() {
  return (
    <PrototypeBar
      options={views}
      groups={groups}
      defaultId="missions"
      carry={carry}
    />
  );
}

/** The mission in the URL (?mission=minusca), for links and the panel. */
function useMissionParam(missions: Mission[]) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = params.get("mission");
  const mission = missions.find((m) => m.id === id);
  const set = useCallback(
    (next: string | null) => {
      const query = new URLSearchParams(window.location.search);
      if (next) query.set("mission", next);
      else query.delete("mission");
      const qs = query.toString();
      router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false });
    },
    [pathname, router],
  );
  return [mission, set] as const;
}

function LeadValue({ lead }: { lead: Lead }) {
  const latest = latestActual(lead.indicator);
  const text = latest ? printed(latest) : "–";
  return (
    <span
      className={cn(styles.leadValue, text.length > 10 && styles.leadValueText)}
    >
      {text}
    </span>
  );
}

function Trend({ lead }: { lead: Lead }) {
  const actual = lead.indicator.series.filter(
    (e) => e.kind === "actual" && typeof e.value === "number",
  );
  if (actual.length < 2) return null;
  const first = actual[0];
  return (
    <span className={styles.trend}>
      {first.period}: {printed(first)}
    </span>
  );
}

function RoleChip({ lead }: { lead: Lead }) {
  if (lead.role !== "context") return null;
  return (
    <span
      className={styles.contextChip}
      title="The situation in the country, which the mission does not control"
    >
      Context
    </span>
  );
}

function HighlightCard({
  highlight,
  onOpen,
}: {
  highlight: Highlight;
  onOpen: () => void;
}) {
  const { mission, lead } = highlight;
  const latest = latestActual(lead.indicator);
  return (
    <li>
      <button type="button" className={styles.highlight} onClick={onOpen}>
        <span className={styles.highlightMission}>
          {mission.acronym} · {mission.place}
        </span>
        <span className={styles.highlightNumber}>
          {latest ? printed(latest) : "–"}
        </span>
        <span className={styles.highlightLabel}>{lead.short}</span>
        <span className={styles.highlightFoot}>
          <span>
            in {latest?.period}
            <Trend lead={lead} />
          </span>
          <MiniBars indicator={lead.indicator} size="large" />
        </span>
      </button>
    </li>
  );
}

function MissionCard({
  mission,
  onOpen,
}: {
  mission: Mission;
  onOpen: () => void;
}) {
  const total = indicatorCount(mission, "substantive");
  return (
    <li className={styles.card}>
      <button type="button" className={styles.cardButton} onClick={onOpen}>
        <span className={styles.cardHead}>
          <span className={styles.cardAcronym}>{mission.acronym}</span>
          <span className={styles.cardPlace}>{mission.place}</span>
        </span>
        <span className={styles.cardName}>{mission.name}</span>
        <span className={styles.leads}>
          {mission.leads.map((lead) => (
            <span key={lead.indicator.id} className={styles.lead}>
              <span className={styles.leadText}>
                {lead.short}
                <RoleChip lead={lead} />
              </span>
              <span className={styles.leadFigure}>
                <LeadValue lead={lead} />
                <MiniBars indicator={lead.indicator} />
              </span>
            </span>
          ))}
        </span>
        <span className={styles.cardMore}>
          All {total} indicators <ChevronRight aria-hidden />
        </span>
      </button>
    </li>
  );
}

function ReportLink({ mission }: { mission: Mission }) {
  return (
    <a
      className={styles.reportLink}
      href={reportHref(mission)}
      target="_blank"
      rel="noreferrer"
    >
      Report {mission.symbol}
      <ArrowUpRight aria-hidden />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function PlannedToggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className={styles.toggle}>
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
      Show the planning figures for 2025/26 and 2026/27
    </label>
  );
}

function MissionPanel({
  mission,
  onClose,
}: {
  mission: Mission | undefined;
  onClose: () => void;
}) {
  const [showPlanned, setShowPlanned] = useState(false);
  return (
    <SidePanel
      open={!!mission}
      onOpenChange={(next) => !next && onClose()}
      title={mission?.name ?? ""}
      eyebrow={mission ? `${mission.acronym} · ${mission.place}` : ""}
      color="var(--color-un-blue)"
    >
      {mission && (
        <PanelSections>
          {mission.implementation.length > 0 && (
            <PanelSection question="What happened in 2024/25?">
              <PanelReadMore length={mission.implementation[0].length}>
                {mission.implementation.slice(0, 3).map((p) => (
                  <p key={p.slice(0, 40)} className={styles.panelPara}>
                    {p}
                  </p>
                ))}
              </PanelReadMore>
              <ReportLink mission={mission} />
            </PanelSection>
          )}
          <PanelSection question="What does the mission measure?">
            <PlannedToggle value={showPlanned} onChange={setShowPlanned} />
            <Framework mission={mission} showPlanned={showPlanned} />
          </PanelSection>
        </PanelSections>
      )}
    </SidePanel>
  );
}

function MissionsView({
  missions,
  highlights,
}: {
  missions: Mission[];
  highlights: Highlight[];
}) {
  const [open, setOpen] = useMissionParam(missions);
  const operations = missions.filter((m) => m.kind === "mission");
  const offices = missions.filter((m) => m.kind === "support");
  return (
    <>
      <section aria-labelledby="pk-highlights" className={styles.band}>
        <h2 id="pk-highlights" className={styles.sectionTitle}>
          Selected figures for 2024/25
        </h2>
        <ul className={styles.highlights}>
          {highlights.map((h) => (
            <HighlightCard
              key={`${h.mission.id}-${h.lead.indicator.id}`}
              highlight={h}
              onOpen={() => setOpen(h.mission.id)}
            />
          ))}
        </ul>
      </section>
      <section aria-labelledby="pk-missions" className={styles.band}>
        <h2 id="pk-missions" className={styles.sectionTitle}>
          Peacekeeping missions
        </h2>
        <ul className={styles.cards}>
          {operations.map((m) => (
            <MissionCard key={m.id} mission={m} onOpen={() => setOpen(m.id)} />
          ))}
        </ul>
      </section>
      <section aria-labelledby="pk-offices" className={styles.band}>
        <h2 id="pk-offices" className={styles.sectionTitle}>
          Support offices
        </h2>
        <p className={styles.sectionLead}>
          They serve the missions and other UN operations. Their indicators
          measure services: delivery times, satisfaction, availability.
        </p>
        <ul className={styles.offices}>
          {offices.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className={styles.office}
                onClick={() => setOpen(m.id)}
              >
                <span className={styles.cardAcronym}>{m.acronym}</span>
                <span className={styles.officeName}>{m.name}</span>
                <span className={styles.trend}>
                  {indicatorCount(m)
                    ? `${indicatorCount(m)} indicators`
                    : "No results framework yet"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <MissionPanel mission={open} onClose={() => setOpen(null)} />
    </>
  );
}

function ReportView({ missions }: { missions: Mission[] }) {
  const [selected, setSelected] = useMissionParam(missions);
  const mission = selected ?? missions[0];
  const [showPlanned, setShowPlanned] = useState(false);
  const [showEmpty, setShowEmpty] = useState(false);
  const empty = mission.components
    .flatMap((c) => c.accomplishments.flatMap((a) => a.indicators))
    .filter((i) => !hasActual(i)).length;
  return (
    <>
      <div className={styles.picker} role="tablist" aria-label="Mission">
        {missions.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={m.id === mission.id}
            className={cn(
              styles.pick,
              m.id === mission.id && styles.pickActive,
            )}
            onClick={() => setSelected(m.id)}
          >
            {m.acronym}
          </button>
        ))}
      </div>
      <section className={styles.reportHead} aria-labelledby="pk-report-title">
        <h2 id="pk-report-title" className={styles.sectionTitle}>
          {mission.name}
        </h2>
        <p className={styles.sectionLead}>
          {mission.place} · {indicatorCount(mission)} indicators ·{" "}
          <ReportLink mission={mission} />
        </p>
        <div className={styles.toggles}>
          <PlannedToggle value={showPlanned} onChange={setShowPlanned} />
          {empty > 0 && (
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={showEmpty}
                onChange={(e) => setShowEmpty(e.target.checked)}
              />
              Show {empty} indicators without figures for 2022/23–2024/25
            </label>
          )}
        </div>
      </section>
      <FrameworkTable
        mission={mission}
        showPlanned={showPlanned}
        hideEmpty={!showEmpty}
      />
      <section aria-labelledby="pk-support" className={styles.band}>
        <h2 id="pk-support" className={styles.sectionTitle}>
          How do the missions run? Support indicators, 2024/25
        </h2>
        <p className={styles.sectionLead}>
          Every mission reports the same support indicators. They describe the
          mission&apos;s administration, not its work in the country.
        </p>
        <SupportTable missions={missions} />
      </section>
    </>
  );
}

function Content({
  missions,
  highlights,
}: {
  missions: Mission[];
  highlights: Highlight[];
}) {
  const { active } = useVariantSelection(views, "missions", carry);
  return active.id === "report" ? (
    <ReportView missions={missions} />
  ) : (
    <MissionsView missions={missions} highlights={highlights} />
  );
}

export function Peacekeeping(props: {
  missions: Mission[];
  highlights: Highlight[];
}) {
  return (
    <div className={styles.page}>
      <Suspense>
        <Content {...props} />
      </Suspense>
      <aside className={styles.about}>
        <h2 className={styles.aboutTitle}>About these figures</h2>
        <p>
          Each mission reports its indicators in its budget report for 2026/27,
          with actual figures for 2022/23 to 2024/25. The missions report these
          figures themselves; they are not audited. Planning figures for 2025/26
          and 2026/27 are the assumptions of the budget, not goals: for
          violations or casualties they are estimates, not aims. Figures of
          different missions measure different things and do not add up.
        </p>
      </aside>
    </div>
  );
}
