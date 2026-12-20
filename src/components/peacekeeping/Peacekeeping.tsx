"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronRight } from "lucide-react";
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
import { Framework, componentTitle } from "./Framework";
import { IndicatorSeries } from "./IndicatorSeries";
import { FrameworkTable, hasActual } from "./FrameworkTable";
import { MiniBars } from "./MiniBars";
import { SupportTable } from "./SupportTable";
import { PeacekeepingMap } from "./PeacekeepingMap";
import type { PeacekeepingMapData } from "@/lib/peacekeeping-map";
import {
  customHistoryState,
  updateUrlParams,
  useUrlSearch,
} from "@/components/variants/shared/sentence/url-state";
import styles from "./peacekeeping.module.css";

type View = "missions" | "map" | "report";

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
    id: "map",
    group: "other",
    label: "Map",
    description:
      "A map of the missions and support offices at the top (one dot each, places from Open UN), then the mission cards. No highlights.",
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

/** The mission in the URL (?mission=minusca), for links and the panel,
 * with the URL helpers of the Results page (url-state.ts): `open` pushes
 * a history entry, so Back closes the panel; `close` goes back over that
 * entry (once: a second close before the popstate is ignored), or
 * replaces the address when the panel came with a link or the search;
 * `select` (the Report-view picker) replaces the address. The key is read
 * from location.search (useUrlSearch), not from Next.js, whose fast path
 * for replaceState does not update useSearchParams. A link to a mission
 * that is not on the page clears the key and shows a notice (as the
 * Results page does for an old ?result=). */
function useMissionParam(missions: Mission[]) {
  const search = useUrlSearch();
  const id = new URLSearchParams(search).get("mission");
  const mission = missions.find((m) => m.id === id);
  const [unknown, setUnknown] = useState<string | null>(null);
  const pending = useRef(0);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (id && !mission) {
      updateUrlParams({ mission: null });
      // The notice names the key the link had (the URL no longer has it).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUnknown(id);
    }
  }, [id, mission]);
  useEffect(() => {
    const done = () => {
      pending.current = 0;
    };
    window.addEventListener("popstate", done);
    return () => window.removeEventListener("popstate", done);
  }, []);
  const open = useCallback((next: string) => {
    const active = document.activeElement;
    opener.current =
      active instanceof HTMLElement && active !== document.body ? active : null;
    setUnknown(null);
    updateUrlParams({ mission: next }, { push: true, state: { pkPanel: 1 } });
  }, []);
  const close = useCallback(() => {
    if (pending.current && performance.now() - pending.current < 1000) return;
    if (customHistoryState().pkPanel === 1) {
      pending.current = performance.now();
      window.history.back();
    } else updateUrlParams({ mission: null });
  }, []);
  const select = useCallback((next: string) => {
    setUnknown(null);
    updateUrlParams({ mission: next });
  }, []);
  return {
    mission,
    unknown,
    dismissUnknown: () => setUnknown(null),
    open,
    close,
    select,
    opener,
  };
}

/** Focus after the panel closes: the element that opened it, else the
 * mission's card button (a panel opened by a link or the search has no
 * opener on the page). Radix calls this after the panel is gone. */
function returnFocus(
  opener: { current: HTMLElement | null },
  id: string | undefined,
) {
  return (event: Event) => {
    const target =
      (opener.current?.isConnected && opener.current) ||
      (id && document.getElementById(`pk-open-${id}`));
    opener.current = null;
    if (target) {
      event.preventDefault();
      target.focus();
    }
  };
}

