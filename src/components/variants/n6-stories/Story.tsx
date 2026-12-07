"use client";

import { priorityAreaPhotoReport } from "@/lib/priority-area-context";
import {
  useCallback,
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import Image from "next/image";
import { ArrowRight, Info, Users } from "lucide-react";
import { ResultCard, has2025Achievement, resultRowCell } from "../shared/card";
import {
  ActionPill,
  Chip,
  SortMenu,
  areaStyle,
  beneficiaryIcon,
  beneficiaryLabel,
} from "@/components/look";
import type { SentenceFilterState } from "../shared/sentence";
import {
  allSecretariatMoney,
  chfNote,
  formatMoneyOn,
  moneyValue,
  moneyWords,
  peacekeepingNote,
  sectionOnlyMoney,
  separateOrganizationsNote,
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
  noOwnMoneyTexts,
  officeRests,
  searchMatch,
  spendingClaim,
  sectionShareBase,
  storyMoney,
  type BudgetLevel,
  type Story as StoryData,
} from "./model";
import { Trail, unitTrail } from "./BudgetPanel";
import { ResultNavProvider, useOpenResult } from "./ResultNav";
import { editorialLeads, rankingApplies } from "@/lib/editorial-order";
import { ProgrammePanel } from "./ProgrammePanel";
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
/** Beneficiary chips shown before "More" (one row at 1440). */
const chipPreview = 3;
/** Programme tiles shown on phones before "Show all". */
const tilePreviewPhone = 3;

function Rail({
  label,
  color,
  actions,
  children,
  className,
}: {
  label: string;
  color: string;
  /** Small controls at the right of the label (sort, "See all"). */
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Reveal
      className={cn(
        // Label above the content: the full page width goes to the cards
        // (a side label column left a wide empty gutter, E8).
        "grid grid-cols-1 gap-y-4",
        className,
      )}
    >
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h3 className="flex items-center gap-2 text-xs font-semibold tracking-[0.12em] text-foreground/75 uppercase">
          <span
            aria-hidden="true"
            className="h-0.5 w-6 rounded-full"
            style={{ background: color }}
          />
          {label}
        </h3>
        {actions}
      </div>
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
          // Focus target when a panel opened from a link closes.
          tabIndex={-1}
          className="mt-4 text-4xl leading-[0.95] font-bold tracking-tight text-foreground outline-none sm:text-5xl"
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
          "flex h-full flex-col justify-end pt-10 pb-10 sm:pb-9",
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
            // Focus target when a panel opened from a link closes.
            tabIndex={-1}
            className="mt-3 text-4xl leading-[0.95] font-bold tracking-tight outline-none sm:text-5xl"
          >
            {story.title}
          </h2>
          {story.headline && (
            <p className="mt-3 max-w-3xl text-base leading-snug font-light text-white/90 sm:text-lg sm:leading-snug lg:text-xl lg:leading-snug">
              {story.headline}
            </p>
          )}
          {story.headline && story.photo && (
            // One source line in every chapter, linked to the chapter in the
            // report PDF; a report spending figure is explained under "About
            // these figures" (S3).
            <p className="mt-3 text-xs text-white/65">
              <a
                href={story.reportHref}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-white/40 underline-offset-2 hover:text-white hover:decoration-white"
              >
                Annual Report {priorityAreaPhotoReport.year} of the
                Secretary-General, page {story.photo.pdfPage} (PDF)
              </a>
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
  scopeNote,
  onBudget,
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
  /** What the chapter money leaves out (C1); given to the first chapter. */
  scopeNote: string | null;
  /** Opens the budget browser at a level (from a programme's path). */
  onBudget: (level: BudgetLevel, opener: HTMLElement | null) => void;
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
  const [aboutOpen, setAboutOpen] = useState(false);
  const aboutId = useId();
  const [sort, setSort] = useState<Sort>("size");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [resultsOpener, setResultsOpener] = useState<HTMLElement | null>(null);
  const openResult = useOpenResult();
  // Following the budget path from a result closes this chapter's panel.
  const leave = useCallback(() => setPanel(null), []);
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

  // With a filter and a small set, every matching result shows, so the
  // count on the chosen chip is what the reader sees.
  const featuredCount = match && results.length <= 6 ? results.length : 3;
  // A free-text search: results that show the searched words on the card
  // come first (S6); the others say where the words are.
  const query = filter.state.query.trim();
  // The editorial ranking leads where nothing else orders the cards: no
  // search (filters only narrow the set; src/lib/editorial-order.ts).
  const featured = useMemo(() => {
    if (rankingApplies({ query }))
      return editorialLeads(results, featuredCount, (rest, count) =>
        featuredResults(rest, count, edition - 2),
      );
    const visible = results.filter(
      (result) => searchMatch(result, query).shown,
    );
    const first = featuredResults(visible, featuredCount, edition - 2);
    return [
      ...first,
      ...featuredResults(
        results.filter((result) => !visible.includes(result)),
        featuredCount - first.length,
        edition - 2,
      ),
    ];
  }, [results, featuredCount, edition, query]);
  const allIn2025 = featured.every(has2025Achievement);

  // Money by the shared rule (as in the Zoom map): programmes carry their
  // own share, offices their whole budget line; never a single result.
  const money = useMemo(() => storyMoney(budget, story), [budget, story]);
  const noMoney = useMemo(
    () => noOwnMoneyTexts(budget, story),
    [budget, story],
  );
  const { tiles, extraRows } = useMemo(() => {
    const ids = new Set(results.map((result) => result.id));
    const shown = units.filter((unit) =>
      unit.results.some((result) => ids.has(result.id)),
    );
    // Office money not split by programme: once, so the tiles add up.
    const rests = officeRests({
      units: shown,
      offices: (entityId) => money.offices.get(entityId),
      own: (unit) => money.units.get(unit.key) ?? null,
      sections: sectionOnlyMoney(budget, results),
      filtered: Boolean(match),
    });
    const list: TileUnit[] = shown.map((unit) => ({
      unit,
      count: unit.results.filter((result) => ids.has(result.id)).length,
      money: money.units.get(unit.key) ?? null,
      noMoney: rests.words.get(unit.key) ?? noMoney.get(unit.key) ?? "",
      rest: rests.carry.get(unit.key) ?? null,
    }));
    const tileMoney = (tile: TileUnit) =>
      moneyValue(tile.money ?? tile.rest?.money ?? null, "all");
    list.sort(
      (a, b) =>
        (sort === "money" ? tileMoney(b) - tileMoney(a) : b.count - a.count) ||
        b.count - a.count ||
        a.unit.name.localeCompare(b.unit.name),
    );
    return { tiles: list, extraRows: rests.extra };
  }, [results, units, money, noMoney, sort, match, budget]);
  const matchedOf = (unit: ProgrammeUnit) => {
    if (!match) return null;
    const ids = new Set(results.map((result) => result.id));
    return unit.results.filter((result) => ids.has(result.id));
  };

  // UNHCR and UNRWA are budget sections here and organizations in CEB data.
  const separateOrganizations = story.units.some((unit) =>
    /^(unhcr|unrwa)$/i.test(unit.entity.code ?? ""),
  );
  const headingId = `${story.id}-heading`;
  const reportClaim = story.headline ? spendingClaim(story.headline) : null;
  const allSpending = formatMoneyOn(allSecretariatMoney(budget));
  const style = {
    ...areaStyle(story.name, context),
    // The page already pads scrolling by the site header height; leave
    // room for the sentence band.
    scrollMarginTop: "4.5rem",
  } as CSSProperties;

  const visibleChips = moreChips ? chips : chips.slice(0, chipPreview);
  const hiddenChips = chips.length - chipPreview;
  const shownTiles = allTiles ? tiles : tiles.slice(0, tilePreview);

  return (
    <ResultNavProvider leave={leave}>
      <section
        id={story.id}
        data-story
        aria-labelledby={headingId}
        style={style}
        className={cn(styles.bleed, styles.band, "pt-4 pb-12 sm:pt-6 sm:pb-16")}
      >
        <Hero story={story} headingId={headingId} eager={eager} />

        <div
          className={cn(
            pageContainer,
            "mt-8 space-y-10 sm:mt-10 sm:space-y-12",
          )}
        >
          {chips.length > 0 && (
            <Rail label="Who it serves" color={story.color}>
              <div
                role="group"
                aria-label="Show results for one group (changes the sentence above)"
                className={cn(styles.areaChips, "flex flex-wrap gap-2")}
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
                {hiddenChips > 0 && (
                  <button
                    type="button"
                    aria-expanded={moreChips}
                    onClick={() => setMoreChips((value) => !value)}
                    className={cn(
                      "shrink-0 rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap text-un-blue-text hover:underline hover:underline-offset-4",
                      focusRing,
                    )}
                  >
                    {moreChips ? "Fewer" : `+${hiddenChips} more`}
                  </button>
                )}
              </div>
            </Rail>
          )}

          {featured.length > 0 && (
            <Rail
              label={
                match
                  ? "Matching results"
                  : allIn2025
                    ? "Results in 2025"
                    : "Results"
              }
              color={story.color}
              actions={
                results.length > featured.length ? (
                  <ActionPill
                    variant="primary"
                    icon={ArrowRight}
                    aria-haspopup="dialog"
                    onClick={(event) => {
                      setResultsOpener(event.currentTarget);
                      setPanel({
                        kind: "results",
                        opener: event.currentTarget,
                      });
                    }}
                  >
                    See all {ready ? `${results.length} ` : ""}
                    {match ? "matching " : ""}results
                  </ActionPill>
                ) : null
              }
            >
              <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {featured.map((result) => (
                  <li key={result.id} className={resultRowCell}>
                    <ResultCard
                      result={result}
                      context={context}
                      edition={edition}
                      onOpen={openResult}
                      note={query ? searchMatch(result, query).note : null}
                      query={query}
                    />
                  </li>
                ))}
              </ul>
            </Rail>
          )}

          {tiles.length > 0 && (
            <Rail
              label="The programmes behind it"
              color={story.color}
              actions={
                <SortMenu
                  label="Sort programmes"
                  value={sort}
                  onChange={(value) => setSort(value as Sort)}
                  options={[
                    { value: "size", label: "most results" },
                    { value: "money", label: "most money" },
                  ]}
                  align="end"
                />
              }
            >
              <ProgrammeTiles
                units={shownTiles}
                extra={shownTiles.length === tiles.length ? extraRows : []}
                phoneLimit={allTiles ? undefined : tilePreviewPhone}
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
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                {tiles.length > tilePreviewPhone && (
                  // A wrapper hides it: ActionPill's own display would win.
                  <div
                    className={cn(
                      !allTiles && tiles.length <= tilePreview && "sm:hidden",
                    )}
                  >
                    {/* Primary: the tint button would vanish on the band. */}
                    <ActionPill
                      variant="primary"
                      aria-expanded={allTiles}
                      onClick={() => setAllTiles((value) => !value)}
                    >
                      {allTiles
                        ? "Show fewer programmes"
                        : `Show all ${tiles.length} programmes`}
                    </ActionPill>
                  </div>
                )}
                {ready && (
                  <button
                    type="button"
                    aria-expanded={aboutOpen}
                    aria-controls={aboutId}
                    onClick={() => setAboutOpen((value) => !value)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full text-sm font-medium text-un-blue-text hover:underline hover:underline-offset-4",
                      focusRing,
                    )}
                  >
                    <Info aria-hidden="true" className="size-4" />
                    About these figures
                  </button>
                )}
              </div>
              {ready && aboutOpen && (
                // The notes on the money, out of the way until asked for.
                <div
                  id={aboutId}
                  className="mt-3 max-w-3xl space-y-1.5 text-sm text-foreground/75"
                >
                  <p>
                    Money is {moneyWords("all", year)}, for each programme. An
                    office&apos;s money that is not split by programme shows
                    once, so the figures add up.
                  </p>
                  {reportClaim && (
                    // The report's own figure; not comparable with the
                    // programme money here (C1).
                    <p>
                      {reportClaim}
                      {allSpending
                        ? `; the ${allSpending} on this site does not include peacekeeping`
                        : ""}{" "}
                      (
                      {story.headline && story.photo ? (
                        // The same condition as the source line under the
                        // headline, which links this chapter of the PDF.
                        <>
                          Annual Report {priorityAreaPhotoReport.year} of the
                          Secretary-General, linked above
                        </>
                      ) : (
                        <a
                          href={story.reportHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline underline-offset-2"
                        >
                          Annual Report {priorityAreaPhotoReport.year} of the
                          Secretary-General
                        </a>
                      )}
                      ).
                    </p>
                  )}
                  {mentionsPeacekeeping(story) && <p>{peacekeepingNote}</p>}
                  {separateOrganizations && <p>{separateOrganizationsNote}</p>}
                  {scopeNote && <p>{scopeNote}</p>}
                  {units.some((unit) => unit.entity.id === "itc") && (
                    <p>{chfNote}</p>
                  )}
                </div>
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
          query={query}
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
            query={query}
            areaTotal={
              // One base everywhere: the programme's budget section (S8).
              panel.unit.section
                ? sectionShareBase(
                    budget,
                    panel.unit.section,
                    mentionsPeacekeeping(story),
                  )
                : null
            }
            unitMoney={money.units.get(panel.unit.key) ?? null}
            office={money.offices.get(panel.unit.entity.id) ?? null}
            noMoney={noMoney.get(panel.unit.key) ?? ""}
            trail={
              <Trail
                steps={unitTrail(panel.unit)}
                onStep={(level) => {
                  const opener = panel.opener;
                  setPanel(null);
                  onBudget(level, opener);
                }}
              />
            }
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
    </ResultNavProvider>
  );
}
