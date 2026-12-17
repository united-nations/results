"use client";

import { priorityAreaPhotoReport } from "@/lib/priority-area-context";
import {
  useId,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import Image from "next/image";
import { ArrowRight, Info } from "lucide-react";
import { ResultCard, has2025Achievement, resultRowCell } from "../shared/card";
import {
  ActionPill,
  Chip,
  SortMenu,
  areaStyle,
  beneficiaryIcon,
  beneficiaryLabel,
} from "@/components/look";
import {
  renamedSubprogrammeText,
  allSecretariatMoney,
  formatMoneyOn,
  moneyValue,
  peacekeepingNote,
  sectionOnlyMoney,
} from "../shared/money";
import { withBasePath } from "@/lib/paths";
import { pageContainer } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import type { VariantProps } from "../types";
import {
  leadResults,
  mentionsPeacekeeping,
  officeRests,
  spendingClaim,
  type BudgetLevel,
  type Story as StoryData,
} from "./model";
import { useOpenResult } from "./ResultNav";
import { AreaPanels, useAreaMoney, type AreaPanel } from "./AreaPanels";
import { ProgrammeTiles, type TileUnit } from "./ProgrammeTiles";
import { Reveal, revealData, useShown } from "./Reveal";
import styles from "./stories.module.css";

type Shared = Pick<VariantProps, "edition" | "budget" | "mandates" | "context">;

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Result cards of a chapter; "See all" opens the rest in a drawer. */
const featuredCount = 3;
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
        <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <span
            aria-hidden="true"
            className="h-0.5 w-6 rounded-full"
            style={{ background: `var(--area, ${color})` }}
          />
          {label}
        </h3>
        {actions}
      </div>
      <div className="min-w-0">{children}</div>
    </Reveal>
  );
}

