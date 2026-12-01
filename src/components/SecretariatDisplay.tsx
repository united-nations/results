"use client";

import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ChevronRight } from "lucide-react";
import { Button } from "@un-eosg/ui/components/button";
import { typography } from "@un-eosg/ui/typography";
import { OverviewGroupHeading } from "@/components/SecretariatHierarchy";
import { SecretariatBudgetAmount } from "@/components/SecretariatBudgetAmount";
import { SecretariatMandateCount } from "@/components/SecretariatMandateCount";
import {
  SecretariatDetailsSidebar,
  secretariatDetailsTargets,
} from "@/components/SecretariatDetailsSidebar";
import { groupEntities } from "@/lib/entity-presentation";
import {
  HierarchyCategoryLabel,
  type HierarchyCategory,
} from "@/components/HierarchyCategoryLabel";
import {
  priorityAreaColors,
  priorityAreaAnchor,
} from "@/lib/priority-area-colors";
import {
  openBudgetLink,
  resultGroupBudget,
  type SecretariatBudget,
} from "@/lib/secretariat-budget";
import {
  resultGroupMandates,
  sectionMandatesHref,
  type SecretariatMandates,
} from "@/lib/secretariat-mandates";
import {
  budgetSectionCategory,
  type SecretariatDisplayRecord,
} from "@/lib/secretariat-display";
import styles from "./ResultsOverview.module.css";

const pageSize = 8;

function siteHeaderHeight() {
  return (
    Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--site-header-height",
      ),
    ) || 0
  );
}

function positionDisplayAnchor(element: HTMLElement, viewportTop: number) {
  window.scrollTo({
    top: Math.max(
      0,
      window.scrollY + element.getBoundingClientRect().top - viewportTop,
    ),
    behavior: "instant",
  });
}

type DisplayProps<T extends SecretariatDisplayRecord> = {
  records: T[];
  allRecords?: T[];
  label: string;
  renderItem: (item: T) => ReactNode;
  focusItemSelector?: string;
  budget?: SecretariatBudget;
  mandates?: SecretariatMandates;
};

type ResultsAccordionItem = {
  id: string;
  title: string;
  content?: ReactNode;
};

const ResultsViewport = createContext({
  height: 0,
  headerHeight: 0,
  priorityHeight: 0,
});

