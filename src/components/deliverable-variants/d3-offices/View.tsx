"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import {
  ActionPill,
  areaShortName,
  areaStyle,
  DisplayTitle,
  Eyebrow,
  SectionTitle,
  SortMenu,
} from "@/components/look";
import { formatMoneyOn, officeTotal } from "@/components/variants/shared/money";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import type { SecretariatContext } from "@/lib/secretariat-context";
import type { DeliverableViewProps } from "../types";
import { aggregate2025, useDeliverables } from "../shared/data";
import { areaOrder, useDeliverableFilter } from "../shared/filter";
import {
  formatCount,
  formatDisplay,
  kit,
  Loading,
  PlanMeter,
  plural,
} from "../shared/kit";
import { DeliverableSentence } from "../shared/Sentence";
import {
  buildOffices,
  outputNoun,
  otherPriority,
  type Office,
} from "./offices";
import { OfficePanel } from "./OfficePanel";

type Sort = "area" | "money" | "outputs";

/** Offices shown as cards per group; the rest are rows. */
const featured = 3;

/** Spending of the WHOLE office in 2025 (all its budget lines, all funding
 * sources). It is larger than the money of its programmes with results. */
const wholeOfficeMoney = "whole office, all budget lines";

function money(office: Office, budget: SecretariatBudget) {
  return office.isOffice ? officeTotal(budget, office.id) : null;
}

function matchText(matched: number | null, office: Office) {
  return matched !== null
    ? `${formatCount(matched)} of ${plural(office.records.length, "output")} match`
    : plural(office.records.length, "output");
}

function OfficeCard({
  office,
  budget,
  context,
  onOpen,
  matched,
}: {
  office: Office;
  budget: SecretariatBudget;
  context: SecretariatContext;
  onOpen: () => void;
  /** Outputs matching the search, when searching. */
  matched: number | null;
}) {
  const [lead, ...rest] = office.headline;
  const leadAgg = lead && aggregate2025(lead.rows);
  const spent = formatMoneyOn(money(office, budget));
  return (
    <button
      type="button"
      onClick={onOpen}
      className={kit.card}
      style={areaStyle(office.priority, context)}
    >
      <span className="flex min-w-0 flex-col gap-0.5">
        {office.isOffice && office.code && (
          <span className="text-[1.375rem] leading-tight font-bold tracking-[-0.01em] text-(--area-ink)">
            {office.code}
          </span>
        )}
        <span
          className={
            office.isOffice && office.code
              ? "text-[15px] leading-snug text-muted-foreground"
              : "text-[17px] leading-snug font-semibold"
          }
        >
          {office.shortName}
        </span>
      </span>
      {lead && leadAgg ? (
        <span className="flex flex-col gap-2.5">
          <span className="flex flex-col gap-1">
            <span className="text-[2.5rem] leading-none font-light tracking-[-0.02em] tabular-nums">
              {formatDisplay(leadAgg.actual)}
            </span>
            <span className="text-[15px] leading-snug font-medium">
              {outputNoun(lead, leadAgg.actual)}
            </span>
          </span>
          {leadAgg.rate !== null && <PlanMeter agg={leadAgg} short />}
          {rest.length > 0 && (
            <span className="hidden flex-col gap-0.5 text-[14px] text-muted-foreground sm:flex">
              {rest.slice(0, 2).map((group) => {
                const agg = aggregate2025(group.rows);
                return (
                  <span key={group.key}>
                    <b className="font-semibold text-foreground tabular-nums">
                      {formatDisplay(agg.actual)}
                    </b>{" "}
                    {outputNoun(group, agg.actual)}
                  </span>
                );
              })}
            </span>
          )}
        </span>
      ) : (
        <span className="text-[15px] font-light text-muted-foreground">
          Services and advice, described in words.
        </span>
      )}
      <span className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-un-black/6 pt-3 text-[13px] text-muted-foreground">
        <span>{matchText(matched, office)}</span>
        {spent && (
          <span
            title={`Expenditure in 2025 of the ${wholeOfficeMoney}, all funding sources. The Results views count only the programmes with results, so they can show less for the same office.`}
          >
            <b className="font-semibold text-foreground">{spent}</b> expenditure
            in 2025 (whole office)
          </span>
        )}
      </span>
    </button>
  );
}

