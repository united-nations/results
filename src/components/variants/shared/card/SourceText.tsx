"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { outlineSource } from "@/lib/budget-citation";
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

function Item({ item, query }: { item: SourceItem; query?: string | null }) {
  return (
    <li>
      <span className={styles.sourceMarker}>{item.marker}</span>
      <span>
        <Highlight text={item.text} query={query} />
        {item.children.length > 0 && (
          <ol className={styles.sourceList}>
            {item.children.map((child, index) => (
              <Item key={index} item={child} query={query} />
            ))}
          </ol>
        )}
        {item.tail && (
          <span className={styles.sourceTail}>
            <Highlight text={item.tail} query={query} />
          </span>
        )}
      </span>
    </li>
  );
}

function Block({
  block,
  query,
}: {
  block: SourceBlock;
  query?: string | null;
}) {
  if (block.kind === "list")
    return (
      <ol className={styles.sourceList}>
        {block.items.map((item, index) => (
          <Item key={index} item={item} query={query} />
        ))}
      </ol>
    );
  return (
    <p>
      <Highlight text={block.text} query={query} />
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
 * Each part of the document ends in its citation (symbol, paragraph
 * numbers, page link) with "Show original" (D8, C2).
 * `lead`: the larger type of an objective. Renders nothing without text. */
export function SourceText({
  groups,
  query,
  lead = false,
  collapsible = true,
  className,
}: {
  groups: readonly SourceGroup[];
  query?: string | null;
  lead?: boolean;
  collapsible?: boolean;
  className?: string;
}) {
  const id = useId();
  // The reader's choice, for the search it was made with.
  const [choice, setChoice] = useState<{
    query: string;
    open: boolean;
  } | null>(null);
  const [clipped, setClipped] = useState(false);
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
  const hiddenMatch =
    allMatches > shownMatches || (clipped && shownMatches > 0);
  const open = choice?.query === search ? choice.open : hiddenMatch;
  const collapsed = collapsible && !open;

  // Is the first paragraph cut by the CSS clamp? Then it needs the button
  // too, also when it is the only paragraph. Measured again when the text
  // arrives (the panels load it on demand).
  const firstText = groups[0]?.paragraphs[0];
  useEffect(() => {
    const element = first.current;
    if (!collapsed || !element) return;
    // The observer also reports once at the start.
    const observer = new ResizeObserver(() =>
      setClipped(element.scrollHeight > element.clientHeight + 1),
    );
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
            <Block block={parts[0].blocks[0]} query={query} />
          </div>
        ) : (
          parts.map((part, index) => (
            <div key={index} className={styles.sourceGroup}>
              {part.title && <p className={styles.sourceTitle}>{part.title}</p>}
              {part.blocks.map((block, at) => (
                <Block key={at} block={block} query={query} />
              ))}
              {parts.length > 1 && <GroupCitation group={part} />}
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
        {(collapsed || parts.length === 1) && (
          <GroupCitation group={parts[0]} />
        )}
      </div>
    </div>
  );
}
