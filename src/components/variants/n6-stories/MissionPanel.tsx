"use client";

import type { ReactNode } from "react";
import { resultCountText } from "@/lib/result-counts";
import type { ExplorerResult } from "@/lib/result-explorer";
import { withBasePath } from "@/lib/paths";
import type { PanelShare } from "@/components/look/SidePanel";
import {
  PanelLink,
  PanelLinks,
  PanelSection,
  PanelSections,
  PanelText,
} from "@/components/look/PanelKit";
import { areaColor, areaStyle } from "@/components/look/area";
import type { VariantProps } from "../types";
import type { ProgrammeUnit } from "../shared/units";
import { ResultLink } from "../shared/card/ResultLink";
import styles from "../shared/card/card.module.css";
import { Drawer, type ReturnFocus } from "./Drawer";
import { useOpenResult } from "./ResultNav";
import { searchMatch, type Story } from "./model";

/** The panel of a peacekeeping mission on the Results page (version
 * "With peacekeeping"): its results here, and the way to its whole report
 * on the Peacekeeping page. No money: the mission budgets are not part of
 * this page's budget figures. */
export function MissionPanel({
  story,
  unit,
  matched,
  trail,
  share,
  onBack,
  returnFocus,
  onClose,
  context,
  query,
}: {
  story: Pick<Story, "name">;
  unit: ProgrammeUnit;
  /** The results that pass the filter; null: no filter. */
  matched: ExplorerResult[] | null;
  trail: ReactNode;
  share: PanelShare;
  onBack?: () => void;
  returnFocus: ReturnFocus;
  onClose: () => void;
  context: VariantProps["context"];
  query?: string | null;
}) {
  const openResult = useOpenResult();
  const mission = unit.headline.peacekeeping!.mission;
  const results = matched ?? unit.results;
  return (
    <Drawer
      programme
      open
      onClose={onClose}
      onBack={onBack}
      backLabel="Back"
      trail={trail}
      returnFocus={returnFocus}
      share={share}
      title={mission.name}
      color={areaColor(story.name, context)}
      subtitle={<p>{mission.acronym}</p>}
    >
      <div className={styles.panel} style={areaStyle(story.name, context)}>
        <PanelSections className={styles.resultSections}>
          <PanelSection
            id="mission-results"
            question="Results in 2024/25"
            hint={
              results.length === unit.results.length
                ? resultCountText(results.length)
                : `${results.length.toLocaleString("en")} of ${resultCountText(unit.results.length)} match`
            }
          >
            <ul className={styles.related}>
              {results.map((result) => (
                <li key={result.id} data-nav-key={`result:${result.id}`}>
                  <ResultLink
                    result={result}
                    onOpen={openResult}
                    note={query ? searchMatch(result, query).note : null}
                    query={query}
                  />
                </li>
              ))}
            </ul>
          </PanelSection>
          <PanelSection question="Where is the full report?">
            <PanelText>
              <p>
                The mission&apos;s budget report ({mission.symbol}) gives
                these results with all their indicators, and the work of
                mission support.
              </p>
            </PanelText>
            <PanelLinks>
              <PanelLink
                href={withBasePath(
                  `/secretariat/peacekeeping/?mission=${mission.id}`,
                )}
              >
                {mission.acronym} on the Peacekeeping page
              </PanelLink>
              <PanelLink href={mission.url} external>
                Budget report
              </PanelLink>
            </PanelLinks>
          </PanelSection>
        </PanelSections>
      </div>
    </Drawer>
  );
}