/** One office as a compact row: acronym and name, main figure, money. */
function OfficeRow({
  office,
  budget,
  context,
  onOpen,
  matched,
}: {
  office: Office;
  budget: SecretariatBudget;
  context: SecretariatContext;
  onOpen: () => void;
  matched: number | null;
}) {
  const lead = office.headline[0];
  const leadAgg = lead && aggregate2025(lead.rows);
  const spent = formatMoneyOn(money(office, budget));
  return (
    <button
      type="button"
      onClick={onOpen}
      style={areaStyle(office.priority, context)}
      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-0.5 border-t border-un-black/8 px-2 py-3 text-start transition-colors hover:bg-(--area-tint) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(9rem,auto)]"
    >
      <span className="min-w-0 text-[15px] leading-snug">
        {office.isOffice && office.code && (
          <>
            <b className="me-2 font-bold text-(--area-ink)">
              {office.code}
            </b>{" "}
          </>
        )}
        <span className={office.code ? "text-muted-foreground" : ""}>
          {office.shortName}
        </span>
      </span>
      <span className="text-end text-[15px] sm:text-start">
        {lead && leadAgg ? (
          <>
            <b className="font-semibold tabular-nums">
              {formatDisplay(leadAgg.actual)}
            </b>{" "}
            <span className="text-muted-foreground">
              {outputNoun(lead, leadAgg.actual)}
            </span>
          </>
        ) : (
          <span className="text-muted-foreground">in words</span>
        )}
      </span>
      <span className="col-span-2 text-[13px] text-muted-foreground sm:col-span-1 sm:text-end">
        {spent ? `${spent} expenditure in 2025 · ` : ""}
        {matchText(matched, office)}
      </span>
    </button>
  );
}

function AreaGroup({
  priority,
  members,
  render,
  context,
}: {
  priority: string;
  members: Office[];
  render: (office: Office, card: boolean) => ReactNode;
  context: SecretariatContext;
}) {
  const [all, setAll] = useState(false);
  const cards = members.slice(0, featured);
  const rows = members.slice(featured);
  const shownRows = all ? rows : rows.slice(0, 5);
  const lines = members.reduce((sum, office) => sum + office.records.length, 0);
  return (
    <section
      className="flex flex-col gap-5"
      style={areaStyle(priority, context)}
    >
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 rounded-b-[var(--radius-tile,0.75rem)] border-t-4 border-(--area) bg-(--area-tint) px-5 py-4">
        <SectionTitle as="h2" className="text-(--area-ink)">
          {areaShortName(priority, context)}
        </SectionTitle>
        <p className="text-[15px] text-(--area-ink)">
          {plural(
            members.length,
            priority === otherPriority ? "budget line" : "office",
          )}{" "}
          · {plural(lines, "output")}
        </p>
      </header>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((office) => (
          <li key={office.id} className="min-w-0">
            {render(office, true)}
          </li>
        ))}
      </ul>
      {rows.length > 0 && (
        <ul className="border-b border-un-black/8">
          {shownRows.map((office) => (
            <li key={office.id}>{render(office, false)}</li>
          ))}
        </ul>
      )}
      {rows.length > shownRows.length && (
        <ActionPill
          className="self-start"
          icon={ArrowRight}
          onClick={() => setAll(true)}
        >
          Show {rows.length - shownRows.length} more{" "}
          {areaShortName(priority, context)}{" "}
          {priority === otherPriority ? "budget lines" : "offices"}
        </ActionPill>
      )}
    </section>
  );
}

