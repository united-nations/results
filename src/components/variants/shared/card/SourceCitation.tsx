"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Info } from "lucide-react";
import {
  budgetDocumentHref,
  pageText,
  type BudgetCitation,
  type OriginalBlock,
} from "@/lib/budget-citation";
import { SourceMark } from "@/components/look/PanelKit";
import { cn } from "@/lib/utils";
import styles from "./card.module.css";

/** The pages of a citation, each a link into the PDF: "p. 15",
 * "pp. 15–16". */
function Pages({ citation }: { citation: BudgetCitation }) {
  const { pages, symbol } = citation;
  if (!pages.length) return null;
  const link = (page: number) => (
    <a
      key={page}
      href={budgetDocumentHref(symbol, page)}
      target="_blank"
      rel="noreferrer"
      className={styles.citeLink}
      aria-label={`${symbol}, page ${page} (opens the PDF in a new tab)`}
    >
      {page}
    </a>
  );
  return pages.length === 1 ? (
    <>p. {link(pages[0])}</>
  ) : (
    <>
      pp. {link(pages[0])}–{link(pages.at(-1)!)}
    </>
  );
}

/** One printed block, verbatim: white space as printed (the tab after a
 * paragraph number, line breaks between table rows), then its Word
 * footnotes. Spans (shown as blocks): the citation can stand inside a
 * paragraph. */
function OriginalLine({ block }: { block: OriginalBlock }) {
  return (
    <>
      <span className={styles.originalText} data-role={block.role}>
        {block.raw}
      </span>
      {block.footnotes &&
        block.footnotes.split(" | ").map((note) => (
          <span key={note} className={styles.originalNote}>
            {note}
          </span>
        ))}
    </>
  );
}

/** The source of a block of budget text (C2), behind one small info icon
 * at the end of the text it cites. Put it inside the last paragraph (or
 * list item) of that text, so it flows after the last word; it renders
 * only inline elements (spans shown as blocks), except `extra`.
 *
 * The button (accessible name "Source", aria-expanded) shows and hides
 * the citation "A/81/6 (Sect. 30), paras 30.49–30.50, p. 15", with the
 * page linked to the PDF, and the "Show original" button that opens the
 * text as printed (paragraph numbers, "(a)" markers, note letters and
 * notes; no edits). The citation opens under the line, stays in the page
 * when hidden (nothing of it is lost), and follows the button in the tab
 * order. Escape, with focus in an open citation, closes the citation
 * (not the side panel round it) and puts focus back on the button.
 * `extra`: more printed matter for the original view (e.g. the table of
 * the values of a figure as printed: block content, so a citation with
 * `extra` must not stand inside a <p>). The one source control of every
 * side panel. `note` instead of `citation`: a short plain note behind
 * the same icon (e.g. that the tags are not budget text).
 * `variant="mark"` (r10 panel kit): the icon is the `SourceMark` beside a
 * heading (click or Enter only; Escape closes it); the citation opens
 * under the heading row. Give it a name "Source of …". */
export function SourceCitation({
  label = "Source",
  variant = "inline",
  className,
  ...source
}: {
  citation?: BudgetCitation;
  note?: string;
  original?: readonly OriginalBlock[];
  /** Where the original text comes from when it is not the text as
   * printed (R9), shown above it: "Text from the Word version of A/81/6
   * (Sect. 3)/Add.2 …". */
  originalFrom?: string;
  extra?: ReactNode;
  /** Accessible name and tooltip of the icon button. */
  label?: string;
  variant?: "inline" | "mark";
  className?: string;
}) {
  const { citation, note, original, extra, originalFrom } = source;
  if (!citation === !note)
    throw new Error("SourceCitation needs either a citation or a note");
  if (note && (original || extra || originalFrom))
    throw new Error("A SourceCitation note has no original text");
  if (variant === "mark")
    return (
      <SourceMark label={label} className={className}>
        <CitationDetails {...source} />
      </SourceMark>
    );
  return <InlineCitation {...source} label={label} className={className} />;
}

type CitationSource = {
  citation?: BudgetCitation;
  note?: string;
  original?: readonly OriginalBlock[];
  originalFrom?: string;
  extra?: ReactNode;
};

/** The citation line and its "Show original" view. */
function CitationDetails({
  citation,
  note,
  original,
  originalFrom,
  extra,
}: CitationSource) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const hasOriginal = !!original?.length;
  return (
    <>
      <span className={styles.citeLine}>
        {/* One inline run of text, links inside it: the spaces after the
            commas and after "p." stay (they would be lost at the edges of
            flex items). */}
        {citation ? (
          <span>
            {citation.symbol}
            {citation.locator && `, ${citation.locator}`}
            {citation.pages.length > 0 && ", "}
            <Pages citation={citation} />
            {!citation.pages.length && citation.missReason && (
              <span data-miss-reason={citation.missReason}>
                , page not located
              </span>
            )}
          </span>
        ) : (
          <span>{note}</span>
        )}
        {citation && hasOriginal && (
          <button
            type="button"
            className={styles.citeToggle}
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Hide original" : "Show original"}
            <ChevronDown
              aria-hidden
              className={open ? "size-3.5 rotate-180" : "size-3.5"}
            />
          </button>
        )}
      </span>
      {citation && hasOriginal && (
        <span
          id={id}
          role="region"
          aria-label={`Original text, ${citation.symbol}${citation.locator ? `, ${citation.locator}` : ""}${citation.pages.length ? `, ${pageText(citation.pages)}` : ""}`}
          hidden={!open}
          className={styles.original}
        >
          {open && (
            <>
              {originalFrom && (
                <span className={styles.originalNote}>{originalFrom}</span>
              )}
              {original!.map((block, index) => (
                <OriginalLine key={index} block={block} />
              ))}
              {extra}
            </>
          )}
        </span>
      )}
    </>
  );
}

/** The small info icon at the end of a text, with the citation under the
 * line. */
function InlineCitation({
  label,
  className,
  ...source
}: CitationSource & { label: string; className?: string }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Escape closes the open citation first. The side panel (Radix
  // Dialog) listens on the document in the capture phase; a window
  // listener in the capture phase runs before it, and preventDefault
  // keeps the panel open.
  useEffect(() => {
    if (!shown) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (!root.current?.contains(document.activeElement)) return;
      event.preventDefault();
      event.stopPropagation();
      setShown(false);
      button.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [shown]);

  return (
    <span ref={root} className={cn(styles.cite, className)}>
      {/* Word joiner: no line break between the last word and the icon,
          so the icon never stands alone on a line. */}
      <span className={styles.citeJoiner}>{"\u2060"}</span>
      <button
        ref={button}
        type="button"
        className={styles.sourceButton}
        aria-label={label}
        title={label}
        aria-expanded={shown}
        aria-controls={`${id}-source`}
        onClick={() => setShown((value) => !value)}
      >
        <Info aria-hidden className={styles.sourceIcon} />
      </button>
      <span id={`${id}-source`} hidden={!shown} className={styles.citeDetails}>
        <CitationDetails {...source} />
      </span>
    </span>
  );
}
