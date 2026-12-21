"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { ExplorerResult } from "@/lib/result-explorer";
import { openBudgetLink } from "@/lib/secretariat-budget";
import { officeMandates, sectionMandates } from "@/lib/secretariat-mandates";
import { cn } from "@/lib/utils";
import {
  PanelFact,
  PanelFacts,
  PanelLink,
  PanelLinks,
  PanelSection,
  PanelSections,
} from "@/components/look/PanelKit";
import { areaColor, areaShortName, areaStyle } from "@/components/look/area";
import { MoneyFigure, officeTotal, sectionMoney } from "../shared/money";
import { entityLabel, unitFunding, type ProgrammeUnit } from "../shared/units";
import type { VariantProps } from "../types";
import {
  areaPath,
  budgetLine,
  officeAreaPath,
  officeLevelFor,
  officeOpenedFrom,
  subprogrammeLabel,
  type TrailStep,
} from "./office-level";
import { MissionPanel } from "./MissionPanel";
import { Drawer, type ReturnFocus } from "./Drawer";
import {
  hasOfficeLevel,
  unitDisplayName,
  unitMoney,
  type BudgetLevel,
  type BudgetOffice,
  type BudgetPartNode,
  type BudgetSectionNode,
  type Story,
} from "./model";
import { OfficeEvaluations, SectionEvaluations } from "./Evaluations";
import { SectionTexts } from "./SectionTexts";
import {
  MandatesFact,
  OfficeAims,
  OfficeBackground,
  ProgrammePanel,
  TextState,
  mandateCount,
  openSiteName,
} from "./ProgrammePanel";
import { useEntityFile } from "../shared/card/entity-file";
import styles from "./budget.module.css";

type Shared = Pick<VariantProps, "edition" | "budget" | "mandates" | "context">;

/** Neutral header colour of the budget panels (no priority area); the
 * programme look darkens it (panel.module.css `programmeShell`). */
const budgetInk = "#57534e";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** "Copy link" of a budget panel: the Results page writes the panel key
 * (?budget=1, ?section=, ?office=, ?programme=) into its URL, so the current address
 * is the link (it keeps the filters). */
const copyLink = (label: string) => ({ label });

export type { TrailStep };

/** A path of short labels above a panel: Area › Office › Programme
 * (areaPath), or the budget levels Budget › Part › Section › Office. Each
 * step but the current one opens its level; an area step calls `onArea`
 * (plain text without it). */