export default function View({ budget, context }: DeliverableViewProps) {
  const { data, failed, retry } = useDeliverables();
  const filter = useDeliverableFilter(data?.records, context);
  const [sort, setSort] = useState<Sort>("area");
  const [openId, setOpenId] = useState<string | null>(null);
  const [allRanked, setAllRanked] = useState(false);
  const offices = useMemo(
    () => (data ? buildOffices(data.records, budget) : []),
    [data, budget],
  );
  const matchedBy = useMemo(
    () => Map.groupBy(filter.matches, (row) => row.entity.id),
    [filter.matches],
  );
  if (!data) return <Loading failed={failed} retry={retry} />;

  const searching = filter.state.query.trim() !== "";
  const visible = offices.filter((office) => matchedBy.has(office.id));
  const order = areaOrder(context);
  const spent = (office: Office) => money(office, budget)?.usd ?? -1;
  const open = offices.find((office) => office.id === openId) ?? null;
  const render = (office: Office, card: boolean) => {
    const props = {
      office,
      budget,
      context,
      onOpen: () => setOpenId(office.id),
      matched: searching ? (matchedBy.get(office.id)?.length ?? 0) : null,
    };
    return card ? <OfficeCard {...props} /> : <OfficeRow {...props} />;
  };
  const ranked = [...visible].sort((a, b) =>
    sort === "money"
      ? spent(b) - spent(a)
      : b.records.length - a.records.length,
  );
  const rankedRows = ranked.slice(6);
  return (
    <section aria-label="Office profiles" className="pt-8 pb-16">
      <DisplayTitle
        as="h2"
        size="page"
        data-page-title="own"
        lead={`${formatCount(visible.length)} ${visible.length === 1 ? "office" : "offices"}`}
      >
        {" "}
        and what each one delivered in 2025
      </DisplayTitle>
      <DeliverableSentence
        className="mt-8"
        variant="compact"
        filter={filter}
        blanks={["area"]}
        lead="Offices working on"
        count={visible.length}
        noun={["office", "offices"]}
        searchPlaceholder="An office or a word"
        aside={
          <SortMenu
            label="Order of the offices"
            value={sort}
            onChange={setSort}
            align="end"
            options={[
              { value: "area", label: "topic" },
              { value: "money", label: "most money" },
              { value: "outputs", label: "most outputs" },
            ]}
          />
        }
      />

      {sort === "area" ? (
        <div className="mt-10 flex flex-col gap-14">
          {[...Map.groupBy(visible, (office) => office.priority)]
            .sort(([a], [b]) => (order.get(a) ?? 99) - (order.get(b) ?? 99))
            .map(([priority, members]) => (
              <AreaGroup
                key={`${priority}|${filter.state.query}`}
                priority={priority}
                members={members}
                render={render}
                context={context}
              />
            ))}
        </div>
      ) : (
        <div className="mt-10 flex flex-col gap-5">
          <Eyebrow>
            {sort === "money"
              ? "Largest 2025 expenditure first (whole office, all sources)"
              : "Most outputs first"}
          </Eyebrow>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {ranked.slice(0, 6).map((office) => (
              <li key={office.id} className="min-w-0">
                {render(office, true)}
              </li>
            ))}
          </ul>
          {rankedRows.length > 0 && (
            <ul className="border-b border-un-black/8">
              {(allRanked ? rankedRows : rankedRows.slice(0, 10)).map(
                (office) => (
                  <li key={office.id}>{render(office, false)}</li>
                ),
              )}
            </ul>
          )}
          {!allRanked && rankedRows.length > 10 && (
            <ActionPill
              className="self-start"
              icon={ArrowRight}
              onClick={() => setAllRanked(true)}
            >
              Show {rankedRows.length - 10} more offices
            </ActionPill>
          )}
        </div>
      )}
      {!visible.length && (
        <p className="py-16 text-2xl font-light text-muted-foreground">
          No office matches. Try another word or topic.
        </p>
      )}
      <OfficePanel
        office={open}
        budget={budget}
        context={context}
        onClose={() => setOpenId(null)}
      />
    </section>
  );
}