function Hero({ story, headingId }: { story: StoryData; headingId: string }) {
  const [ref, shown, armed] = useShown<HTMLDivElement>();
  const photo = story.photo;
  if (!photo)
    return (
      <div
        ref={ref}
        {...revealData(shown, armed)}
        className={cn(pageContainer, styles.reveal, "pt-12 sm:pt-16")}
      >
        <span
          aria-hidden="true"
          className="block h-0.5 w-10 rounded-full"
          style={{ background: `var(--area, ${story.color})` }}
        />
        <h2
          id={headingId}
          // Focus target when a panel opened from a link closes.
          tabIndex={-1}
          className="mt-4 rounded-sm text-4xl leading-[0.95] font-bold tracking-tight text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:text-5xl"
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
          className={cn(styles.heroImage, styles.heroPhoto)}
          style={{ objectPosition: photo.focus }}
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
          <h2
            id={headingId}
            // Focus target when a panel opened from a link closes.
            tabIndex={-1}
            className="rounded-sm text-4xl leading-[0.95] font-bold tracking-tight outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:text-5xl"
          >
            {story.title}
          </h2>
          {story.headline && (
            <p className="mt-3 max-w-3xl text-base leading-snug font-light text-white/90 sm:text-lg sm:leading-snug lg:text-xl lg:leading-snug">
              {story.headline}
            </p>
          )}
          {story.headline && story.photo && (
            // One plain link per priority area to its chapter of the report
            // (the link opens the PDF at that page); a report spending figure
            // is explained under "About these figures" (S3).
            <p className="mt-3 text-sm text-white/80">
              Read more about this priority area in the{" "}
              <a
                href={story.reportHref}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-white/50 underline-offset-2 hover:text-white hover:decoration-white"
              >
                Secretary-General’s Annual Report {priorityAreaPhotoReport.year}
                <span className="sr-only"> (PDF, opens in a new tab)</span>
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

type Sort = "size" | "money";

/** One photo chapter of a priority area, for browsing (no filter or search
 * is set; with one, the view shows the result list, MatchList.tsx). All
 * figures here are of the whole area, so nothing moves under the reader. */
export function Story({
  story,
  ready,
  onChooseWho,
  onBudget,
  edition,
  budget,
  mandates,
  context,
}: {
  story: StoryData;
  /** False until the filter has read the URL: counts wait (C7). */
  ready: boolean;
  /** A "Who it serves" pill: sets the page's "for" (the whole page). */
  onChooseWho: (storyId: string, value: string) => void;
  /** Opens the budget browser at a level (from a programme's path). */
  onBudget: (level: BudgetLevel, opener: HTMLElement | null) => void;
} & Shared) {
  const { results, units } = story;
  const [moreChips, setMoreChips] = useState(false);
  const [allTiles, setAllTiles] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const aboutId = useId();
  const [sort, setSort] = useState<Sort>("size");
  const [panel, setPanel] = useState<AreaPanel | null>(null);
  const openResult = useOpenResult();
  const year = edition - 2;

  // The area's groups with their counts over the whole area, most results
  // first: a fixed order and fixed numbers (owner, 7 Dec 2026).
  const chips = story.beneficiaries;

  const featured = useMemo(
    () => leadResults(results, featuredCount, year),
    [results, year],
  );
  const allIn2025 = featured.every(has2025Achievement);

  const { money, noMoney } = useAreaMoney(budget, story);
  const { tiles, extraRows } = useMemo(() => {
    // Office money not split by programme: once, so the tiles add up.
    const rests = officeRests({
      units,
      offices: (entityId) => money.offices.get(entityId),
      own: (unit) => money.units.get(unit.key) ?? null,
      sections: sectionOnlyMoney(budget, results),
      filtered: false,
    });
    const list: TileUnit[] = units.map((unit) => ({
      unit,
      count: unit.results.length,
      money: money.units.get(unit.key) ?? null,
      noMoney:
        renamedSubprogrammeText(budget, unit) ??
        rests.words.get(unit.key) ??
        noMoney.get(unit.key) ??
        "",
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
  }, [results, units, money, noMoney, sort, budget]);

  const headingId = `${story.id}-heading`;
  const reportClaim = story.headline ? spendingClaim(story.headline) : null;
  const allSpending = formatMoneyOn(allSecretariatMoney(budget));
  // The notes under "About these figures": only what the money leaves out
  // (peacekeeping), where the area's text names it.
  const peacekeeping = mentionsPeacekeeping(story) && !reportClaim;
  const hasNotes = Boolean(reportClaim) || peacekeeping;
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
    <section
      id={story.id}
      data-story
      aria-labelledby={headingId}
      style={style}
      className={cn(styles.bleed, styles.band, "pt-4 pb-12 sm:pt-6 sm:pb-16")}
    >
      <Hero story={story} headingId={headingId} />

      <div
        className={cn(pageContainer, "mt-8 space-y-10 sm:mt-10 sm:space-y-12")}
      >
        {chips.length > 0 && (
          <Rail
            label="Who it serves"
            color={story.color}
            actions={
              // Says what a pill does before the click (owner, 7 Dec).
              <p className="text-xs text-foreground/60">
                Choose a group to list its results on the whole page
              </p>
            }
          >
            {/* Plain buttons, not toggles: nothing is chosen while the
                chapters show. A click sets "for" for the whole page, which
                then lists the matching results (View.tsx). */}
            <div
              role="group"
              aria-label="Show results for one group (filters the whole page)"
              className="flex flex-wrap gap-2"
            >
              {visibleChips.map(({ value, count }) => (
                <Chip
                  key={value}
                  // Chip is a toggle by default; this one only acts.
                  aria-pressed={undefined}
                  icon={beneficiaryIcon(value)}
                  count={ready ? count : undefined}
                  onClick={() => onChooseWho(story.id, value)}
                  title={value}
                  className="shrink-0"
                >
                  {beneficiaryLabel(value)}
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
            label={allIn2025 ? "Results in 2025" : "Results"}
            color={story.color}
            actions={
              results.length > featured.length ? (
                <ActionPill
                  variant="primary"
                  icon={ArrowRight}
                  aria-haspopup="dialog"
                  onClick={(event) =>
                    setPanel({ kind: "results", opener: event.currentTarget })
                  }
                >
                  See all {ready ? `${results.length} ` : ""}results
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
              {ready && hasNotes && (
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
            {ready && hasNotes && aboutOpen && (
              // Only the notes a reader needs: what the money leaves out.
              <div
                id={aboutId}
                className="mt-3 max-w-3xl space-y-1.5 text-sm text-foreground/75"
              >
                {reportClaim && (
                  // The report's own figure; not comparable with the
                  // programme money here (C1).
                  <p>
                    {reportClaim}
                    {allSpending
                      ? `; the ${allSpending} on this site does not include peacekeeping`
                      : ""}
                    .
                  </p>
                )}
                {peacekeeping && <p>{peacekeepingNote}</p>}
              </div>
            )}
          </Rail>
        )}
      </div>

      <AreaPanels
        story={story}
        panel={panel}
        onPanel={setPanel}
        results={results}
        units={units}
        filtered={false}
        forWhom={null}
        query=""
        onBudget={onBudget}
        edition={edition}
        budget={budget}
        mandates={mandates}
        context={context}
      />
    </section>
  );
}