export function ResultsAccordion({
  items,
  level,
  category,
  defaultOpen = true,
}: {
  items: ResultsAccordionItem[];
  level: 2 | 3 | 4;
  category: HierarchyCategory;
  defaultOpen?: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(
    defaultOpen ? (items[0]?.id ?? null) : null,
  );
  const accordionId = useId();
  const accordion = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({
    height: 0,
    headerHeight: 0,
    priorityHeight: 64,
  });
  const pendingScroll = useRef<{
    section: HTMLElement;
    viewportTop: number;
    opening: boolean;
  } | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const height = window.visualViewport?.height ?? window.innerHeight;
      const headerHeight = siteHeaderHeight();
      setViewport((previous) =>
        previous.height === height && previous.headerHeight === headerHeight
          ? previous
          : { ...previous, height, headerHeight },
      );
    };
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    measure();
    return () => {
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, []);
  useLayoutEffect(() => {
    const element = accordion.current;
    const heading = element?.querySelector<HTMLElement>(
      `:scope > section[data-expanded="true"] > h${level}`,
    );
    if (!element || !heading) return;
    const measure = () => {
      const priorityHeight = Math.ceil(heading.getBoundingClientRect().height);
      const headerHeight = siteHeaderHeight();
      element.style.setProperty(
        "--priority-heading-height",
        `${priorityHeight}px`,
      );
      setViewport((previous) =>
        previous.priorityHeight === priorityHeight &&
        previous.headerHeight === headerHeight
          ? previous
          : { ...previous, priorityHeight, headerHeight },
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(heading);
    measure();
    return () => observer.disconnect();
  }, [selected, level]);
  useLayoutEffect(() => {
    const anchor = pendingScroll.current;
    pendingScroll.current = null;
    if (!anchor?.section.isConnected) return;
    // Use the section's natural position: its heading may already be sticky.
    positionDisplayAnchor(
      anchor.section,
      anchor.opening ? siteHeaderHeight() : anchor.viewportTop,
    );
  }, [selected]);
  return (
    <ResultsViewport.Provider value={viewport}>
      <div ref={accordion} className={`${styles.groups} ${styles.accordion}`}>
        {items.map((item, index) => {
          const expanded = selected === item.id;
          const contentId = `${accordionId}-${index}`;
          return (
            <section
              key={item.id}
              id={
                priorityAreaColors[item.title]
                  ? priorityAreaAnchor(item.title)
                  : undefined
              }
              className={styles.group}
              data-expanded={expanded}
            >
              <OverviewGroupHeading
                accordion
                headingLevel={level}
                title={item.title}
                category={category}
                expanded={expanded}
                contentId={contentId}
                headingId={`${contentId}-heading`}
                onToggle={() => {
                  const heading = document.getElementById(
                    `${contentId}-heading`,
                  );
                  const section = heading?.parentElement;
                  if (heading && section) {
                    pendingScroll.current = {
                      section,
                      viewportTop: heading.getBoundingClientRect().top,
                      opening: !expanded,
                    };
                  }
                  setSelected(expanded ? null : item.id);
                }}
              />
              <div
                id={contentId}
                hidden={!expanded}
                className={styles.accordionPanel}
              >
                {expanded && item.content}
              </div>
            </section>
          );
        })}
      </div>
    </ResultsViewport.Provider>
  );
}

type SectionResultGroup<T> = {
  id: string;
  title: string;
  category: "Subprogramme" | "Entity";
  cluster?: { id: string; title: string };
  results: T[];
};

const ResultsStickyOffset = createContext(0);

export function ResultsHierarchySection({
  title,
  toggleLabel,
  level,
  kind,
  category = kind === "section"
    ? "Budget section / not a programme"
    : kind === "category"
      ? "Entity group"
      : kind === "subprogramme"
        ? "Subprogramme"
        : "Component",
  leaf = false,
  expandable = false,
  actions,
  children,
}: {
  title: string;
  toggleLabel?: string;
  level: 3 | 4 | 5 | 6;
  kind: "section" | "category" | "subprogramme" | "component";
  category?: HierarchyCategory;
  leaf?: boolean;
  expandable?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const visible = !expandable || open;
  const contentId = useId();
  const parentOffset = useContext(ResultsStickyOffset);
  const viewport = useContext(ResultsViewport);
  const heading = useRef<HTMLHeadingElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  const [stickyCandidate, setStickyCandidate] = useState(
    !leaf && kind === "section",
  );
  // Keep room to read cards beneath the sticky stack, including on small screens.
  const sticky =
    visible &&
    stickyCandidate &&
    (viewport.height === 0 ||
      viewport.headerHeight +
        viewport.priorityHeight +
        parentOffset +
        height +
        160 <=
        viewport.height);
  const headingId = useId();
  useLayoutEffect(() => {
    const headingElement = heading.current;
    const contentElement = content.current;
    if (!headingElement || !contentElement) return;
    const measure = () => {
      setHeight(Math.ceil(headingElement.getBoundingClientRect().height));
      const cards = contentElement.querySelectorAll<HTMLElement>(
        "ul[data-secretariat-cards] > li",
      );
      const firstTop = cards[0]?.getBoundingClientRect().top;
      const multipleRows =
        firstTop !== undefined &&
        [...cards].some(
          (card) => Math.abs(card.getBoundingClientRect().top - firstTop) > 2,
        );
      setStickyCandidate(
        (!leaf || expandable) && (kind === "section" || multipleRows),
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(headingElement);
    observer.observe(contentElement);
    const mutations = new MutationObserver(measure);
    mutations.observe(contentElement, { childList: true, subtree: true });
    measure();
    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [kind, leaf, expandable, visible]);
  const Heading = `h${level}` as "h3" | "h4" | "h5" | "h6";
  const headingTypography =
    kind === "section"
      ? typography.subTitle
      : kind === "component"
        ? typography.label
        : `${typography.body} ${kind === "category" ? "font-semibold" : "font-medium"}`;
  return (
    <section
      className={styles.hierarchySection}
      data-kind={kind}
      data-leaf={leaf}
      aria-labelledby={headingId}
      style={{
        scrollMarginTop: `calc(var(--site-header-height, 0px) + var(--priority-heading-height, 64px) + ${parentOffset}px)`,
      }}
    >
      <Heading
        ref={heading}
        id={headingId}
        tabIndex={-1}
        className={`${headingTypography} ${styles.hierarchyHeading}`}
        data-sticky={sticky}
        style={{
          top: `calc(var(--site-header-height, 0px) + var(--priority-heading-height, 64px) + ${parentOffset}px)`,
          zIndex: 20 - level,
        }}
      >
        {expandable ? (
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center gap-2 text-start"
            aria-label={toggleLabel}
            aria-expanded={open}
            aria-controls={contentId}
            onClick={() => setOpen((previous) => !previous)}
          >
            <ChevronRight
              aria-hidden="true"
              className={`size-4 shrink-0 ${open ? "rotate-90" : ""}`}
            />
            <span>
              {title}
              <HierarchyCategoryLabel category={category} />
            </span>
          </button>
        ) : (
          <span>
            {title}
            <HierarchyCategoryLabel category={category} />
          </span>
        )}
        {actions && (
          <span className="ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2">
            {actions}
          </span>
        )}
      </Heading>
      <ResultsStickyOffset.Provider
        value={parentOffset + (sticky ? height : 0)}
      >
        <div
          ref={content}
          id={contentId}
          hidden={!visible}
          className={styles.hierarchyContent}
        >
          {visible && children}
        </div>
      </ResultsStickyOffset.Provider>
    </section>
  );
}

function sectionResultGroups<T extends SecretariatDisplayRecord>(
  results: T[],
): SectionResultGroup<T>[] {
  if (!results.length) return [];
  const entities = [
    ...Map.groupBy(results, (result) => result.reference.entity),
  ].map(([entityId, entries]) => ({
    id: entityId,
    name: entries[0].reference.context.entity.name,
    results: entries,
  }));
  // A budget section can contain entities assigned to different priorities.
  // Retain every priority's editorial groups within the combined section.
  const clusters = [
    ...Map.groupBy(entities, (entity) => entity.results[0].priority),
  ].flatMap(([priority, members]) => groupEntities(priority, members));
  return clusters.flatMap((cluster) =>
    cluster.entities.flatMap((entity) =>
      [
        ...Map.groupBy(
          entity.results,
          (result) => result.reference.context.subprogramme?.id ?? "entity",
        ),
      ].map(([id, entries]) => ({
        id: `${entity.id}:${id}`,
        title: entries[0].reference.context.subprogramme?.name ?? entity.name,
        category: entries[0].reference.context.subprogramme
          ? ("Subprogramme" as const)
          : ("Entity" as const),
        // These collective labels help entity lists, but add no distinction
        // beneath each commission's or duty station's own budget section.
        cluster:
          cluster.label &&
          cluster.key !== "regional-commissions" &&
          cluster.key !== "offices-away"
            ? { id: cluster.key, title: cluster.label }
            : undefined,
        results: entries,
      })),
    ),
  );
}

function DisplayActions({
  title,
  records,
  budget,
  mandates,
}: {
  title: string;
  records: SecretariatDisplayRecord[];
  budget?: SecretariatBudget;
  mandates?: SecretariatMandates;
}) {
  const scoped = records.filter((item) => item.scopeAvailable !== false);
  const allocation =
    budget && scoped.length ? resultGroupBudget(budget, scoped) : null;
  const allocationLink =
    allocation && budget ? openBudgetLink(budget, allocation.nodeIds) : null;
  const groupMandates =
    mandates && scoped.length ? resultGroupMandates(mandates, scoped) : null;
  const section = scoped[0]?.budgetSection?.number;
  const mandateHref =
    mandates && section ? sectionMandatesHref(mandates, section) : undefined;
  return (
    <>
      {groupMandates && mandateHref && (
        <SecretariatMandateCount
          {...groupMandates}
          fallbackHref={mandateHref}
        />
      )}
      {allocation && allocationLink && (
        <SecretariatBudgetAmount
          amount={allocation.amount}
          partial={allocation.partial}
          values={allocation.values}
          chf={allocation.chf}
          href={allocationLink.href}
          destination={allocationLink.label}
        />
      )}
      <SecretariatDetailsSidebar
        title={title}
        targets={secretariatDetailsTargets(
          scoped.filter((item) => item.detailsAvailable !== false),
        )}
      />
    </>
  );
}

function SectionDisplay<T extends SecretariatDisplayRecord>(
  props: DisplayProps<T>,
) {
  const sections = [
    ...Map.groupBy(
      props.records,
      (item) => item.budgetSection?.id ?? item.reference.entity,
    ),
  ].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }));
  return (
    <div className="space-y-6">
      {sections.map(([sectionId, records]) => {
        const title =
          records[0].budgetSection?.name ??
          records[0].reference.context.entity.name;
        const groups = sectionResultGroups(records);
        const allSectionRecords = (props.allRecords ?? props.records).filter(
          (item) =>
            (item.budgetSection?.id ?? item.reference.entity) === sectionId,
        );
        // Group IDs are entity-scoped. Display labels may be beneficiaries,
        // so do not use them to restrict the underlying budget scope.
        const fullGroups = new Map(
          sectionResultGroups(allSectionRecords).map((group) => [
            group.id,
            group.results,
          ]),
        );
        return (
          <ResultsHierarchySection
            key={sectionId}
            title={title}
            level={3}
            kind="section"
            category={budgetSectionCategory(records[0].budgetSection)}
            actions={
              <SecretariatDetailsSidebar
                title={title}
                targets={secretariatDetailsTargets(
                  allSectionRecords.filter(
                    (item) => item.scopeAvailable !== false,
                  ),
                  false,
                )}
              />
            }
          >
            <div className="space-y-6">
              {[
                ...Map.groupBy(
                  groups,
                  (group) => group.cluster?.id ?? "individuals",
                ),
              ].map(([clusterId, entries]) => {
                const cluster = entries[0].cluster;
                const content = (
                  <div className="space-y-6">
                    {entries.map((group) => (
                      <SubprogrammeDisplay
                        {...props}
                        key={group.id}
                        group={group}
                        fullRecords={fullGroups.get(group.id) ?? group.results}
                        sectionTitle={title}
                      />
                    ))}
                  </div>
                );
                return cluster ? (
                  <ResultsHierarchySection
                    key={clusterId}
                    title={cluster.title}
                    level={4}
                    kind="category"
                  >
                    {content}
                  </ResultsHierarchySection>
                ) : (
                  <div key={clusterId}>{content}</div>
                );
              })}
            </div>
          </ResultsHierarchySection>
        );
      })}
    </div>
  );
}

function SubprogrammeDisplay<T extends SecretariatDisplayRecord>({
  group,
  fullRecords,
  sectionTitle,
  ...props
}: DisplayProps<T> & {
  group: SectionResultGroup<T>;
  fullRecords: T[];
  sectionTitle: string;
}) {
  const level = group.cluster ? 5 : 4;
  const showHeading = group.title.toLowerCase() !== sectionTitle.toLowerCase();
  const hasComponents =
    new Set(fullRecords.map((item) => item.component)).size > 1;
  const content = hasComponents ? (
    <div className="space-y-6">
      {[...Map.groupBy(group.results, (item) => item.component)].map(
        ([component, records]) => (
          <ResultsHierarchySection
            key={component ?? "unassigned"}
            title={component ?? "Other items"}
            level={(showHeading ? level + 1 : level) as 4 | 5 | 6}
            kind="component"
            leaf
          >
            <SecretariatCardGrid {...props} records={records} />
          </ResultsHierarchySection>
        ),
      )}
    </div>
  ) : (
    <SecretariatCardGrid {...props} records={group.results} />
  );
  return showHeading ? (
    <ResultsHierarchySection
      title={group.title}
      level={level}
      kind="subprogramme"
      category={group.category}
      leaf={!hasComponents}
      actions={
        <DisplayActions
          title={group.title}
          records={fullRecords}
          budget={props.budget}
          mandates={props.mandates}
        />
      }
    >
      {content}
    </ResultsHierarchySection>
  ) : (
    <div>{content}</div>
  );
}

export function SecretariatCardGrid<T extends SecretariatDisplayRecord>({
  records,
  label,
  renderItem,
  focusItemSelector = "button",
}: DisplayProps<T>) {
  const [limit, setLimit] = useState(pageSize);
  const contentId = useId();
  const content = useRef<HTMLUListElement>(null);
  const pendingCollapse = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const section = pendingCollapse.current;
    pendingCollapse.current = null;
    if (!section?.isConnected) return;
    const heading = section.querySelector<HTMLElement>(
      ":scope > h3, :scope > h4, :scope > h5, :scope > h6",
    );
    (heading ?? content.current)?.focus({ preventScroll: true });
    const offset =
      Number.parseFloat(getComputedStyle(section).scrollMarginTop) ||
      siteHeaderHeight();
    positionDisplayAnchor(section, offset);
  }, [limit]);
  return (
    <div>
      <ul
        ref={content}
        id={contentId}
        aria-label={label}
        data-secretariat-cards
        tabIndex={-1}
        className={`${styles.previewGrid} ${styles.readableGrid}`}
      >
        {records.slice(0, limit).map(renderItem)}
      </ul>
      <div
        className={`flex flex-wrap items-center gap-3 ${limit < records.length || limit > pageSize ? "mt-5" : ""}`}
      >
        {limit < records.length && (
          <p
            className={`${typography.caption} text-muted-foreground`}
            role="status"
          >
            Showing {limit} of {records.length} {label.toLowerCase()}
          </p>
        )}
        {limit < records.length && (
          <Button
            variant="outline"
            aria-controls={contentId}
            onClick={() => {
              const previousCount = Math.min(limit, records.length);
              setLimit((current) => current + pageSize);
              requestAnimationFrame(() =>
                content.current?.children[previousCount]
                  ?.querySelector<HTMLElement>(focusItemSelector)
                  ?.focus({ preventScroll: true }),
              );
            }}
          >
            Show {Math.min(pageSize, records.length - limit)} more
          </Button>
        )}
        {limit > pageSize && (
          <Button
            variant="link"
            className="text-foreground"
            aria-controls={contentId}
            onClick={() => {
              pendingCollapse.current =
                content.current?.closest<HTMLElement>(
                  `.${styles.hierarchySection}`,
                ) ?? content.current;
              setLimit(pageSize);
            }}
          >
            Show fewer
          </Button>
        )}
      </div>
    </div>
  );
}

/** All matching budget sections, with no priority/beneficiary accordion. */
export function SecretariatDisplay<T extends SecretariatDisplayRecord>(
  props: DisplayProps<T>,
) {
  const [viewport, setViewport] = useState({
    height: 0,
    headerHeight: 0,
    priorityHeight: 0,
  });
  useLayoutEffect(() => {
    const header = document.querySelector("header");
    const measure = () => {
      const height = window.visualViewport?.height ?? window.innerHeight;
      const headerHeight =
        header?.getBoundingClientRect().height ?? siteHeaderHeight();
      setViewport((previous) =>
        previous.height === height && previous.headerHeight === headerHeight
          ? previous
          : { ...previous, height, headerHeight },
      );
    };
    const observer = new ResizeObserver(measure);
    if (header) observer.observe(header);
    window.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("resize", measure);
    };
  }, []);
  return (
    <ResultsViewport.Provider value={viewport}>
      <div className={styles.sectionList} data-results-sections>
        <SectionDisplay {...props} />
      </div>
    </ResultsViewport.Provider>
  );
}
