"use client";

/** The panel kit (r10, r11): one set of parts for the body of every side
 * panel (Secretariat result, programme and budget panels, UN System
 * organizations, country teams). Use these parts; do not add local panel
 * components.
 *
 * Type scale (r11, one scale for all panels; tokens in tokens.css,
 * `--panel-*`):
 * - title 20/1.3/600 – the panel header (SidePanel)
 * - question 18/1.35/600 – every section heading (a full question); the
 *   one heading level of the body
 * - body 16/1.5/400 – all prose, lists, statements, year rows
 * - meta 14/1.45/400 muted – hints, counts, notes, tag lines
 * - micro 13 – chart ticks only
 * `PanelSub` (16/600) and `PanelText lead` keep their API but have the
 * body size: weight only, no second size. No uppercase anywhere.
 *
 * Long text: `PanelReadMore` – one rule for every long text of every
 * panel (over about 400 characters: clipped to 4 lines + "Read more").
 *
 * Body style: `?panel=b|c` (html[data-panel], site/header-version.ts):
 * B plain white with dividers (default; the only style of the public
 * profile), C white with bordered boxes. CSS only (panel-kit.module.css).
 *
 * Link glyph rule: a link inside the site has a chevron (ChevronRight);
 * a link that leaves the site (reports, PDFs, Open UN, Mandates, System
 * Chart) has ArrowUpRight, opens in a new tab and says so in its name.
 *
 * Heading marks: one `i` mark beside a heading (`SourceMark`), opened by
 * click or Enter only, never by hover (its content can hold links).
 * Accessible names: "Source of …" for a citation, "About …" for a
 * disclaimer. Escape closes it and puts focus back on the mark. */

import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEventHandler,
  type ReactNode,
  type Ref,
} from "react";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Download,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";
import styles from "./panel-kit.module.css";

const NEW_TAB = "(opens in a new tab)";

/** The list of sections of a panel body: a hairline between sections with
 * the same space above and below it; no rule above the first one. */
export function PanelSections({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn(styles.sections, className)}>{children}</div>;
}

type HeadingProps = {
  /** The heading: a full question ("What was achieved in 2025?"). */
  question: ReactNode;
  /** Short meta text beside the question ("2 completed in 2025"). */
  hint?: ReactNode;
  /** A `SourceMark` (or `SourceCitation variant="mark"`) beside the
   * heading. */
  source?: ReactNode;
  /** The id of the section (for links and tests); the heading id is
   * derived from it. */
  id?: string;
  className?: string;
  children?: ReactNode;
};

/** One section: `<section aria-labelledby>` with an `<h3>` question, an
 * inline hint, a source mark beside it, then the content.
 * `focusable`: the heading takes focus by script (tabIndex -1), e.g. when
 * a link opens the panel at this section. */
export function PanelSection({
  question,
  hint,
  source,
  id,
  className,
  children,
  focusable = false,
  headingRef,
}: HeadingProps & {
  focusable?: boolean;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const auto = useId();
  const headingId = `${id ?? auto}-heading`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className={cn(styles.section, className)}
    >
      <div className={styles.headRow}>
        <h3
          id={headingId}
          ref={headingRef}
          tabIndex={focusable ? -1 : undefined}
          className={styles.question}
        >
          {question}
        </h3>
        {hint && <span className={styles.hint}>{hint}</span>}
        {source}
      </div>
      {children !== undefined && (
        <div className={styles.content}>{children}</div>
      )}
    </section>
  );
}

/** A section that starts closed (evaluations, office overview,
 * performance measures). APG accordion: `<h3><button aria-expanded
 * aria-controls>`; the hint is inside the button, so it is part of its
 * name. The closed content stays in the page as `hidden="until-found"`,
 * so the browser's find opens it (plain `hidden` where unsupported).
 * The chevron does not turn under reduced motion. */
