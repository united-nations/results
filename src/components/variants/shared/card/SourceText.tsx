"use client";

import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ChevronDown } from "lucide-react";
import { outlineSource } from "@/lib/budget-citation";
import { documentLink, documentParts } from "@/lib/document-links";
import { cn } from "@/lib/utils";
import { Highlight } from "./Highlight";
import { SourceCitation } from "./SourceCitation";
import {
  highlightParts,
  sourceBlocks,
  sourceBlocksText,
  type SourceBlock,
  type SourceGroup,
  type SourceItem,
} from "./text";
import styles from "./card.module.css";

/** A run of budget text: the search words marked, and each document it
 * names linked: a resolution to the UN Mandate Registry, over the list
 * `registry`; another document to documents.un.org (documentLink). */
function Words({
  text,
  query,
  registry,
}: {
  text: string;
  query?: string | null;
  registry: string;
}) {
  return documentParts(text).map((part, index) => {
    const words = <Highlight text={part.text} query={query} />;
    if (!part.symbol) return <Fragment key={index}>{words}</Fragment>;
    const { href, site } = documentLink(part.symbol, registry);
    return (
      <a
        key={index}
        href={href}
        target="_blank"
        rel="noreferrer"
        title={`${part.symbol} on ${site}`}
        className={styles.documentLink}
      >
        {words}
        <span className="sr-only"> (on {site}, opens in a new tab)</span>
      </a>
    );
  });
}

/** `trailing` (the source icon) goes after the last words of the item:
 * its tail, else its last child, else its text. */
function Item({
  item,
  query,
  registry,
  trailing,
}: {
  item: SourceItem;
  query?: string | null;
  registry: string;
  trailing?: ReactNode;
}) {
  const last = item.children.length - 1;
  return (
    <li>
      <span className={styles.sourceMarker}>{item.marker}</span>
      <span>
        <Words text={item.text} query={query} registry={registry} />
        {!item.tail && last < 0 && trailing}
        {item.children.length > 0 && (
          <ol className={styles.sourceList}>
            {item.children.map((child, index) => (
              <Item
                key={index}
                item={child}
                query={query}
                registry={registry}
                trailing={!item.tail && index === last ? trailing : undefined}
              />
            ))}
          </ol>
        )}
        {item.tail && (
          <span className={styles.sourceTail}>
            <Words text={item.tail} query={query} registry={registry} />
            {trailing}
          </span>
        )}
      </span>
    </li>
  );
}

/** A paragraph or a list; `trailing` (the source icon) after its last
 * words. */
function Block({
  block,
  query,
  registry,
  trailing,
}: {
  block: SourceBlock;
  query?: string | null;
  registry: string;
  trailing?: ReactNode;
}) {
  if (block.kind === "list")
    return (
      <ol className={styles.sourceList}>
        {block.items.map((item, index) => (
          <Item
            key={index}
            item={item}
            query={query}
            registry={registry}
            trailing={index === block.items.length - 1 ? trailing : undefined}
          />
        ))}
      </ol>
    );
  return (
    <p>
      <Words text={block.text} query={query} registry={registry} />
      {trailing}
    </p>
  );
}

/** The citation of a group: "A/81/6 (Sect. 9), paras 9.87–9.90, p. 31"
 * with the page linked, and "Show original" (the printed paragraphs with
 * their numbers). */
function GroupCitation({ group }: { group: SourceGroup }) {
  return <SourceCitation {...outlineSource(group.symbol, group.origin)} />;
}

/** A text of the budget document (objective, strategy, overview) as it is
 * there, without the paragraph numbers ("9.87"): every list item with its
 * marker, nothing else shortened or reworded (objectives come without
 * their fixed opening; see sourceGroups). Long texts start collapsed: only the
 * first paragraph shows, clipped to a few lines by CSS, with "Show full
 * text" for the rest; a text with a search word in that rest starts open.
 * Each part of the document ends in its source icon, after its last
 * words (symbol, paragraph numbers, page link, "Show original"; D8, C2);
 * while the text is collapsed, the icon follows "Show full text" (the
 * clip would hide it).
 * `lead`: the larger type of an objective. Renders nothing without text. */
