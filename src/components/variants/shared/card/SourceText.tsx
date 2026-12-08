"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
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

/** `trailing` (the source icon) goes after the last words of the item:
 * its tail, else its last child, else its text. */
function Item({
  item,
  query,
  trailing,
}: {
  item: SourceItem;
  query?: string | null;
  trailing?: ReactNode;
}) {
  const last = item.children.length - 1;
  return (
    <li>
      <span className={styles.sourceMarker}>{item.marker}</span>
      <span>
        <Highlight text={item.text} query={query} />
        {!item.tail && last < 0 && trailing}
        {item.children.length > 0 && (
          <ol className={styles.sourceList}>
            {item.children.map((child, index) => (
              <Item
                key={index}
                item={child}
                query={query}
                trailing={!item.tail && index === last ? trailing : undefined}
              />
            ))}
          </ol>
        )}
        {item.tail && (
          <span className={styles.sourceTail}>
            <Highlight text={item.tail} query={query} />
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
  trailing,
}: {
  block: SourceBlock;
  query?: string | null;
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
            trailing={index === block.items.length - 1 ? trailing : undefined}
          />
        ))}
      </ol>
    );
  return (
    <p>
      <Highlight text={block.text} query={query} />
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

/** The source of a text with one part as the `i` mark beside its section
 * heading (r10 kit): pass it as the section's `source` and render the
 * text with `cite="none"`. Null for several parts (each keeps its icon
 * at its end). */
export function sourceTextMark(groups: readonly SourceGroup[], label: string) {
  if (groups.length !== 1) return null;
  return (
    <SourceCitation
      {...outlineSource(groups[0].symbol, groups[0].origin)}
      variant="mark"
      label={label}
    />
  );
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
  lead = false,
  collapsible = true,
  cite = "inline",
  className,
}: {
  groups: readonly SourceGroup[];
  query?: string | null;
  lead?: boolean;
  collapsible?: boolean;
  /** "none": the source is the mark beside the heading (sourceTextMark). */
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
