"use client";

import { priorityAreaPhotoReport } from "@/lib/priority-area-context";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, Users } from "lucide-react";
import { ResultCard } from "../shared/card";
import {
  ActionPill,
  Chip,
  PillToggle,
  areaStyle,
  beneficiaryIcon,
  beneficiaryLabel,
} from "@/components/look";
import type { SentenceFilterState } from "../shared/sentence";
import {
  filteredMoneyNote,
  formatMoneyOn,
  moneyScope,
  moneyValue,
  moneyWords,
  peacekeepingNote,
  selectionMoney,
} from "../shared/money";
import type { ExplorerResult } from "@/lib/result-explorer";
import { withBasePath } from "@/lib/paths";
import { pageContainer } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import type { VariantProps } from "../types";
import type { ProgrammeUnit } from "../shared/units";
import {
  countBeneficiaries,
  featuredResults,
  mentionsPeacekeeping,
  reported,
  spendingClaim,
  storyMoney,
  reportYear,
  type Story as StoryData,
} from "./model";
import { LeadFeature } from "./LeadFeature";
import { ProgrammePanel, type AreaTotal } from "./ProgrammePanel";
import { ProgrammeTiles, type TileUnit } from "./ProgrammeTiles";
import { ResultsPanel } from "./ResultsPanel";
import { Reveal, revealData, useShown } from "./Reveal";
import styles from "./stories.module.css";

type Shared = Pick<VariantProps, "edition" | "budget" | "mandates" | "context">;

/** Results and programmes of a chapter that pass the view's filter. */
export type StoryMatch = {
  results: ExplorerResult[];
  units: ProgrammeUnit[];
};

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Programme tiles shown before "Show all". */
const tilePreview = 6;
/** Beneficiary chips shown before "More". */
const chipPreview = 7;

function Rail({
  label,
  color,
  children,
  className,
}: {
  label: string;
  color: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Reveal
      className={cn(
        "grid grid-cols-1 gap-x-12 gap-y-4 lg:grid-cols-[12rem_minmax(0,1fr)]",
        className,
      )}
    >
      <h3 className="flex items-center gap-2 self-start text-xs font-semibold tracking-[0.12em] text-foreground/75 uppercase lg:sticky lg:top-[calc(var(--site-header-height,0px)+5.5rem)] lg:pt-1.5">
        <span
          aria-hidden="true"
          className="h-0.5 w-6 rounded-full"
          style={{ background: color }}
        />
        {label}
      </h3>
      <div className="min-w-0">{children}</div>
    </Reveal>
  );
}

function Hero({
  story,
  headingId,
  eager,
}: {
  story: StoryData;
  headingId: string;
  eager: boolean;
}) {
  const [ref, shown, armed] = useShown<HTMLDivElement>();
  const photo = story.photo;
  const number = String(story.number).padStart(2, "0");
  if (!photo)
    return (
      <div
        ref={ref}
        {...revealData(shown, armed)}
        className={cn(pageContainer, styles.reveal, "pt-12 sm:pt-16")}
      >
        <p className="flex items-center gap-3 text-xs font-semibold tracking-[0.2em] text-foreground/70 uppercase">
          <span className="tabular-nums">Chapter {number}</span>
          <span
            aria-hidden="true"
            className="h-0.5 w-10 rounded-full"
            style={{ background: story.color }}
          />
        </p>
        <h2
          id={headingId}
          className="mt-4 text-4xl leading-[0.95] font-bold tracking-tight text-foreground sm:text-5xl"
        >
          {story.title}
        </h2>
        {story.headline && (
          <p className="mt-4 max-w-2xl text-lg leading-snug font-light text-foreground/80 sm:text-xl">
            {story.headline}
          </p>
        )}
      </div>
    );
  return (
    <div ref={ref} {...revealData(shown, armed)} className={styles.hero}>
      {photo && (
        <Image
          src={withBasePath(photo.src)}
          alt={photo.caption}
          width={photo.width}
          height={photo.height}
          sizes="(min-width: 1200px) 80rem, 100vw"
          loading={eager ? "eager" : undefined}
          fetchPriority={eager ? "high" : undefined}
          className={cn(styles.heroImage, styles.heroPhoto)}
        />
      )}
      <span aria-hidden="true" className={styles.heroShade} />
      <div
        className={cn(
          pageContainer,
          "flex h-full flex-col justify-end pt-16 pb-9 sm:pb-12",
        )}
      >
        <div
          className={cn(styles.reveal, "max-w-3xl")}
          {...revealData(shown, armed)}
        >
          <p className="flex items-center gap-3 text-xs font-semibold tracking-[0.2em] text-white/80 uppercase">
            <span className="tabular-nums">Chapter {number}</span>
            <span
              aria-hidden="true"
              className="h-0.5 w-10 rounded-full"
              style={{ background: "white" }}
            />
          </p>
          <h2
            id={headingId}
            className="mt-4 text-4xl leading-[0.95] font-bold tracking-tight sm:text-6xl"
          >
            {story.title}
          </h2>
          {story.headline && (
            <p className="mt-4 max-w-2xl text-lg leading-snug font-light text-white/90 sm:text-xl sm:leading-snug lg:text-2xl lg:leading-snug">
              {story.headline}
            </p>
          )}
          {story.headline && (
            <p className="mt-3 text-xs text-white/65">
              {spendingClaim(story.headline)
                ? // The report's own figure; not comparable with the
                  // programme money below (C1).
                  `${spendingClaim(story.headline)} (Annual Report ${priorityAreaPhotoReport.year} of the Secretary-General).`
                : `Annual Report ${priorityAreaPhotoReport.year} of the Secretary-General`}
            </p>
          )}
        </div>
      </div>
      {photo && (
        <p
          className="absolute end-4 bottom-3 max-w-[min(28rem,70%)] truncate text-end text-[0.6875rem] text-white/70 sm:end-6"
          title={photo.caption}
        >
          {photo.placeAndDate ? `${photo.placeAndDate} · ` : ""}
          {photo.credit}
        </p>
      )}
    </div>
  );
}

