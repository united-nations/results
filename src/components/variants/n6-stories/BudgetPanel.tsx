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
import {
  renamedSubprogrammeText,
  allSecretariatMoney,
  formatMoneyOn,
  MoneyFigure,
  moneyWords,
  officeTotal,
  type Money,
} from "../shared/money";
import { entityLabel, unitFunding, type ProgrammeUnit } from "../shared/units";
import type { VariantProps } from "../types";
import { officeLevelFor } from "./office-level";
import { Drawer, type ReturnFocus } from "./Drawer";
import {
  hasOfficeLevel,
  officeRests,
  unitDisplayName,
  unitMoney,
  type BudgetLevel,
  type BudgetOffice,
  type BudgetPartNode,
  type BudgetSectionNode,
  type OfficeRest,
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

/** Neutral panel colour for budget levels (no priority area). */
const budgetInk = "#3b3936";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** "Copy link" of a budget panel: the Results page writes the panel key
 * (?budget=1, ?section=, ?office=, ?programme=) into its URL, so the current address
 * is the link (it keeps the filters). */
const copyLink = (label: string) => ({ label });

export type TrailStep = {
  /** Short: "Part VI", "Section 24", "Subprogramme 3", "OCHA". */
  label: string;
  /** The full name: a tooltip, and read after the label by screen
   * readers. Never written out on screen, so the path stays one short
   * line next to "Back". */
  title?: string;
  /** null: the current level (not a link). */
  level: BudgetLevel | null;
};

/** The path of budget levels above a panel: Budget › Part › Section ›
 * programme, in short labels. Each step but the current one opens that
 * level. */
export function Trail({
  steps,
  onStep,
}: {
  steps: TrailStep[];
  onStep: (level: BudgetLevel) => void;
}) {
  return (
    <nav aria-label="Budget path" className="min-w-0 flex-1">
      <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm leading-snug">
        {steps.map((step, index) => {
          const named = step.title && step.title !== step.label;
          const text = (
            <>
              <span className="block max-w-[14rem] truncate">{step.label}</span>
              {named && <span className="sr-only">: {step.title}</span>}
            </>
          );
          return (
            <li key={index} className="inline-flex max-w-full items-center">
              {step.level ? (
                <button
                  type="button"
                  title={named ? step.title : undefined}
                  onClick={() => onStep(step.level!)}
                  className={cn(
                    "rounded-sm text-start font-medium text-un-blue-text hover:underline hover:underline-offset-4",
                    focusRing,
                  )}
                >
                  {text}
                </button>
              ) : (
                <span
                  aria-current="page"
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

/** Budget › Part › Section › office › programme; the programme is the
 * current step. The office step only where the office has a panel of its
 * own (`office`, from officeLevelFor). */
export function unitTrail(
  unit: ProgrammeUnit,
  office: BudgetLevel | null = null,
): TrailStep[] {
  const steps: TrailStep[] = [{ label: "Budget", level: { kind: "budget" } }];
  if (unit.part)
    steps.push({
      label: `Part ${unit.part.number}`,
      title: unit.part.title,
      level: { kind: "budget", part: unit.part.number },
    });
  if (unit.section)
    steps.push({
      label: `Section ${unit.section.number}`,
      title: unit.section.name,
      level: { kind: "section", id: unit.section.id },
    });
  if (office)
    steps.push({
      label: entityLabel(unit.entity),
      title: unit.entity.name,
      level: office,
    });
  steps.push(
    unit.subprogrammeId
      ? {
          label: `Subprogramme ${unit.number}`,
          title: `${unitDisplayName(unit)} (${unit.entity.name})`,
          level: null,
        }
      : {
          label: entityLabel(unit.entity),
          title: unit.entity.name,
          level: null,
        },
  );
  return steps;
}

/** From a result: Budget › Part › Section, each a link. The programme
 * step is left out: the result panel names its programme in a link of
 * its own ("Programme: …" in the header; owner, 7 Dec 2026). */
export function resultTrail(
  unit: ProgrammeUnit,
  office: BudgetLevel | null = null,
): TrailStep[] {
  return unitTrail(unit, office).slice(0, -1);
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

/** One row of the budget browser: label line, name, then results and
 * money. Without `onOpen` it is plain (no results here, or office money
 * not split by programme). Its look follows ?panel= (budget.module.css).
 * Put rows in a `<ul className={styles.rows}>` (RowList). */
function Row({
  navKey,
  detail,
  title,
  fullTitle,
  meta,
  money,
  onOpen,
  label,
}: {
  navKey?: string;
  detail?: string | null;
  title: string;
  fullTitle?: string;
  meta?: string | null;
  money: ReactNode;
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
        <span className={styles.rowMeta}>
          {meta && <>{meta} · </>}
          {money}
        </span>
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

function MoneyText({ row, year }: { row: MoneyRow; year: number }) {
  if (row.money)
    return (
      <>
        <MoneyFigure money={row.money} /> {moneyWords("all", year)}
      </>
    );
  if (row.rest)
    return (
      <>
        <MoneyFigure money={row.rest.money} />, {row.rest.note.join(", ")}
      </>
    );
  return <>{row.noMoney}</>;
}

type MoneyRow = {
  money: Money | null;
  noMoney: string;
  rest: OfficeRest | null;
};

function moneyLabel(row: MoneyRow, year: number) {
  if (row.money)
    return `${formatMoneyOn(row.money)} ${moneyWords("all", year)}`;
  if (row.rest)
    return `${formatMoneyOn(row.rest.money)}, ${row.rest.note.join(", ")}`;
  return row.noMoney;
}

function BudgetLevelBody({
  tree,
  part,
  year,
  onOpen,
}: {
  tree: BudgetPartNode[];
  part?: string;
  year: number;
  onOpen: (level: BudgetLevel) => void;
}) {
  const target = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    target.current?.scrollIntoView({ block: "start" });
  }, [part]);
  return (
    <div className="space-y-8">
      {tree.map((node) => (
        <section
          key={node.number}
          aria-labelledby={`budget-part-${node.number}`}
        >
          <h3
            id={`budget-part-${node.number}`}
            ref={node.number === part ? target : undefined}
            className="flex scroll-mt-4 items-baseline gap-4 text-[length:var(--panel-sub)] leading-[var(--panel-body-leading)] font-semibold text-foreground"
          >
            <span className="min-w-0 flex-1">
              Part {node.number} · {node.title}
            </span>
            {node.money && (
              <span className="text-[length:var(--panel-meta)] font-normal whitespace-nowrap text-muted-foreground tabular-nums">
                <MoneyFigure money={node.money} />
              </span>
            )}
          </h3>
          <div className="mt-3">
            <RowList>
              {node.sections.map((section) => {
                const money = section.money ? (
                  <>
                    <MoneyFigure money={section.money} />{" "}
                    {moneyWords("all", year)}
                  </>
                ) : (
                  "No figure reported"
                );
                return section.results > 0 ? (
                  <Row
                    key={section.id}
                    navKey={section.id}
                    detail={`Section ${section.number}`}
                    title={section.name}
                    meta={count(section.results)}
                    money={money}
                    onOpen={() => onOpen({ kind: "section", id: section.id })}
                    label={[
                      `Section ${section.number} ${section.name}`,
                      count(section.results),
                      section.money &&
                        `${formatMoneyOn(section.money)} ${moneyWords("all", year)}`,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  />
                ) : (
                  <Row
                    key={section.id}
                    detail={`Section ${section.number}`}
                    title={section.name}
                    meta="No results in this budget"
                    money={money}
                  />
                );
              })}
            </RowList>
          </div>
        </section>
      ))}
    </div>
  );
}

function UnitRows({
  units,
  all,
  office,
  budget,
  year,
  onOpen,
}: {
  units: ProgrammeUnit[];
  all: ProgrammeUnit[];
  /** Name the office on each row (no office header above). */
  office: boolean;
  budget: Shared["budget"];
  year: number;
  onOpen: (level: BudgetLevel) => void;
}) {
  const moneys = new Map(
    units.map((unit) => [unit.key, unitMoney(budget, unit, all)]),
  );
  // The office money not split by programme shows once (rows add up).
  const rests = officeRests({
    units,
    offices: () => moneys.get(units[0].key)?.office,
    own: (unit) => moneys.get(unit.key)?.own ?? null,
    filtered: false,
  });
  return (
    <>
      {units.map((unit) => {
        const money = moneys.get(unit.key)!;
        const row: MoneyRow = {
          money: money.own,
          noMoney:
            renamedSubprogrammeText(budget, unit) ??
            rests.words.get(unit.key) ??
            money.noMoney,
          rest: rests.carry.get(unit.key) ?? null,
        };
        const detail = unit.subprogrammeId
          ? [office && entityLabel(unit.entity), `Subprogramme ${unit.number}`]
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
            money={<MoneyText row={row} year={year} />}
            onOpen={() => onOpen({ kind: "unit", key: unit.key })}
            label={[
              detail,
              unitDisplayName(unit),
              count(unit.results.length),
              moneyLabel(row, year),
            ]
              .filter(Boolean)
              .join(", ")}
          />
        );
      })}
      {rests.extra.map((row) => (
        <Row
          key={row.key}
          title={row.label}
          money={
            <MoneyText
              row={{
                money: null,
                noMoney: "",
                rest: { ...row, note: row.note.slice(1) },
              }}
              year={year}
            />
          }
        />
      ))}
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
  units,
  budget,
  mandates,
  year,
  query,
  onOpen,
}: {
  section: BudgetSectionNode;
  units: ProgrammeUnit[];
  budget: Shared["budget"];
  mandates: Shared["mandates"];
  year: number;
  /** The free-text search: its words are marked in the budget texts. */
  query?: string | null;
  onOpen: (level: BudgetLevel) => void;
}) {
  const several = section.offices.length > 1;
  const scopes = sectionMandates(mandates, section.number);
  return (
    <PanelSections>
      {/* The section's own text first (only where the budget prints one,
          Sect. 23), then its programmes (owner, 10 Dec 2026). */}
      <SectionTexts section={section.number} query={query} />
      <PanelSection question="Which programmes does it cover?">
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
                  all={units}
                  office={several && !group}
                  budget={budget}
                  year={year}
                  onOpen={onOpen}
                />
              </RowList>
            </div>
          );
        })}
      </PanelSection>
      {scopes.length > 0 && (
        <PanelSection question="Which mandates does the budget list for it?">
          <PanelLinks>
            {scopes.map((scope) => (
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
    </PanelSections>
  );
}

/** The office panel (r11, an office with subprogrammes): its money and
 * mandates, what it does ("Mandates and background"), the subprogrammes
 * it runs in this section, how it works (its own strategy) and its
 * evaluations, each text once, at the office level. */
function OfficeLevelBody({
  section,
  office,
  units,
  budget,
  mandates,
  year,
  query,
  onOpen,
}: {
  section: BudgetSectionNode;
  office: BudgetOffice;
  units: ProgrammeUnit[];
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
    <PanelSections>
      {!file.entity && <TextState {...file} />}
      {(money || scope) && (
        <PanelFacts>
          {money && (
            <PanelFact
              label={`Expenditure in ${year}, all sources`}
              value={<MoneyFigure money={money} />}
              link={
                <PanelLink href={link.href} external>
                  Open on {openSiteName}
                </PanelLink>
              }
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
      <PanelSection question={`Which subprogrammes does ${name} run?`}>
        <RowList>
          <UnitRows
            units={office.units}
            all={units}
            office={false}
            budget={budget}
            year={year}
            onOpen={onOpen}
          />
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
    </PanelSections>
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
        office={money.office}
        noMoney={money.noMoney}
        onOpenOffice={office ? () => onOpen(office) : undefined}
        share={copyLink(
          unit.subprogrammeId
            ? "Copy link to this subprogramme"
            : "Copy link to this office",
        )}
        trail={<Trail steps={unitTrail(unit, office)} onStep={onOpen} />}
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
    return (
      <Drawer
        open
        onClose={onClose}
        onBack={back}
        backLabel="Back"
        trail={<Trail steps={officeTrail(section, office)} onStep={onOpen} />}
        returnFocus={returnFocus}
        level={`Office · Section ${section.number}`}
        share={copyLink("Copy link to this office")}
        title={office.entity.name}
        color={budgetInk}
        subtitle={
          <p>
            {name !== office.entity.name && `${name} · `}
            {programmes.length.toLocaleString("en")}{" "}
            {programmes.length === 1
              ? "subprogramme with results"
              : "subprogrammes with results"}
          </p>
        }
      >
        <OfficeLevelBody
          section={section}
          office={office}
          units={units}
          budget={budget}
          mandates={mandates}
          query={query}
          year={year}
          onOpen={onOpen}
        />
      </Drawer>
    );
  }

  if (level.kind === "section") {
    const section = sections.get(level.id);
    if (!section) throw new Error(`Unknown budget section ${level.id}`);
    return (
      <Drawer
        open
        onClose={onClose}
        onBack={back}
        backLabel="Back"
        trail={<Trail steps={sectionTrail(section)} onStep={onOpen} />}
        returnFocus={returnFocus}
        level={`Budget section ${section.number} · Part ${section.part.number}`}
        share={copyLink("Copy link to this budget section")}
        title={section.name}
        color={budgetInk}
        subtitle={
          <p>
            {section.programme &&
              `Programme ${section.programme.number}: ${section.programme.title}. `}
            {count(section.results)}
            {section.money &&
              ` · ${formatMoneyOn(section.money)} ${moneyWords("all", year)}`}
          </p>
        }
      >
        <SectionLevelBody
          section={section}
          units={units}
          budget={budget}
          mandates={mandates}
          query={query}
          year={year}
          onOpen={onOpen}
        />
      </Drawer>
    );
  }

  const all = [...sections.values()];
  const withResults = all.filter((section) => section.results > 0).length;
  const results = all.reduce((sum, section) => sum + section.results, 0);
  const total = allSecretariatMoney(budget);
  return (
    <Drawer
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
          {total && `${formatMoneyOn(total)} ${moneyWords("all", year)}, in `}
          {all.length} budget sections; {count(results)} in {withResults} of
          them
        </p>
      }
    >
      <BudgetLevelBody
        tree={tree}
        part={level.part}
        year={year}
        onOpen={onOpen}
      />
    </Drawer>
  );
}
