"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  LayoutGrid,
  Map as MapIcon,
} from "lucide-react";
import {
  PanelReadMore,
  PanelSection,
  PanelSections,
  PillToggle,
  SidePanel,
} from "@/components/look";
import type { Lead, Mission } from "@/lib/peacekeeping";
import { indicatorCount, missionKinds, reportHref } from "@/lib/peacekeeping";
import { componentTitle } from "./Framework";
import { AimKey, Figure, ReportRow } from "./Figure";
import { PeacekeepingMap } from "./PeacekeepingMap";
import type { PeacekeepingMapData } from "@/lib/peacekeeping-map";
import {
  customHistoryState,
  updateUrlParams,
  useUrlSearch,
} from "@/components/variants/shared/sentence/url-state";
import { cn } from "@/lib/utils";
import styles from "./peacekeeping.module.css";

/** The mission in the URL (?mission=minusca), for links and the panel,
 * with the URL helpers of the Results page (url-state.ts): `open` pushes
 * a history entry, so Back closes the panel; `close` goes back over that
 * entry (once: a second close before the popstate is ignored), or
 * replaces the address when the panel came with a link or the search.
 * The key is read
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
  return {
    mission,
    unknown,
    dismissUnknown: () => setUnknown(null),
    open,
    close,
    opener,
  };
}

/** Focus after the panel closes: the element that opened it, else the
 * mission's button in the view (the card, or the list under the map: a
 * click on a map mark and a panel opened by a link or the search have no
 * opener). Only a visible element takes the focus; else Radix keeps its
 * default. Radix calls this after the panel is gone. */