type Panel =
  | { kind: "results"; opener: HTMLElement }
  | {
      kind: "programme";
      unit: ProgrammeUnit;
      opener: HTMLElement;
      /** Opened from the list of results: offer "Back". */
      fromResults: boolean;
    };

type Sort = "size" | "money";

export function Story({
  story,
  match,
  filter,
  eager,
  onAnchor,
  edition,
  budget,
  mandates,
  context,
}: {
  story: StoryData;
  /** The chapter's part that passes the sentence filter; null: no filter. */
  match: StoryMatch | null;
  /** The view's sentence filter: the chips here set its "for". */
  filter: SentenceFilterState;
  /** The first chapter on screen loads its photo at once. */
  eager: boolean;
  /** Called before a chip changes the filter, to keep this chapter in view. */
  onAnchor: (id: string) => void;
} & Shared) {
  const results = match?.results ?? story.results;
  const units = match?.units ?? story.units;
  const who = filter.state.who;
  // Until the filter has read the URL, counts would flash (C7).
  const ready = filter.ready;
  const [moreChips, setMoreChips] = useState(false);
  const [allTiles, setAllTiles] = useState(false);
  const [sort, setSort] = useState<Sort>("size");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [resultsOpener, setResultsOpener] = useState<HTMLElement | null>(null);
  const year = edition - 2;

  // Chips: the chapter's groups. Without a "for", each shows how many of
  // the results here it covers; with one, only the chosen group has a count
  // (the others would need the counts without that choice).
  const chips = useMemo(() => {
    const here = countBeneficiaries(results);
    if (!who) return here;
    // The chosen group comes first, so it is never hidden under "more".
    const others = countBeneficiaries(story.results)
      .filter(({ value }) => value !== who)
      .map(({ value }) => ({ value, count: undefined as number | undefined }));
    return [{ value: who, count: results.length }, ...others];
  }, [results, story.results, who]);
  const chooseWho = (value: string | null) => {
    onAnchor(story.id);
    filter.set({ who: value });
  };

  const featured = useMemo(() => featuredResults(results, 3), [results]);

  // Money by the shared rule (as in the Zoom map): programmes carry their
  // own share, offices their whole budget line; never a single result.
  const money = useMemo(() => storyMoney(budget, story), [budget, story]);
  // Chapter total: without a filter every office here counts its whole
  // line; with one, only the programmes with matching results (and the
  // office rest where a matching programme has no money of its own).
  const total = useMemo(
    () =>
      reported(
        selectionMoney({
          budget,
          results,
          universe: story.results,
          filtered: Boolean(match),
        }),
      ),
    [budget, results, story.results, match],
  );
  const areaTotal = useMemo<AreaTotal | null>(() => {
    const whole = reported(
      selectionMoney({
        budget,
        results: story.results,
        universe: story.results,
        filtered: false,
      }),
    );
    return whole
      ? {
          money: whole,
          programmes: story.units.length,
          title: story.title,
          peacekeeping: mentionsPeacekeeping(story),
        }
      : null;
  }, [budget, story]);
  const tiles = useMemo<TileUnit[]>(() => {
    const ids = new Set(results.map((result) => result.id));
    const list = units
      .map((unit) => ({
        unit,
        count: unit.results.filter((result) => ids.has(result.id)).length,
        money: money.units.get(unit.key) ?? null,
        office: (() => {
          const office = money.offices.get(unit.entity.id);
          return reported(office?.rest ?? office?.total ?? null);
        })(),
      }))
      .filter(({ count }) => count > 0);
    return list.sort(
      (a, b) =>
        (sort === "money"
          ? moneyValue(b.money, "all") - moneyValue(a.money, "all")
          : b.count - a.count) ||
        b.count - a.count ||
        a.unit.name.localeCompare(b.unit.name),
    );
  }, [results, units, money, sort]);
  const matchedOf = (unit: ProgrammeUnit) => {
    if (!match) return null;
    const ids = new Set(results.map((result) => result.id));
    return unit.results.filter((result) => ids.has(result.id));
  };

  const headingId = `${story.id}-heading`;
  const style = {
    ...areaStyle(story.name, context),
    // The page already pads scrolling by the site header height; leave
    // room for the sentence band.
    scrollMarginTop: "4.5rem",
  } as CSSProperties;

  const visibleChips = moreChips ? chips : chips.slice(0, chipPreview);
  const shownTiles = allTiles ? tiles : tiles.slice(0, tilePreview);
  const goalLong = (story.goal?.length ?? 0) > 140;

  return (
    <section
      id={story.id}
      data-story
      aria-labelledby={headingId}
      style={style}
      className={cn(styles.bleed, styles.band, "pt-4 pb-16 sm:pt-6 sm:pb-24")}
    >
      <Hero story={story} headingId={headingId} eager={eager} />

      <div className={cn(pageContainer, "mt-12 space-y-14 sm:mt-16")}>
        {story.goal && !match && (
          <Rail label="Our goal" color={story.color}>
            <p
              className={cn(
                "max-w-3xl font-light text-foreground",
                goalLong
                  ? "text-xl leading-normal sm:text-2xl sm:leading-normal"
                  : "text-2xl leading-snug sm:text-3xl sm:leading-snug",
              )}
            >
              {story.goal}
            </p>
            <a
              href={story.reportHref}
              target="_blank"
              rel="noreferrer"
              className={cn(
                "mt-4 inline-flex items-center gap-1 rounded-sm text-sm font-medium text-un-blue-text hover:underline hover:underline-offset-4",
                focusRing,
              )}
            >
              Read the chapter in the Annual Report {reportYear}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </Rail>
        )}

        {chips.length > 0 && (
          <Rail label="Who it serves" color={story.color}>
            <div
              role="group"
              aria-label="Show results for one group (changes the sentence above)"
              className={cn(
                styles.areaChips,
                "-mx-4 -my-1 flex [scrollbar-width:none] gap-2 overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] px-4 py-1 sm:mx-0 sm:my-0 sm:flex-wrap sm:overflow-visible sm:[mask-image:none] sm:px-0 sm:py-0",
              )}
            >
              <Chip
                selected={who === null}
                icon={Users}
                onClick={() => chooseWho(null)}
                className="shrink-0"
              >
                Everyone
              </Chip>
              {visibleChips.map(({ value, count }) => (
                <Chip
                  key={value}
                  selected={who === value}
                  icon={beneficiaryIcon(value)}
                  count={ready ? count : undefined}
                  onClick={() => chooseWho(who === value ? null : value)}
                  title={value}
                  className="shrink-0"
                >
                  {value === who && filter.display.who
                    ? filter.display.who
                    : beneficiaryLabel(value)}
                </Chip>
              ))}
              {chips.length > chipPreview && (
                <button
                  type="button"
                  onClick={() => setMoreChips((value) => !value)}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap text-un-blue-text hover:underline hover:underline-offset-4",
                    focusRing,
                  )}
                >
                  {moreChips ? "Fewer" : `${chips.length - chipPreview} more`}
                </button>
              )}
            </div>
          </Rail>
        )}

        {featured.length > 0 && (
          <Rail
            label={match ? "Matching results" : "What was achieved"}
            color={story.color}
          >
            <ul className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
              {featured.map((result, index) => (
                <li
                  key={result.id}
                  className={index === 0 ? "md:col-span-2" : ""}
                >
                  {index === 0 ? (
                    <LeadFeature
                      result={result}
                      context={context}
                      edition={edition}
                    />
                  ) : (
                    <ResultCard
                      result={result}
                      context={context}
                      edition={edition}
                    />
                  )}
                </li>
              ))}
            </ul>
            {results.length > featured.length && (
              <ActionPill
                variant="primary"
                icon={ArrowRight}
                aria-haspopup="dialog"
                className="mt-6"
                onClick={(event) => {
                  setResultsOpener(event.currentTarget);
                  setPanel({ kind: "results", opener: event.currentTarget });
                }}
              >
                See all {ready ? `${results.length} ` : ""}
                {match ? "matching " : ""}results
              </ActionPill>
            )}
          </Rail>
        )}

        {tiles.length > 0 && (
          <Rail label="The programmes behind it" color={story.color}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <p className="max-w-2xl text-sm text-foreground/75">
                {!ready ? null : match ? (
                  <>
                    {tiles.length} matching{" "}
                    {tiles.length === 1 ? "programme" : "programmes"}
                    {total && (
                      <>
                        :{" "}
                        <span className="font-semibold text-foreground tabular-nums">
                          {formatMoneyOn(total)}
                        </span>{" "}
                        {moneyWords("all", year)}
                      </>
                    )}
                    .{" "}
                    <span className="text-foreground/60">
                      {filteredMoneyNote}
                    </span>
                  </>
                ) : (
                  total && (
                    <>
                      The offices of these {story.units.length} programmes:{" "}
                      <span className="font-semibold text-foreground tabular-nums">
                        {formatMoneyOn(total)}
                      </span>
                      .{" "}
                      <span className="text-foreground/60">
                        {moneyScope.results} (all funding sources).
                      </span>
                    </>
                  )
                )}
                {ready && mentionsPeacekeeping(story) && ` ${peacekeepingNote}`}
              </p>
              <PillToggle<Sort>
                label="Sort programmes"
                value={sort}
                onChange={setSort}
                options={[
                  { value: "size", label: "Most results" },
                  { value: "money", label: "Most money" },
                ]}
              />
            </div>
            <ProgrammeTiles
              units={shownTiles}
              showCounts={ready}
              year={year}
              onOpen={(unit, opener) =>
                setPanel({
                  kind: "programme",
                  unit,
                  opener,
                  fromResults: false,
                })
              }
            />
            {tiles.length > tilePreview && (
              <ActionPill
                aria-expanded={allTiles}
                className="mt-5"
                onClick={() => setAllTiles((value) => !value)}
              >
                {allTiles
                  ? "Show fewer programmes"
                  : `Show all ${tiles.length} programmes`}
              </ActionPill>
            )}
          </Rail>
        )}
      </div>

      <ResultsPanel
        story={story}
        open={panel?.kind === "results"}
        results={results}
        units={units}
        forWhom={who ? filter.display.who : null}
        // Back to "See all" on close; not while handing over to a programme.
        returnFocus={panel?.kind === "programme" ? null : resultsOpener}
        onClose={() => setPanel(null)}
        onUnit={(unit) =>
          panel &&
          setPanel({
            kind: "programme",
            unit,
            opener: panel.opener,
            fromResults: true,
          })
        }
        edition={edition}
        context={context}
      />
      {panel?.kind === "programme" && (
        <ProgrammePanel
          story={story}
          unit={panel.unit}
          matched={matchedOf(panel.unit)}
          areaTotal={areaTotal}
          unitMoney={money.units.get(panel.unit.key) ?? null}
          office={money.offices.get(panel.unit.entity.id) ?? null}
          returnFocus={panel.opener}
          onBack={
            panel.fromResults
              ? () => setPanel({ kind: "results", opener: panel.opener })
              : undefined
          }
          onClose={() => setPanel(null)}
          edition={edition}
          budget={budget}
          mandates={mandates}
          context={context}
        />
      )}
    </section>
  );
}
