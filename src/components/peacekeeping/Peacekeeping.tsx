"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, LayoutGrid, Map as MapIcon } from "lucide-react";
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
import { Figure, ReportRow } from "./Figure";
import { PeacekeepingMap } from "./PeacekeepingMap";
import type { PeacekeepingMapData } from "@/lib/peacekeeping-map";
import {
  customHistoryState,
  updateUrlParams,
  useUrlSearch,
} from "@/components/variants/shared/sentence/url-state";
import { DocumentSource } from "@/components/variants/shared/card/BudgetSource";
import panelStyles from "@/components/look/panel.module.css";
import cardStyles from "@/components/variants/shared/card/card.module.css";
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
  const opener = useRef<HTMLElement | SVGElement | null>(null);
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
      (active instanceof HTMLElement || active instanceof SVGElement) &&
      active !== document.body
        ? active
        : null;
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
 * mission's button in the view (its card, or its mark on the map: a
 * panel opened by a link or the search has no opener). Only a visible element takes the focus; else Radix keeps its
 * default. Radix calls this after the panel is gone. */
function returnFocus(
  opener: { current: HTMLElement | SVGElement | null },
  id: string | undefined,
) {
  return (event: Event) => {
    const visible = (el: HTMLElement | SVGElement | null | undefined) =>
      el?.isConnected && el.getClientRects().length > 0 ? el : null;
    const target =
      visible(opener.current) ||
      (id &&
        (visible(document.getElementById(`pk-open-${id}`)) ||
          visible(
            document.getElementById(`pk-mark-${id}`) as SVGElement | null,
          )));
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

/** At most three figures on a card: what fits at a glance. */
const CARD_LEADS = 3;

/** The leads a card shows: results only, never a context figure (the
 * situation in the country, which the mission does not control). */
function cardLeads(mission: Mission) {
  return mission.leads
    .filter((lead) => lead.role !== "context")
    .slice(0, CARD_LEADS);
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
      {cardLeads(mission).length > 0 ? (
        <ul className={styles.leads}>
          {cardLeads(mission).map((lead: Lead) => (
            <li key={lead.indicator.id} className={styles.lead}>
              <Figure indicator={lead.indicator} />
              <span className={styles.leadText}>{lead.short}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.noSeries}>
          {total > 0 && !hasReportedYear(mission)
            ? "New office: its first budget report gives plans only, no results for 2024/25 yet."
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

/** The report gives at least one reported (actual) year. */
function hasReportedYear(mission: Mission) {
  return mission.components.some((c) =>
    c.accomplishments.some((a) =>
      a.indicators.some((i) => i.series.some((e) => e.kind === "actual")),
    ),
  );
}

function MissionPanel({
  mission,
  onClose,
  opener,
}: {
  mission: Mission | undefined;
  onClose: () => void;
  opener: { current: HTMLElement | SVGElement | null };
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
      // The look of the panels on the Results page: solid header, one
      // type scale, directly under the site header.
      dot={false}
      docked
      className={`${panelStyles.resultShell} ${panelStyles.programmeShell}`}
      overlayClassName={panelStyles.resultOverlay}
    >
      {shown && (
        <div className={`${cardStyles.panel} ${cardStyles.resultScale}`}>
          <PanelSections className={cardStyles.resultSections}>
            {!hasReportedYear(shown) && (
              <p className={styles.panelSource}>
                {shown.acronym} started in 2025. Its first budget report gives
                planned figures for 2025/26 and 2026/27 only, so this list has
                no results yet.
              </p>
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
            {support?.map((c) => (
              <PanelSection
                key={`${c.number}-${c.name}`}
                question={
                  substantive?.length
                    ? "Mission support: staff, supplies and services"
                    : componentTitle(c)
                }
              >
                <ComponentRows component={c} leads={leads} />
              </PanelSection>
            ))}
          </PanelSections>
          <DocumentSource
            href={reportHref(shown)}
            label={`Read the original in the budget report of ${shown.acronym}`}
            place={shown.symbol}
          />
        </div>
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
    </div>
  );
}