export function PanelDisclosure({
  question,
  hint,
  source,
  id,
  className,
  children,
  defaultOpen = false,
  headingRef,
}: HeadingProps & {
  defaultOpen?: boolean;
  /** The heading button, e.g. to focus it when a link opens the panel
   * at this section. */
  headingRef?: Ref<HTMLButtonElement>;
}) {
  const auto = useId();
  const base = id ?? auto;
  const [open, setOpen] = useState(defaultOpen);
  const content = useRef<HTMLDivElement>(null);
  // React types `hidden` as a boolean: set "until-found" on the element.
  useEffect(() => {
    const element = content.current;
    if (!element) return;
    if (open) {
      element.removeAttribute("hidden");
      return;
    }
    element.setAttribute("hidden", "until-found");
    const reveal = () => setOpen(true);
    element.addEventListener("beforematch", reveal);
    return () => element.removeEventListener("beforematch", reveal);
  }, [open]);
  return (
    <section
      id={id}
      aria-labelledby={`${base}-heading`}
      className={cn(styles.section, className)}
      data-open={open || undefined}
    >
      <div className={styles.headRow}>
        <h3 id={`${base}-heading`} className={styles.question}>
          <button
            ref={headingRef}
            type="button"
            className={styles.disclosure}
            aria-expanded={open}
            aria-controls={`${base}-content`}
            onClick={() => setOpen((value) => !value)}
          >
            <span>
              {question}
              {hint && (
                <>
                  {" "}
                  <span className={styles.hint}>{hint}</span>
                </>
              )}
            </span>
            <ChevronDown aria-hidden className={styles.chevron} />
          </button>
        </h3>
        {source}
      </div>
      <div
        ref={content}
        id={`${base}-content`}
        hidden={!open}
        className={styles.content}
      >
        {children}
      </div>
    </section>
  );
}

/** A nested heading inside a section (`<h4>`, 16/600: the body size,
 * set apart by weight only). */