function UnknownMission({
  id,
  onDismiss,
}: {
  id: string;
  onDismiss: () => void;
}) {
  return (
    <p role="status" className={styles.unknown}>
      The link named the mission “{id}”, which is not on this page. Choose a
      mission below.{" "}
      <button type="button" onClick={onDismiss}>
        Close
      </button>
    </p>
  );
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

/** The aim as the report words it ("increase", "decrease", "zero"): a
 * reading aid, not a verdict on the figure. */
function Aim({ lead }: { lead: Lead }) {
  const same = lead.indicator.priorPlan?.same;
  if (!lead.direction && !same) return null;
  return (
    <span className={styles.aim}>
      {lead.direction &&
        `Aim in the report: ${lead.direction === "up" ? "higher" : "lower"}`}
      {lead.direction && same && " · "}
      {same && "2024/25 equals last year's plan"}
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
  return <span className={styles.contextChip}>Context</span>;
}

function SourceLine({ mission, page }: { mission: Mission; page?: number }) {
  return (
    <a
      className={styles.pageLink}
      href={reportHref(mission, page)}
      target="_blank"
      rel="noreferrer"
    >
      {mission.symbol}
      {page ? `, page ${page}` : ""}
      <ArrowUpRight aria-hidden />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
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
    <li className={styles.highlight}>
      <span className={styles.highlightMission}>
        {mission.acronym} · {mission.place}
      </span>
      <span className={styles.highlightNumber}>
        {latest ? printed(latest) : "–"}
      </span>
      <h3 className={styles.highlightLabel}>
        <button type="button" className={styles.stretched} onClick={onOpen}>
          {lead.short}
        </button>
        <RoleChip lead={lead} />
      </h3>
      <Aim lead={lead} />
      <span className={styles.highlightFoot}>
        <span>
          in {latest?.period}
          <Trend lead={lead} />
        </span>
        <MiniBars indicator={lead.indicator} size="large" />
      </span>
      <span className={styles.above}>
        <SourceLine mission={mission} page={lead.indicator.page} />
      </span>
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
  const total = indicatorCount(mission);
  return (
    <li className={styles.cardButton}>
      <span className={styles.cardHead}>
        <h3 className={styles.cardAcronym}>
          <button
            type="button"
            className={styles.stretched}
            id={`pk-open-${mission.id}`}
            onClick={onOpen}
            aria-describedby={`pk-name-${mission.id}`}
          >
            {mission.acronym}
          </button>
        </h3>
        <span className={styles.cardPlace}>{mission.place}</span>
      </span>
      <span id={`pk-name-${mission.id}`} className={styles.cardName}>
        {mission.name}
      </span>
      <span className={styles.leads}>
        {mission.leads.map((lead) => (
          <span key={lead.indicator.id} className={styles.lead}>
            <span className={styles.leadText}>
              {lead.short}
              <RoleChip lead={lead} />
              <Aim lead={lead} />
            </span>
            <span className={styles.leadFigure}>
              <LeadValue lead={lead} />
              <MiniBars indicator={lead.indicator} />
            </span>
          </span>
        ))}
      </span>
      <span className={styles.cardMore} aria-hidden>
        All {total} indicators <ChevronRight />
      </span>
    </li>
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
  opener,
}: {
  mission: Mission | undefined;
  onClose: () => void;
  opener: { current: HTMLElement | null };
}) {
  const [showPlanned, setShowPlanned] = useState(false);
  // The last mission stays in the panel while it closes (and names the
  // card that gets the focus back).
  const [shown, setShown] = useState(mission);
  if (mission && mission !== shown) setShown(mission);
  return (
    <SidePanel
      open={!!mission}
      onOpenChange={(next) => !next && onClose()}
      onCloseAutoFocus={returnFocus(opener, shown?.id)}
      title={shown?.name ?? ""}
      eyebrow={shown ? `${shown.acronym} · ${shown.place}` : ""}
      color="var(--data-navy)"
      share={shown ? { label: "Copy link to this mission" } : undefined}
    >
      {shown && (
        <PanelSections>
          {shown.leads.length > 0 && (
            <PanelSection question="Which figures does the mission report first?">
              <ul className={styles.panelLeads}>
                {shown.leads.map((lead) => (
                  <li key={lead.indicator.id} className={styles.panelLead}>
                    <p className={styles.panelLeadLabel}>
                      {lead.short}
                      <RoleChip lead={lead} />
                    </p>
                    <Aim lead={lead} />
                    <div className={styles.panelLeadBody}>
                      <IndicatorSeries
                        indicator={lead.indicator}
                        showPlanned={showPlanned}
                      />
                      <MiniBars indicator={lead.indicator} size="large" />
                    </div>
                    <p className={styles.panelLeadFull}>
                      {lead.indicator.id} {lead.indicator.text}
                    </p>
                    <SourceLine mission={shown} page={lead.indicator.page} />
                  </li>
                ))}
              </ul>
            </PanelSection>
          )}
          <PanelSection
            question={`What else does it measure? All ${indicatorCount(shown)} indicators`}
          >
            <PlannedToggle value={showPlanned} onChange={setShowPlanned} />
            {shown.components.length === 0 && (
              <p className={styles.noSeries}>
                The report has no results framework for this cycle.
              </p>
            )}
            {shown.components.map((c) => (
              <details
                key={`${c.number}-${c.name}`}
                className={styles.disclosure}
              >
                <summary>
                  {componentTitle(c)}
                  <span className={styles.trend}>
                    {c.accomplishments.reduce(
                      (n, a) => n + a.indicators.length,
                      0,
                    )}{" "}
                    indicators
                  </span>
                </summary>
                <Framework mission={shown} only={c} showPlanned={showPlanned} />
              </details>
            ))}
          </PanelSection>
          {shown.implementation.length > 0 && (
            <PanelSection question="What happened in 2024/25?">
              <PanelReadMore length={shown.implementation.join(" ").length}>
                {shown.implementation.slice(0, 3).map((p) => (
                  <p key={p.slice(0, 40)} className={styles.panelPara}>
                    {p}
                  </p>
                ))}
              </PanelReadMore>
              <SourceLine mission={shown} />
            </PanelSection>
          )}
        </PanelSections>
      )}
    </SidePanel>
  );
}

function MissionsView({
  missions,
  highlights,
  map,
}: {
  missions: Mission[];
  highlights: Highlight[];
  /** Version "Map": the map replaces the highlights. */
  map?: PeacekeepingMapData;
}) {
  const panel = useMissionParam(missions);
  const operations = missions.filter((m) => m.kind === "mission");
  const offices = missions.filter((m) => m.kind === "support");
  return (
    <>
      {panel.unknown && (
        <UnknownMission id={panel.unknown} onDismiss={panel.dismissUnknown} />
      )}
      {map ? (
        <PeacekeepingMap
          map={map}
          missions={missions}
          selected={panel.mission?.id}
          onOpen={panel.open}
        />
      ) : (
        <section aria-labelledby="pk-highlights" className={styles.band}>
          <h2 id="pk-highlights" className={styles.sectionTitle}>
            Six figures from the reports, 2024/25
          </h2>
          <p className={styles.sectionLead}>
            Chosen to show the range of the missions&apos; work; not a ranking.
            <a href="#pk-missions" className={styles.jump}>
              Go to all missions
            </a>
          </p>
          <ul className={styles.highlights}>
            {highlights.map((h) => (
              <HighlightCard
                key={`${h.mission.id}-${h.lead.indicator.id}`}
                highlight={h}
                onOpen={() => panel.open(h.mission.id)}
              />
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="pk-missions" className={styles.band}>
        <h2 id="pk-missions" className={styles.sectionTitle}>
          Peacekeeping missions
        </h2>
        <p className={styles.sectionLead}>
          Lead figures of each mission, actual 2022/23 to 2024/25. Context: the
          situation in the country, which the mission does not control.
        </p>
        <ul className={styles.cards}>
          {operations.map((m) => (
            <MissionCard
              key={m.id}
              mission={m}
              onOpen={() => panel.open(m.id)}
            />
          ))}
        </ul>
      </section>
      <section aria-labelledby="pk-offices" className={styles.band}>
        <h2 id="pk-offices" className={styles.sectionTitle}>
          Support offices
        </h2>
        <p className={styles.sectionLead}>
          They serve the missions and other UN operations. Their indicators
          measure services only: delivery times, satisfaction, availability.
        </p>
        <ul className={styles.offices}>
          {offices.map((m) => (
            <li key={m.id} className={styles.office}>
              <h3 className={styles.cardAcronym}>
                <button
                  type="button"
                  className={styles.stretched}
                  id={`pk-open-${m.id}`}
                  onClick={() => panel.open(m.id)}
                  aria-describedby={`pk-name-${m.id}`}
                >
                  {m.acronym}
                </button>
              </h3>
              <span id={`pk-name-${m.id}`} className={styles.officeName}>
                {m.name}
              </span>
              <span className={styles.trend}>
                {indicatorCount(m)
                  ? `${indicatorCount(m)} indicators`
                  : "No results framework in this report"}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <MissionPanel
        mission={panel.mission}
        onClose={panel.close}
        opener={panel.opener}
      />
    </>
  );
}

function ReportView({ missions }: { missions: Mission[] }) {
  const {
    mission: selected,
    select,
    unknown,
    dismissUnknown,
  } = useMissionParam(missions);
  const mission = selected ?? missions[0];
  const [showPlanned, setShowPlanned] = useState(false);
  const [showEmpty, setShowEmpty] = useState(false);
  const empty = mission.components
    .flatMap((c) => c.accomplishments.flatMap((a) => a.indicators))
    .filter((i) => !hasActual(i)).length;
  return (
    <>
      {unknown && <UnknownMission id={unknown} onDismiss={dismissUnknown} />}
      <nav className={styles.picker} aria-label="Mission">
        {missions.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={m.id === mission.id}
            className={cn(
              styles.pick,
              m.id === mission.id && styles.pickActive,
            )}
            onClick={() => select(m.id)}
          >
            {m.acronym}
          </button>
        ))}
      </nav>
      <section className={styles.reportHead} aria-labelledby="pk-report-title">
        <h2 id="pk-report-title" className={styles.sectionTitle}>
          {mission.name}
        </h2>
        <p className={styles.sectionLead}>
          {mission.place} · {indicatorCount(mission)} indicators ·{" "}
          <SourceLine mission={mission} />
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
  map,
}: {
  missions: Mission[];
  highlights: Highlight[];
  map: PeacekeepingMapData;
}) {
  const { active } = useVariantSelection(views, "missions", carry);
  if (active.id === "report") return <ReportView missions={missions} />;
  return (
    <MissionsView
      missions={missions}
      highlights={highlights}
      map={active.id === "map" ? map : undefined}
    />
  );
}

export function Peacekeeping(props: {
  missions: Mission[];
  highlights: Highlight[];
  map: PeacekeepingMapData;
}) {
  return (
    <div className={styles.page}>
      <p className={styles.note}>
        The missions report these figures themselves; no one audits them.
        Planning figures for 2025/26 and 2026/27 are what the budget assumes,
        not goals. Figures from different missions measure different things: do
        not add or compare them.
      </p>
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
        <p>
          Under each 2024/25 figure is the planning figure for 2024/25 from last
          year&apos;s report, where the indicator has the same words. Where both
          are the same, the 2024/25 figure may be a plan, not a measured result:
          the reports do not say.
        </p>
      </aside>
    </div>
  );
}
