"use client";

import type { ReactNode } from "react";
import { resultCountText } from "@/lib/result-counts";
import type { ExplorerResult } from "@/lib/result-explorer";
import { entityNoun } from "@/lib/entity-noun";
import { withBasePath } from "@/lib/paths";
import type { PanelBackTarget, PanelShare } from "@/components/look/SidePanel";
import {
  PanelLink,
  PanelLinks,
  PanelSection,
  PanelSections,
  PanelText,
} from "@/components/look/PanelKit";
import { areaColor, areaShortName, areaStyle } from "@/components/look/area";
import type { VariantProps } from "../types";
import type { ProgrammeUnit } from "../shared/units";
import { ResultLink } from "../shared/card/ResultLink";
import { DocumentSource } from "../shared/card/BudgetSource";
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
  backTo,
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
  backTo?: PanelBackTarget;
  returnFocus: ReturnFocus;
  onClose: () => void;
  context: VariantProps["context"];
  query?: string | null;
}) {
  const openResult = useOpenResult();
  const noun = entityNoun(unit.entity);
  const mission = unit.headline.peacekeeping!.mission;
  const results = matched ?? unit.results;
  return (
    <Drawer
      programme
      open
      onClose={onClose}
      onBack={onBack}
      backTo={backTo}
      // The area of work, as on every programme panel.
      eyebrow={areaShortName(story.name, context)}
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
            question="Selected results"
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
                The {noun}&apos;s budget report ({mission.symbol}) gives these
                results with all their indicators, and the work of mission
                support.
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
            </PanelLinks>
          </PanelSection>
        </PanelSections>
        <DocumentSource
          href={mission.url}
          label={`Read the original in the ${noun}’s budget report`}
          place={mission.symbol}
        />
      </div>
    </Drawer>
  );
}