export function PanelSub({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <h4 className={cn(styles.sub, className)}>{children}</h4>;
}

/** Body text (16/1.5), max 62ch. `lead` (r11): the same body size, kept
 * for callers; it no longer makes a larger light text. */
export function PanelText({
  children,
  lead = false,
  className,
}: {
  children: ReactNode;
  lead?: boolean;
  className?: string;
}) {
  return (
    <div className={cn(lead ? styles.lead : styles.body, className)}>
      {children}
    </div>
  );
}

/** A text longer than this (characters) starts clipped with "Read more"
 * (r11 review M2: "long text always only show a little bit"). A text of
 * this length or less (about 4 lines at 62ch) shows in full, so "Read
 * more" never hides only one line. */
export const readMoreAt = 400;
/** Lines shown of a clipped text. */
export const readMoreLines = 4;

/** The one "Read more" of the panels (r11): a long text (`length` over
 * `readMoreAt` characters) starts clipped to 4 lines of body text, the
 * last one fading; "Read more" / "Show less" under it (16/500, link
 * colour, `aria-expanded`, `aria-controls`). `reveal`: open it (e.g. a
 * search word is inside, so every mark shows); the reader's own choice
 * wins until `revealKey` (e.g. the search) changes. Focus moving into
 * the clipped text (Tab to a link or mark in it) opens it. Key it per record
 * where the panel moves from record to record (each starts clipped).
 * Children: body-size content (PanelText, paragraphs, lists). */
export function PanelReadMore({
  length,
  reveal = false,
  revealKey = "",
  className,
  children,
}: {
  /** Characters of the text (e.g. the sum of its paragraphs). */
  length: number;
  reveal?: boolean;
  revealKey?: string;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const [choice, setChoice] = useState<{ key: string; open: boolean } | null>(
    null,
  );
  const long = length > readMoreAt;
  const open = choice?.key === revealKey ? choice.open : reveal;
  const clipped = long && !open;
  return (
    <>
      <div
        id={id}
        className={cn(styles.readMoreText, className)}
        data-clipped={clipped || undefined}
        // A link or source button in the hidden part must not take focus
        // while it cannot be seen: focus inside opens the text (r11 V2
        // S6). Not `inert`: that would also hide the 4 shown lines from
        // screen readers.
        onFocusCapture={
          clipped ? () => setChoice({ key: revealKey, open: true }) : undefined
        }
      >
        {children}
      </div>
      {long && (
        <button
          type="button"
          className={styles.readMore}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setChoice({ key: revealKey, open: !open })}
        >
          {open ? "Show less" : "Read more"}
          <ChevronDown aria-hidden className={styles.readMoreGlyph} />
        </button>
      )}
    </>
  );
}

/** Muted meta text (14/1.45): notes, counts, tag lines. */
export function PanelMeta({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={cn(styles.meta, className)}>{children}</p>;
}

/** A row of one to three facts, no boxes: label at meta size, then the
 * value at body size 600 (r11), an optional link under it. Thin rules between facts; one
 * column under 30rem. Children: `PanelFact`s. */
export function PanelFacts({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <dl className={cn(styles.facts, className)}>{children}</dl>;
}

export function PanelFact({
  label,
  value,
  link,
  source,
  href,
  site,
}: {
  label: ReactNode;
  /** A formatted figure ("$12.4 million") or a `BigNumber size="sm"`. */
  value: ReactNode;
  /** One `PanelLink` (or `PanelSourceLink`) under the fact. */
  link?: ReactNode;
  /** One `SourceMark` after the label ("About this figure"): the notes
   * of the figure, so they do not stack under the row. */
  source?: ReactNode;
  /** A sister-site fact (owner, 18 Dec 2026): the value itself is the
   * link to the same budget location on that site (new tab, ArrowUpRight)
   * and `site` names the site under it ("on Open UN"). The same order and
   * form as on Mandates and Open UN: mandates, expenditure, results. */
  href?: string;
  site?: string;
}) {
  if (href && !site)
    throw new Error("PanelFact: a linked fact needs the name of its site");
  return (
    <div className={styles.fact}>
      <dt className={styles.factLabel}>
        {label}
        {source && <> {source}</>}
      </dt>
      <dd className={styles.factValue}>
        {href ? (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.factValueLink}
          >
            {value}
            <ArrowUpRight aria-hidden="true" className={styles.factGlyph} />
            <span className="sr-only">
              {" "}
              on {site} {NEW_TAB}
            </span>
          </a>
        ) : (
          value
        )}
      </dd>
      {href && (
        <dd className={styles.factSite} aria-hidden="true">
          on {site}
        </dd>
      )}
      {link && <dd className={styles.factLink}>{link}</dd>}
    </div>
  );
}

type LinkTarget =
  | {
      href: string;
      /** A link that also handles its own click (e.g. keeps the page's
       * other parameters); the href stays for new tabs. */
      onClick?: MouseEventHandler<HTMLAnchorElement>;
    }
  | { href?: never; onClick: () => void };

/** One link row: 15/500, UN blue, min height 44 px. Inside the site:
 * chevron. `external`: ArrowUpRight, new tab, "(opens in a new tab)" in
 * its name. `download`: a file of this site (the file name to save as),
 * Download glyph, same tab. `description`: one line of meta text under
 * the link text. */
export function PanelLink({
  children,
  external = false,
  download,
  description,
  className,
  ...target
}: LinkTarget & {
  children: ReactNode;
  external?: boolean;
  download?: string;
  description?: ReactNode;
  className?: string;
}) {
  if (download !== undefined && (external || target.href === undefined))
    throw new Error("PanelLink: a download needs an href inside the site");
  const Glyph = download ? Download : external ? ArrowUpRight : ChevronRight;
  const inner = (
    <>
      <span className={styles.linkText}>
        <span className={styles.linkLabel}>
          {children}
          {external && <span className="sr-only"> {NEW_TAB}</span>}
        </span>
        {description && (
          <span className={styles.linkDescription}>{description}</span>
        )}
      </span>
      <Glyph aria-hidden className={styles.linkGlyph} />
    </>
  );
  if (target.href === undefined)
    return (
      <button
        type="button"
        onClick={target.onClick}
        className={cn(styles.link, className)}
      >
        {inner}
      </button>
    );
  return (
    <a
      href={target.href}
      onClick={target.onClick}
      download={download}
      className={cn(styles.link, className)}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
    >
      {inner}
    </a>
  );
}

/** A list of `PanelLink`s with a hairline between rows. */
export function PanelLinks({
  children,
  label,
  className,
}: {
  children: ReactNode;
  /** Accessible name of the list, when the heading does not give one. */
  label?: string;
  className?: string;
}) {
  return (
    <ul aria-label={label} className={cn(styles.links, className)}>
      {Children.map(children, (child) =>
        isValidElement(child) ? <li>{child}</li> : null,
      )}
    </ul>
  );
}

/** One row to a sister site (Open UN, UN Mandate Registry, System Chart):
 * the `PanelLink` style, with the site name and a one-line description. */
export function PanelSiteLink({
  site,
  title,
  description,
  href,
}: {
  /** The site name as the site calls itself ("Open UN"). */
  site: string;
  title: ReactNode;
  description?: ReactNode;
  href: string;
}) {
  return (
    <PanelLink
      href={href}
      external
      description={
        <>
          <span className={styles.siteName}>{site}</span>
          {description && <> · {description}</>}
        </>
      }
    >
      {title}
    </PanelLink>
  );
}

/** A trailing link at meta size to another site or a PDF ("p. 9"), with
 * ArrowUpRight. `srName`: the full accessible name ("Annual report 2025,
 * page 9"); "(opens in a new tab)" is added. The hit area is 44 px high. */
export function PanelSourceLink({
  href,
  label,
  srName,
  className,
}: {
  href: string;
  label: ReactNode;
  srName: string;
  className?: string;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`${srName} ${NEW_TAB}`}
      className={cn(styles.sourceLink, className)}
    >
      {label}
      <ArrowUpRight aria-hidden className={styles.sourceLinkGlyph} />
    </a>
  );
}

/** A list of `PanelItem`s with a hairline between entries. */
export function PanelList({
  children,
  label,
  className,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <ul aria-label={label} className={cn(styles.list, className)}>
      {children}
    </ul>
  );
}

/** One list entry: body text, an optional meta line under it (e.g. the
 * tag line "2024–25 · with partners"), an optional trailing
 * `PanelSourceLink`. Renders an `<li>`: put it in a `PanelList`. */
export function PanelItem({
  children,
  meta,
  source,
  className,
}: {
  children: ReactNode;
  meta?: ReactNode;
  source?: ReactNode;
  className?: string;
}) {
  return (
    <li className={cn(styles.item, className)}>
      <div className={styles.itemText}>
        {children}
        {source && <> {source}</>}
      </div>
      {meta && <div className={styles.itemMeta}>{meta}</div>}
    </li>
  );
}

/** Text and a small map (r11): the text first (in the DOM and on the
 * left), the map on the right, top-aligned, so the map never pushes the
 * text in. Under 30rem the map (11rem) stands under the text. */
export function PanelPlace({
  map,
  children,
  className,
}: {
  map: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(styles.place, className)}>
      <div className={styles.placeText}>{children}</div>
      <div className={styles.placeMap}>{map}</div>
    </div>
  );
}

/** The `i` mark beside a heading (Mandates `headingMarkClassName`): a
 * 16 px circle; click or Enter shows the content under the heading row
 * (it is a flex item that takes the full row there). Never opens on
 * hover. Escape, with focus inside, closes it (not the panel round it)
 * and puts focus back on the mark. `label`: "Source of …" for a citation,
 * "About …" for a disclaimer. The content sits in a <span>: pass inline
 * content only (text, links, spans with `className="block"`), no <p>,
 * <ul> or <div>. */
export function SourceMark({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // The side panel (Radix Dialog) listens for Escape on the document in
  // the capture phase; a window listener in the capture phase runs first.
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
    <span ref={root} className={cn(styles.mark, className)}>
      <button
        ref={button}
        type="button"
        className={styles.markButton}
        aria-label={label}
        title={label}
        aria-expanded={shown}
        aria-controls={`${id}-mark`}
        onClick={() => setShown((value) => !value)}
      >
        <Info aria-hidden className={styles.markIcon} />
      </button>
      <span id={`${id}-mark`} hidden={!shown} className={styles.markDetails}>
        {children}
      </span>
    </span>
  );
}