export function Trail({
  steps,
  onStep,
  onArea,
  label = "Path",
}: {
  steps: TrailStep[];
  onStep: (level: BudgetLevel) => void;
  onArea?: (storyId: string) => void;
  /** The accessible name of the path. */
  label?: string;
}) {
  return (
    <nav aria-label={label} className="min-w-0 flex-1">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm leading-snug">
        {steps.map((step, index) => {
          const named = step.title && step.title !== step.label;
          const text = (
            <>
              <span className="block max-w-[14rem] truncate">{step.label}</span>
              {named && <span className="sr-only">: {step.title}</span>}
            </>
          );
          const area = step.area;
          const open = step.level
            ? () => onStep(step.level!)
            : area && onArea
              ? () => onArea(area)
              : null;
          return (
            <li key={index} className="inline-flex max-w-full items-center">
              {open ? (
                <button
                  type="button"
                  title={named ? step.title : undefined}
                  onClick={open}
                  className={cn(
                    "rounded-sm text-start font-medium text-un-blue-text hover:underline hover:underline-offset-4",
                    focusRing,
                  )}
                >
                  {text}
                </button>
              ) : (
                <span
                  aria-current={area ? undefined : "page"}
                  title={named ? step.title : undefined}
                  className="font-medium text-foreground"
                >
                  {text}
                </span>
              )}
              {index < steps.length - 1 && (
                <ChevronRight
                  aria-hidden="true"
                  className="ms-1.5 size-3.5 shrink-0 text-foreground/40"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** "In the budget: Part IV · Section 15 · Subprogramme 3" under the path
 * of a programme or a result (budgetLine): the budget structure, and the
 * way to its money by budget section (Open UN knows only sections). Part
 * and section open the budget browser. */
export function BudgetLine({
  unit,
  steps: given,
  onStep,
}: (
  | { unit: ProgrammeUnit; steps?: never }
  | { unit?: never; /** Part › Section of an office. */ steps: TrailStep[] }
) & {
  onStep: (level: BudgetLevel) => void;
}) {
  // A mission (version "With peacekeeping"): its own budget, not a
  // section of the programme budget.
  const mission = unit?.headline.peacekeeping?.mission;
  const steps: TrailStep[] =
    given ??
    (mission
      ? [
          { label: "Peacekeeping budget", level: null },
          { label: `${mission.acronym} (${mission.symbol})`, level: null },
        ]
      : budgetLine(unit!));
  return (
    <nav aria-label="In the budget" data-budget-line="" className="basis-full">
      <p className="text-sm leading-snug">
        In the budget:{" "}
        {steps.map((step, index) => {
          const level = step.level;
          return (
            <span key={index}>
              {index > 0 && " · "}
              {level ? (
                <button
                  type="button"
                  title={step.title}
                  onClick={() => onStep(level)}
                  className={cn(
                    "rounded-sm font-medium text-un-blue-text hover:underline hover:underline-offset-4",
                    focusRing,
                  )}
                >
                  {step.label}
                </button>
              ) : (
                <span title={step.title}>{step.label}</span>
              )}
            </span>
          );
        })}
      </p>
    </nav>
  );
}

/** The path of a programme panel or a result panel and, under it, its
 * place in the budget (one block for the panel header). */
export function ProgrammePath({
  unit,
  office,
  story,
  context,
  current,
  onStep,
  onArea,
}: {
  unit: ProgrammeUnit;
  office: Extract<BudgetLevel, { kind: "office" }> | null;
  story: Pick<Story, "id" | "name">;
  context: Shared["context"];
  current: "programme" | "result";
  onStep: (level: BudgetLevel) => void;
  onArea?: (storyId: string) => void;
}) {
  return (
    <>
      <Trail
        steps={areaPath(
          unit,
          office,
          {
            id: story.id,
            label: areaShortName(story.name, context),
            title: story.name,
          },
          current,
        )}
        onStep={onStep}
        onArea={onArea}
      />
      <BudgetLine unit={unit} onStep={onStep} />
    </>
  );
}

function sectionTrail(section: BudgetSectionNode, current = true): TrailStep[] {
  return [
    { label: "Budget", level: { kind: "budget" } },
    {
      label: `Part ${section.part.number}`,
      title: section.part.title,
      level: { kind: "budget", part: section.part.number },
    },
    {
      label: `Section ${section.number}`,
      title: section.name,
      level: current ? null : { kind: "section", id: section.id },
    },
  ];
}

function officeTrail(
  section: BudgetSectionNode,
  office: BudgetOffice,
): TrailStep[] {
  return [
    ...sectionTrail(section, false),
    {
      label: entityLabel(office.entity),
      title: office.entity.name,
      level: null,
    },
  ];
}

function count(results: number) {
  return `${results.toLocaleString("en")} ${results === 1 ? "result" : "results"}`;
}

/** One row of the budget browser: label line, name, then the result
 * count (no money: the Results page is about programmes and their
 * results; owner, 18 Dec 2026). Without `onOpen` it is plain (no results
 * here). Its look follows ?panel= (budget.module.css). Put rows in a
 * RowList. */
function Row({
  navKey,
  detail,
  title,
  fullTitle,
  meta,
  onOpen,
  label,
}: {
  navKey?: string;
  detail?: string | null;
  title: string;
  fullTitle?: string;
  meta: string;
  onOpen?: () => void;
  label?: string;
}) {
  const body = (
    <>
      <span className={styles.rowText}>
        {detail && <span className={styles.rowDetail}>{detail}</span>}
        <span className={styles.rowTitle} title={fullTitle}>
          {title}
        </span>
        <span className={styles.rowMeta}>{meta}</span>
      </span>
      {onOpen && (
        <ChevronRight aria-hidden="true" className={styles.rowGlyph} />
      )}
    </>
  );
  return (
    <li data-nav-key={navKey}>
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          aria-label={label}
          className={styles.row}
        >
          {body}
        </button>
      ) : (
        <div className={styles.row} data-plain="">
          {body}
        </div>
      )}
    </li>
  );
}

function RowList({ children }: { children: ReactNode }) {
  return <ul className={styles.rows}>{children}</ul>;
}

/** The body of a budget panel: the question sections of the programme
 * panel, in its one vertical rhythm (no rules between them). */
function BudgetBody({ children }: { children: ReactNode }) {
  return (
    <div className={styles.body}>
      <PanelSections className={styles.sections}>{children}</PanelSections>
    </div>
  );
}

/** The budget browser: each part a question section ("Part VI · …"),
 * its sections as rows with their result counts. */
function BudgetLevelBody({
  tree,
  part,
  onOpen,
}: {
  tree: BudgetPartNode[];
  part?: string;
  onOpen: (level: BudgetLevel) => void;
}) {
  const target = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    target.current?.scrollIntoView({ block: "start" });
  }, [part]);
  return (
    <BudgetBody>
      {tree.map((node) => (
        <PanelSection
          key={node.number}
          id={`budget-part-${node.number}`}
          headingRef={node.number === part ? target : undefined}
          question={`Part ${node.number} · ${node.title}`}
        >
          <RowList>
            {node.sections.map((section) =>
              section.results > 0 ? (
                <Row
                  key={section.id}
                  navKey={section.id}
                  detail={`Section ${section.number}`}
                  title={section.name}
                  meta={count(section.results)}
                  onOpen={() => onOpen({ kind: "section", id: section.id })}
                  label={`Section ${section.number} ${section.name}, ${count(section.results)}`}
                />
              ) : (
                <Row
                  key={section.id}
                  detail={`Section ${section.number}`}
                  title={section.name}
                  meta="No results in this budget"
                />
              ),
            )}
          </RowList>
        </PanelSection>
      ))}
    </BudgetBody>
  );
}

/** The programme rows of an office: label line ("Subprogramme 3", with
 * the office where no office heading stands above; "(2025 structure)" for
 * a subprogramme the 2025 annexes report under its earlier number),
 * name, result count. */
function UnitRows({
  units,
  office,
  onOpen,
}: {
  units: ProgrammeUnit[];
  /** Name the office on each row (no office header above). */
  office: boolean;
  onOpen: (level: BudgetLevel) => void;
}) {
  return (
    <>
      {units.map((unit) => {
        const number = subprogrammeLabel(unit);
        const detail = number
          ? [office && entityLabel(unit.entity), number]
              .filter(Boolean)
              .join(" · ")
          : null;
        return (
          <Row
            key={unit.key}
            navKey={unit.key}
            detail={detail}
            title={unitDisplayName(unit)}
            fullTitle={unit.name}
            meta={count(unit.results.length)}
            onOpen={() => onOpen({ kind: "unit", key: unit.key })}
            label={[detail, unitDisplayName(unit), count(unit.results.length)]
              .filter(Boolean)
              .join(", ")}
          />
        );
      })}
    </>
  );
}

/** The section panel (r11): the programmes it covers, grouped by office
 * (each office with subprogrammes: its name and "About <office>", the
 * office panel); the section's own texts only where the budget prints
 * them (Sect. 23); the mandates the budget lists for the section, per
 * fascicle; the evaluations printed for a whole fascicle only (office
 * evaluations are on the office panels). */
function SectionLevelBody({
  section,
  budget,
  mandates,
  year,
  query,
  onOpen,
}: {
  section: BudgetSectionNode;
  budget: Shared["budget"];
  mandates: Shared["mandates"];
  year: number;
  /** The free-text search: its words are marked in the budget texts. */
  query?: string | null;
  onOpen: (level: BudgetLevel) => void;
}) {
  const several = section.offices.length > 1;
  const scopes = sectionMandates(mandates, section.number);
  // Offices without subprogrammes are listed as offices.
  const programmes = section.offices.some((office) => hasOfficeLevel(office));
  // The section's 2025 expenditure and its node on Open UN (owner, 18 Dec
  // 2026: the section level links to Open UN as the office and the
  // programme levels do). One mandate list: a fact beside it; a section
  // printed in several fascicles keeps its list below (never added up).
  const money = sectionMoney(budget, section.id);
  const link = useMemo(
    () => openBudgetLink(budget, budget.sections[section.id]?.nodeIds ?? []),
    [budget, section.id],
  );
  const single = scopes.length === 1 && scopes[0].count > 0 ? scopes[0] : null;
  // A count of 0 is not shown (see ProgrammePanel Facts).
  const listed = scopes.filter((scope) => scope.count > 0);
  return (
    <BudgetBody>
      {(money || single) && (
        <PanelFacts>
          {money && (
            <PanelFact
              label={`Expenditure in ${year}, all sources`}
              value={<MoneyFigure money={money} />}
              href={link.href}
              site={openSiteName}
            />
          )}
          {single && <MandatesFact label="Mandates" scope={single} />}
        </PanelFacts>
      )}
      {/* The section's own text first (only where the budget prints one,
          Sect. 23), then its programmes (owner, 10 Dec 2026). */}
      <SectionTexts section={section.number} query={query} />
      <PanelSection
        question={
          programmes
            ? "Which programmes does it cover?"
            : "Which offices does it cover?"
        }
      >
        {section.offices.map((office) => {
          const own = hasOfficeLevel(office);
          // An office group where it has a panel of its own (it runs
          // subprogrammes), or groups several rows.
          const group = own || (several && office.units.length > 1);
          const name = entityLabel(office.entity);
          return (
            <div key={office.entity.id} className={styles.group}>
              {group && (
                <div className={styles.groupHead}>
                  <span className={styles.groupName}>
                    {office.entity.name}
                    {name !== office.entity.name && ` (${name})`}
                  </span>
                  {own && (
                    <button
                      type="button"
                      className={styles.groupLink}
                      onClick={() =>
                        onOpen({
                          kind: "office",
                          section: section.id,
                          entity: office.entity.id,
                        })
                      }
                    >
                      About {name}
                      <ChevronRight aria-hidden="true" className="size-4" />
                    </button>
                  )}
                </div>
              )}
              <RowList>
                <UnitRows
                  units={office.units}
                  office={several && !group}
                  onOpen={onOpen}
                />
              </RowList>
            </div>
          );
        })}
      </PanelSection>
      {scopes.length > 1 && listed.length > 0 && (
        <PanelSection question="Which mandates does the budget list for it?">
          <PanelLinks>
            {listed.map((scope) => (
              <PanelLink
                key={scope.href}
                href={scope.href}
                external
                description={mandateCount(scope.count)}
              >
                {scope.label}
              </PanelLink>
            ))}
          </PanelLinks>
        </PanelSection>
      )}
      <SectionEvaluations section={section.number} />
    </BudgetBody>
  );
}

/** The office panel (r11, an office with subprogrammes): its money and
 * mandates, what it does ("Mandates and background"), the subprogrammes
 * it runs in this section, how it works (its own strategy) and its
 * evaluations, each text once, at the office level. */
function OfficeLevelBody({
  section,
  office,
  budget,
  mandates,
  year,
  query,
  onOpen,
}: {
  section: BudgetSectionNode;
  office: BudgetOffice;
  budget: Shared["budget"];
  mandates: Shared["mandates"];
  year: number;
  query?: string | null;
  onOpen: (level: BudgetLevel) => void;
}) {
  const file = useEntityFile(office.entity.id);
  const money = officeTotal(budget, office.entity.id);
  const link = useMemo(
    () =>
      openBudgetLink(
        budget,
        unitFunding(
          budget,
          mandates,
          office.units.flatMap((unit) => unit.results),
        ).money.nodeIds,
      ),
    [budget, mandates, office],
  );
  const scope = officeMandates(mandates, section.number, office.entity.id).find(
    (entry) => entry.count > 0,
  );
  const name = entityLabel(office.entity);
  return (
    <BudgetBody>
      {!file.entity && <TextState {...file} />}
      {(money || scope) && (
        <PanelFacts>
          {money && (
            <PanelFact
              label={`Expenditure in ${year}, all sources`}
              value={<MoneyFigure money={money} />}
              href={link.href}
              site={openSiteName}
            />
          )}
          {scope && <MandatesFact label="Mandates" scope={scope} />}
        </PanelFacts>
      )}
      {file.entity && (
        <OfficeBackground
          key={`background-${office.entity.id}`}
          entity={file.entity}
          query={query}
        />
      )}
      <PanelSection question={`Which programmes does ${name} run?`}>
        <RowList>
          <UnitRows units={office.units} office={false} onOpen={onOpen} />
        </RowList>
      </PanelSection>
      {file.entity && (
        <OfficeAims
          key={`aims-${office.entity.id}`}
          entity={file.entity}
          query={query}
        />
      )}
      <OfficeEvaluations
        key={`evaluations-${office.entity.id}`}
        entityId={office.entity.id}
      />
    </BudgetBody>
  );
}

/** The budget browser (D4, F6, F7): one side panel that walks down the
 * programme budget (budget → section → office → programme) and back. The
 * programme level is the same panel as from a chapter's programme
 * table. */
export function BudgetPanel({
  stack,
  tree,
  units,
  stories,
  matches,
  returnFocus,
  onOpen,
  onBack,
  onClose,
  edition,
  budget,
  mandates,
  context,
  query,
  onArea,
}: {
  /** The levels so far; the last one shows (never a result). */
  stack: BudgetLevel[];
  tree: BudgetPartNode[];
  /** Every programme unit with results (all chapters). */
  units: ProgrammeUnit[];
  stories: Story[];
  /** Ids of the results that pass the filter; null: no filter. */
  matches: Set<string> | null;
  returnFocus: ReturnFocus;
  onOpen: (level: BudgetLevel) => void;
  onBack: () => void;
  onClose: () => void;
  /** The free-text search: its words are marked on the result cards. */
  query?: string | null;
  /** The area step of a programme's path: close and go to the area. */
  onArea?: (storyId: string) => void;
} & Shared) {
  const level = stack.at(-1)!;
  const year = edition - 2;
  const back = stack.length > 1 ? onBack : undefined;
  const sections = useMemo(
    () => new Map(tree.flatMap((part) => part.sections).map((s) => [s.id, s])),
    [tree],
  );

  if (level.kind === "result")
    throw new Error("BudgetPanel cannot show a result level");

  if (level.kind === "unit") {
    const unit = units.find((entry) => entry.key === level.key);
    if (!unit) throw new Error(`Unknown programme unit ${level.key}`);
    const story = stories.find((entry) => entry.name === unit.priority);
    if (!story) throw new Error(`No chapter for priority ${unit.priority}`);
    if (unit.headline.peacekeeping)
      return (
        <MissionPanel
          story={story}
          unit={unit}
          matched={
            matches
              ? unit.results.filter((result) => matches.has(result.id))
              : null
          }
          trail={
            <ProgrammePath
              unit={unit}
              office={null}
              story={story}
              context={context}
              current="programme"
              onStep={onOpen}
              onArea={onArea}
            />
          }
          share={copyLink("Copy link to this mission")}
          onBack={back}
          returnFocus={returnFocus}
          onClose={onClose}
          context={context}
          query={query}
        />
      );
    if (!unit.section)
      throw new Error(`Programme unit ${unit.key} has no budget section`);
    if (!sections.has(unit.section.id))
      throw new Error(`Unknown budget section ${unit.section.id}`);
    const money = unitMoney(budget, unit, units);
    const matched: ExplorerResult[] | null = matches
      ? unit.results.filter((result) => matches.has(result.id))
      : null;
    const office = officeLevelFor(unit, units);
    return (
      <ProgrammePanel
        story={story}
        unit={unit}
        matched={matched}
        unitMoney={money.own}
        onOpenOffice={office ? () => onOpen(office) : undefined}
        share={copyLink(
          unit.subprogrammeId
            ? "Copy link to this programme"
            : "Copy link to this office",
        )}
        trail={
          <ProgrammePath
            unit={unit}
            office={office}
            story={story}
            context={context}
            current="programme"
            onStep={onOpen}
            onArea={onArea}
          />
        }
        onBack={back}
        backLabel="Back"
        returnFocus={returnFocus}
        onClose={onClose}
        edition={edition}
        budget={budget}
        mandates={mandates}
        context={context}
        query={query}
      />
    );
  }

  if (level.kind === "office") {
    const section = sections.get(level.section);
    if (!section) throw new Error(`Unknown budget section ${level.section}`);
    const office = section.offices.find(
      (entry) => entry.entity.id === level.entity,
    );
    if (!office || !hasOfficeLevel(office))
      throw new Error(
        `No office panel for ${level.entity} in budget section ${section.number}`,
      );
    const programmes = office.units.filter((unit) => unit.subprogrammeId);
    const name = entityLabel(office.entity);
    // Opened from the office step of a programme's or a result's area
    // path: the same model as there (Area › Office, in the area colour,
    // and its place in the budget). From the budget browser: the budget
    // path, in the budget grey.
    const from = officeOpenedFrom(stack.at(-2), office.units);
    const story = from
      ? stories.find((entry) => entry.name === from.priority)
      : null;
    if (from && !story)
      throw new Error(`No chapter for priority ${from.priority}`);
    const body = (
      <OfficeLevelBody
        section={section}
        office={office}
        budget={budget}
        mandates={mandates}
        query={query}
        year={year}
        onOpen={onOpen}
      />
    );
    return (
      <Drawer
        programme
        open
        onClose={onClose}
        onBack={back}
        backLabel="Back"
        trail={
          story ? (
            <>
              <Trail
                steps={officeAreaPath(office.entity, {
                  id: story.id,
                  label: areaShortName(story.name, context),
                  title: story.name,
                })}
                onStep={onOpen}
                onArea={onArea}
              />
              <BudgetLine
                steps={sectionTrail(section, false).slice(1)}
                onStep={onOpen}
              />
            </>
          ) : (
            <Trail
              label="Budget path"
              steps={officeTrail(section, office)}
              onStep={onOpen}
            />
          )
        }
        returnFocus={returnFocus}
        level={`Office · Section ${section.number}`}
        share={copyLink("Copy link to this office")}
        title={office.entity.name}
        color={story ? areaColor(story.name, context) : budgetInk}
        subtitle={
          <p>
            {name !== office.entity.name && `${name} · `}
            {programmes.length.toLocaleString("en")}{" "}
            {programmes.length === 1
              ? "programme with results"
              : "programmes with results"}
          </p>
        }
      >
        {story ? (
          <div style={areaStyle(story.name, context)}>{body}</div>
        ) : (
          body
        )}
      </Drawer>
    );
  }

  if (level.kind === "section") {
    const section = sections.get(level.id);
    if (!section) throw new Error(`Unknown budget section ${level.id}`);
    return (
      <Drawer
        programme
        open
        onClose={onClose}
        onBack={back}
        backLabel="Back"
        trail={
          <Trail
            label="Budget path"
            steps={sectionTrail(section)}
            onStep={onOpen}
          />
        }
        returnFocus={returnFocus}
        level={`Budget section ${section.number} · Part ${section.part.number}`}
        share={copyLink("Copy link to this budget section")}
        title={section.name}
        color={budgetInk}
        // The budget's "Programme N" of a section is not shown: on this
        // page a programme is a subprogramme or an office.
        subtitle={<p>{count(section.results)}</p>}
      >
        <SectionLevelBody
          section={section}
          budget={budget}
          mandates={mandates}
          year={year}
          query={query}
          onOpen={onOpen}
        />
      </Drawer>
    );
  }

  const all = [...sections.values()];
  const withResults = all.filter((section) => section.results > 0).length;
  const results = all.reduce((sum, section) => sum + section.results, 0);
  return (
    <Drawer
      programme
      open
      onClose={onClose}
      onBack={back}
      backLabel="Back"
      returnFocus={returnFocus}
      level="Programme budget"
      share={copyLink("Copy link to the budget sections")}
      title="Browse by budget section"
      color={budgetInk}
      subtitle={
        <p>
          {all.length} budget sections; {count(results)} in {withResults} of
          them
        </p>
      }
    >
      <BudgetLevelBody tree={tree} part={level.part} onOpen={onOpen} />
    </Drawer>
  );
}