export function SourceText({
  groups,
  query,
  registry,
  lead = false,
  collapsible = true,
  cite = "inline",
  className,
}: {
  groups: readonly SourceGroup[];
  query?: string | null;
  /** The mandates.un.org list behind a linked resolution: that of the
   * entity or subprogramme of the text (mandateListHref). */
  registry: string;
  lead?: boolean;
  collapsible?: boolean;
  /** "none": no citation in the text (the side panels: one source link
   * at the bottom, BudgetSource). */
  cite?: "inline" | "none";
  className?: string;
}) {
  const citeOf = (group: SourceGroup) =>
    cite === "inline" ? <GroupCitation group={group} /> : undefined;
  const id = useId();
  // The reader's choice, for the search it was made with.
  const [choice, setChoice] = useState<{
    query: string;
    open: boolean;
  } | null>(null);
  // The first paragraph that the CSS clamp cut (see the effect below).
  const [clippedText, setClippedText] = useState<string | null>(null);
  const first = useRef<HTMLDivElement>(null);
  const parts = groups.map((group) => ({
    ...group,
    blocks: sourceBlocks(group.paragraphs),
  }));
  const more =
    parts.length > 1 || (parts[0] && parts[0].blocks.length > 1) || false;
  // A search word in the part a collapsed text hides opens the text, so
  // every mark shows.
  const search = query?.trim() ?? "";
  const matches = (text: string) =>
    search
      ? highlightParts(text, search).filter((part) => part.match).length
      : 0;
  const firstBlock = parts[0]?.blocks[0];
  const shownMatches = firstBlock
    ? matches([parts[0].title, sourceBlocksText([firstBlock])].join(" "))
    : 0;
  const allMatches = matches(
    parts
      .map((part) => [part.title, sourceBlocksText(part.blocks)].join(" "))
      .join(" "),
  );
  const firstText = groups[0]?.paragraphs[0];
  const clipped = firstText !== undefined && clippedText === firstText;
  const hiddenMatch =
    allMatches > shownMatches || (clipped && shownMatches > 0);
  const open = choice?.query === search ? choice.open : hiddenMatch;
  const collapsed = collapsible && !open;

  // Is the first paragraph cut by the CSS clamp? Then it needs the button
  // too, also when it is the only paragraph. Measured again when the text
  // arrives (the panels load it on demand).
  useEffect(() => {
    const element = first.current;
    if (!collapsed || !element) return;
    // The observer also reports once at the start.
    // Sticky once clipped: the icon at the end of the text could push it
    // over the clip, and moving the icon out would undo that (a loop).
    const observer = new ResizeObserver(() => {
      if (element.scrollHeight > element.clientHeight + 1)
        setClippedText(firstText ?? null);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [collapsed, firstText]);

  if (!parts.length) return null;
  const toggle = collapsible && (more || clipped || open);

  return (
    <div className={cn(styles.source, className)} data-lead={lead || undefined}>
      <div id={id} className={styles.sourceBody}>
        {collapsed ? (
          <div ref={first} className={styles.sourceClamp}>
            {parts[0].title && (
              <p className={styles.sourceTitle}>{parts[0].title}</p>
            )}
            {/* Nothing hidden (no toggle): the source icon after the
                last words, as in the open text. */}
            <Block
              block={parts[0].blocks[0]}
              query={query}
              registry={registry}
              trailing={toggle ? undefined : citeOf(parts[0])}
            />
          </div>
        ) : (
          parts.map((part, index) => (
            <div key={index} className={styles.sourceGroup}>
              {part.title && <p className={styles.sourceTitle}>{part.title}</p>}
              {part.blocks.map((block, at) => (
                <Block
                  key={at}
                  block={block}
                  query={query}
                  registry={registry}
                  trailing={
                    at === part.blocks.length - 1 ? citeOf(part) : undefined
                  }
                />
              ))}
            </div>
          ))
        )}
      </div>
      <div className={styles.sourceActions}>
        {toggle && (
          <button
            type="button"
            className={styles.readMore}
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setChoice({ query: search, open: !open })}
          >
            {open ? "Show less" : "Show full text"}
            <ChevronDown
              aria-hidden
              className={open ? "size-4 rotate-180" : "size-4"}
            />
          </button>
        )}
        {collapsed && toggle && citeOf(parts[0])}
      </div>
    </div>
  );
}
