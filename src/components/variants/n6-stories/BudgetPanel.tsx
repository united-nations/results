"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import type { ExplorerResult } from "@/lib/result-explorer";
import { cn } from "@/lib/utils";
import {
  PanelSection,
  PanelSections,
  PanelSub,
} from "@/components/look/PanelKit";
import {
  allSecretariatMoney,
  formatMoneyOn,
  MoneyFigure,
  moneyWords,
  type Money,
} from "../shared/money";
import { entityLabel, type ProgrammeUnit } from "../shared/units";
import type { VariantProps } from "../types";
import { Drawer, type ReturnFocus } from "./Drawer";
import {
  officeRests,
  sectionShareBase,
  unitDisplayName,
  unitMoney,
  type BudgetLevel,
  type BudgetPartNode,
  type BudgetSectionNode,
  type OfficeRest,
  type Story,
} from "./model";
import { OfficeEvaluations, SectionEvaluations } from "./Evaluations";
import { SectionTexts } from "./SectionTexts";
import {
  OfficeOverview,
  ProgrammePanel,
  type AreaTotal,
} from "./ProgrammePanel";

type Shared = Pick<VariantProps, "edition" | "budget" | "mandates" | "context">;

/** Neutral panel colour for budget levels (no priority area). */
const budgetInk = "#3b3936";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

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

/** Budget › Part › Section › programme; the programme is the current step. */
export function unitTrail(unit: ProgrammeUnit): TrailStep[] {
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
export function resultTrail(unit: ProgrammeUnit): TrailStep[] {
  return unitTrail(unit).slice(0, -1);
}

function sectionTrail(section: BudgetSectionNode): TrailStep[] {
  return [
    { label: "Budget", level: { kind: "budget" } },
    {
      label: `Part ${section.part.number}`,
      title: section.part.title,
      level: { kind: "budget", part: section.part.number },
    },
    { label: `Section ${section.number}`, title: section.name, level: null },
  ];
}

function count(results: number) {
  return `${results.toLocaleString("en")} ${results === 1 ? "result" : "results"}`;
}

/** One row of the budget browser in the view's card look: label line,
 * name, then results and money. Without `onOpen` it is plain (no results
 * here, or office money not split by programme). */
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
      <span className="min-w-0 flex-1">
        {detail && (
          <span className="block text-[length:var(--panel-meta)] text-muted-foreground">
            {detail}
          </span>
        )}
        <span
          className={cn(
            "block text-pretty",
            onOpen ? "font-semibold text-foreground" : "text-foreground/80",
          )}
          title={fullTitle}
        >
          {title}
        </span>
        <span className="mt-0.5 block text-sm text-foreground/70 tabular-nums">
          {meta && <>{meta} · </>}
          {money}
        </span>
      </span>
      {onOpen && (
        <ChevronRight
          aria-hidden="true"
          className="size-5 shrink-0 text-foreground/40"
        />
      )}
    </>
  );
  const className =
    "flex w-full items-center gap-4 rounded-xl bg-white px-4 py-3 text-start shadow-sm";
  return (
    <li data-nav-key={navKey}>
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          aria-label={label}
          className={cn(
            className,
            "transition-shadow hover:shadow-md",
            focusRing,
          )}
        >
          {body}
        </button>
      ) : (
        <div className={cn(className, "bg-white/60 shadow-none")}>{body}</div>
      )}
    </li>
  );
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
            className="flex scroll-mt-4 items-baseline gap-4 text-[length:var(--panel-sub)] leading-[1.4] font-semibold text-foreground"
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
          <ul className="mt-3 space-y-2">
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
          </ul>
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
          noMoney: rests.words.get(unit.key) ?? money.noMoney,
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

function SectionLevelBody({
  section,
  units,
  budget,
  year,
  query,
  onOpen,
}: {
  section: BudgetSectionNode;
  units: ProgrammeUnit[];
  budget: Shared["budget"];
  year: number;
  /** The free-text search: its words are marked in the overview. */
  query?: string | null;
  onOpen: (level: BudgetLevel) => void;
}) {
  const several = section.offices.length > 1;
  const name = (office: (typeof section.offices)[number]) =>
    entityLabel(office.entity);
  // Rows first (the navigation), then the budget texts and evaluations,
  // each closed (r10 kit, P1 §3.3).
  return (
    <PanelSections>
      <PanelSection question="Which programmes does it cover?">
        <div className="space-y-6">
          {section.offices.map((office) => {
            // An office header only where it groups rows: more than one
            // office in the section, and more than one unit in this office.
            const header = several && office.units.length > 1;
            return (
              <div key={office.entity.id}>
                {header && (
                  <PanelSub>
                    {office.entity.name}
                    {name(office) !== office.entity.name &&
                      ` · ${name(office)}`}
                  </PanelSub>
                )}
                <ul className={cn("space-y-2", header && "mt-3")}>
                  <UnitRows
                    units={office.units}
                    all={units}
                    office={several && !header}
                    budget={budget}
                    year={year}
                    onOpen={onOpen}
                  />
                </ul>
              </div>
            );
          })}
        </div>
      </PanelSection>
      <SectionTexts section={section.number} query={query} />
      {section.offices.map((office) =>
        // The office overview (in full, as in the budget) where it is about
        // this office alone: an office with its own header, or the one
        // office of the section.
        (several && office.units.length > 1) || !several ? (
          <OfficeOverview
            key={`overview-${office.entity.id}`}
            entityId={office.entity.id}
            question={`About ${name(office)}`}
            query={query}
          />
        ) : null,
      )}
      {section.offices.map((office) => (
        <OfficeEvaluations
          key={`evaluations-${office.entity.id}`}
          entityId={office.entity.id}
          shared={false}
          question={
            several
              ? `Has ${name(office)} been evaluated?`
              : "Has it been evaluated?"
          }
        />
      ))}
      <SectionEvaluations section={section.number} />
    </PanelSections>
  );
}

/** The budget browser (D4, F6, F7): one side panel that walks down the
 * programme budget (budget → section → programme) and back. The programme
 * level is the same panel as from a chapter's programme table, but its
 * money compares with the section. */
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
    const section = sections.get(unit.section.id);
    if (!section) throw new Error(`Unknown budget section ${unit.section.id}`);
    const money = unitMoney(budget, unit, units);
    const matched: ExplorerResult[] | null = matches
      ? unit.results.filter((result) => matches.has(result.id))
      : null;
    // A programme compares with its budget section (S8).
    const sectionTotal: AreaTotal | null = sectionShareBase(budget, section);
    return (
      <ProgrammePanel
        story={story}
        unit={unit}
        matched={matched}
        areaTotal={sectionTotal}
        unitMoney={money.own}
        office={money.office}
        noMoney={money.noMoney}
        trail={<Trail steps={unitTrail(unit)} onStep={onOpen} />}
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
        eyebrow={`Part ${section.part.number} · Section ${section.number}`}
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
      eyebrow="Programme budget"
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