function returnFocus(
  opener: { current: HTMLElement | null },
  id: string | undefined,
) {
  return (event: Event) => {
    const visible = (el: HTMLElement | null | undefined) =>
      el?.isConnected && el.getClientRects().length > 0 ? el : null;
    const target =
      visible(opener.current) ||
      (id &&
        (visible(document.getElementById(`pk-open-${id}`)) ||
          visible(document.getElementById(`pk-list-${id}`))));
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

function SourceLink({
  mission,
  label = "Budget report",
}: {
  mission: Mission;
  label?: string;
}) {
  return (
    <a
      className={styles.pageLink}
      href={reportHref(mission)}
      target="_blank"
      rel="noreferrer"
    >
      {label} {mission.symbol}
      <ArrowUpRight aria-hidden />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** At most three figures on a card: what fits at a glance. */
const CARD_LEADS = 3;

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
      {mission.leads.length > 0 ? (
        <ul className={styles.leads}>
          {mission.leads.slice(0, CARD_LEADS).map((lead: Lead) => (
            <li key={lead.indicator.id} className={styles.lead}>
              <Figure indicator={lead.indicator} lead={lead} />
              <span className={styles.leadText}>{lead.short}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.noSeries}>
          {mission.document
            ? "No results framework yet: the extracted document is ACABQ's report on the financing arrangements."
            : "No results framework in the report used here."}
        </p>
      )}
      {total > 0 && (
        <span className={styles.cardMore} aria-hidden>
          All {total} indicators <ChevronRight />
        </span>
      )}
    </li>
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
  // The last mission stays in the panel while it closes (and names the
  // card that gets the focus back).
  const [shown, setShown] = useState(mission);
  if (mission && mission !== shown) setShown(mission);
  const leads = new Map((shown?.leads ?? []).map((l) => [l.indicator.id, l]));
  const substantive = shown?.components.filter((c) => c.kind !== "support");
  const support = shown?.components.filter((c) => c.kind === "support");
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
          {shown.document ? (
            <div className={styles.panelSource}>
              <p>
                The document used here, {shown.symbol}, is the{" "}
                {shown.document.title}. It has no results framework.
              </p>
              <p>{shown.document.note}</p>
              <p>
                Source: <SourceLink mission={shown} label="ACABQ report" />
              </p>
            </div>
          ) : (
            <div className={styles.panelSource}>
              <p>
                The results framework, as the report prints it. Each row: the
                actual figure for 2024/25 and the bars for 2022/23 to 2024/25.
              </p>
              <AimKey />
              <p>
                Source: <SourceLink mission={shown} />
              </p>
            </div>
          )}
          {shown.implementation.length > 0 && (
            <PanelSection question="What happened in 2024/25?">
              <PanelReadMore length={shown.implementation.join(" ").length}>
                {shown.implementation.map((p) => (
                  <p key={p.slice(0, 40)} className={styles.panelPara}>
                    {p}
                  </p>
                ))}
              </PanelReadMore>
            </PanelSection>
          )}
          {substantive?.map((c) => (
            <PanelSection
              key={`${c.number}-${c.name}`}
              question={componentTitle(c)}
            >
              <ComponentRows component={c} leads={leads} />
            </PanelSection>
          ))}
          {/* A service centre's framework is all "support": that is its
              work, so it shows open. Next to a mission's own components,
              the standard support indicators stay closed. */}
          {support && support.length > 0 && !substantive?.length
            ? support.map((c) => (
                <PanelSection
                  key={`${c.number}-${c.name}`}
                  question={componentTitle(c)}
                >
                  <ComponentRows component={c} leads={leads} />
                </PanelSection>
              ))
            : support &&
              support.length > 0 && (
                <PanelSection question="Mission support">
                  <details className={styles.disclosure}>
                    <summary>
                      Show{" "}
                      {support.reduce(
                        (n, c) =>
                          n +
                          c.accomplishments.reduce(
                            (k, a) => k + a.indicators.length,
                            0,
                          ),
                        0,
                      )}{" "}
                      indicators on the mission&apos;s administration
                    </summary>
                    {support.map((c) => (
                      <ComponentRows
                        key={`${c.number}-${c.name}`}
                        component={c}
                        leads={leads}
                      />
                    ))}
                  </details>
                </PanelSection>
              )}
        </PanelSections>
      )}
    </SidePanel>
  );
}

function ComponentRows({
  component,
  leads,
}: {
  component: Mission["components"][number];
  leads: Map<string, Lead>;
}) {
  return (
    <div className={styles.reportComponent}>
      {component.accomplishments.map((a) => (
        <div key={a.id} className={styles.accomplishment}>
          <p className={styles.accomplishmentText}>{a.text}</p>
          <ul className={styles.reportRows}>
            {a.indicators.map((i) => (
              <ReportRow key={i.id} indicator={i} lead={leads.get(i.id)} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Under the map: every mission as a button, by kind, for keyboards and
 * screen readers (the map is an image) and as the focus target after a
 * panel opened from the map closes. Hidden on phones (the cards show). */
function MissionList({
  missions,
  onOpen,
}: {
  missions: Mission[];
  onOpen: (id: string) => void;
}) {
  return (
    <nav aria-label="Missions on the map" className={styles.missionList}>
      {missionKinds.map((k) => (
        <p key={k.kind}>
          <span className={styles.missionListKind}>{k.title}:</span>{" "}
          {missions
            .filter((m) => m.kind === k.kind)
            .map((m) => (
              <button
                key={m.id}
                type="button"
                id={`pk-list-${m.id}`}
                className={styles.missionListButton}
                onClick={() => onOpen(m.id)}
              >
                {m.acronym}
              </button>
            ))}
        </p>
      ))}
    </nav>
  );
}

type Layout = "cards" | "map";

function useLayout(): [Layout, (next: Layout) => void] {
  const search = useUrlSearch();
  const layout: Layout =
    new URLSearchParams(search).get("view") === "map" ? "map" : "cards";
  const set = useCallback((next: Layout) => {
    updateUrlParams({ view: next === "map" ? "map" : null });
  }, []);
  return [layout, set];
}

function MissionCards({
  missions,
  onOpen,
}: {
  missions: Mission[];
  onOpen: (id: string) => void;
}) {
  return (
    <>
      {missionKinds.map((k) => {
        const group = missions.filter((m) => m.kind === k.kind);
        if (!group.length) return null;
        return (
          <section
            key={k.kind}
            aria-labelledby={`pk-${k.kind}`}
            className={styles.band}
          >
            <h2 id={`pk-${k.kind}`} className={styles.sectionTitle}>
              {k.title}
            </h2>
            <p className={styles.sectionLead}>{k.lead}</p>
            <ul className={styles.cards}>
              {group.map((m) => (
                <MissionCard
                  key={m.id}
                  mission={m}
                  onOpen={() => onOpen(m.id)}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}

function Content({
  missions,
  map,
}: {
  missions: Mission[];
  map: PeacekeepingMapData;
}) {
  const panel = useMissionParam(missions);
  const [layout, setLayout] = useLayout();
  return (
    <>
      {panel.unknown && (
        <UnknownMission id={panel.unknown} onDismiss={panel.dismissUnknown} />
      )}
      <div className={styles.viewBar}>
        <div
          className={cn(styles.viewKey, layout === "map" && styles.cardsOnly)}
        >
          <p>
            Big figure: the actual figure for 2024/25 (July 2024 to June 2025).
            Bars: 2022/23 to 2024/25.
          </p>
          <AimKey />
        </div>
        {layout === "map" && (
          <p className={cn(styles.viewKey, styles.mapOnly)}>
            One mark per mission. Select a mark to open the mission&apos;s
            results.
          </p>
        )}
        <PillToggle
          className={styles.viewToggle}
          label="Show the missions as"
          value={layout}
          onChange={setLayout}
          options={[
            { value: "cards", label: "Cards", icon: LayoutGrid },
            { value: "map", label: "Map", icon: MapIcon },
          ]}
        />
      </div>
      {layout === "map" ? (
        <>
          <PeacekeepingMap
            map={map}
            missions={missions}
            selected={panel.mission?.id}
            onOpen={panel.open}
          />
          <MissionList missions={missions} onOpen={panel.open} />
          {/* Phones have no map: the cards stand in for it. */}
          <div className={styles.mapFallback}>
            <MissionCards missions={missions} onOpen={panel.open} />
          </div>
        </>
      ) : (
        <MissionCards missions={missions} onOpen={panel.open} />
      )}
      <MissionPanel
        mission={panel.mission}
        onClose={panel.close}
        opener={panel.opener}
      />
    </>
  );
}

export function Peacekeeping(props: {
  missions: Mission[];
  map: PeacekeepingMapData;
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
          figures themselves; they are not audited. Figures of different
          missions measure different things and do not add up. The reports also
          give planning figures for 2025/26 and 2026/27: they are budget
          assumptions, not goals, and are in the downloads only.
        </p>
        <p>
          The &ldquo;aim&rdquo; tags show the aim as the report words it
          (&ldquo;increase&rdquo;, &ldquo;decrease&rdquo;). They are not a
          verdict on the figure. Where the report sets no aim, or a rise can
          also mean better monitoring (for example, documented violations),
          there is no tag.
        </p>
        <p>
          &ldquo;Same as last year&apos;s plan&rdquo; marks a 2024/25 figure
          that prints exactly the planning figure for 2024/25 of last
          year&apos;s report. It may be a plan, not a measured result: the
          reports do not say.
        </p>
      </aside>
    </div>
  );
}
