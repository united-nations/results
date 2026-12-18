"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { DetailPanelControls } from "@un-eosg/ui/components/detail-panel-controls";
import { Check, Share2, X } from "lucide-react";
import { withoutVersionParams } from "@/components/site/header-version";
import { withBasePath } from "@/lib/paths";
import { cn } from "@/lib/utils";
import styles from "./panel.module.css";

export type PanelPhoto = {
  src: string;
  width: number;
  height: number;
  /** Shown small in the header; always pass the credit of the photo. */
  credit: string;
  /** CSS object-position (data/priority-area-photos.json `focus`). */
  focus?: string;
};

/** The "Copy link" button of a panel (r11, as mandates.un.org). Give it
 * only to a panel that a link can open again (a URL key such as
 * `?result=`, `?programme=`, `?org=`, `?country=`); a panel without a key
 * gets no share button.
 * - `url` absent: the link is the current page address. Use it where the
 *   page writes the panel key into its URL (the Results page, the
 *   Organizations page, Country teams): the link keeps the filters.
 * - `url` given: that link (a path inside the site, without the base
 *   path, e.g. `/secretariat/results/?result=<id>`; or a full URL).
 * Both leave out the prototype version parameters (`?bg=`, `?panel=`,
 * … and `?sources=`), so a shared link never changes the look
 * the recipient chose. */
export type PanelShare = {
  /** Accessible name and tooltip, e.g. "Copy link to this result". */
  label: string;
  url?: string | (() => string);
};

export type PanelHeaderProps = {
  beforeTitle?: ReactNode;
  title: ReactNode;
  /** Small sentence-case line above the title (r11 M3): the priority area
   * on result panels and area drawers, the budget level ("Section 3 ·
   * Subprogramme 7") on budget panels. Never uppercase. */
  eyebrow?: ReactNode;
  /** Show the area dot before the eyebrow (default: when `color` is
   * given). Budget-level lines pass false. */
  dot?: boolean;
  /** Lines under the title: programme, office, status pill, links. */
  meta?: ReactNode;
  /** Header actions under the meta line (e.g. report pills); they wrap
   * on narrow screens. */
  actions?: ReactNode;
  /** Identity colour (area, goal): the dot and the eyebrow ink. The
   * header itself is white (r11, as mandates.un.org). */
  color?: string;
  /** Photo header (area drawers only): photo, dark gradient, white text. */
  photo?: PanelPhoto | null;
  closeLabel?: string;
  share?: PanelShare;
};

const copiedFor = 2000;

/** How the side panels of a page sit (props of SidePanel; a page sets
 * them for every panel inside it with PanelShellProvider, also for panels
 * of components that do not pass them on).
 * - `docked`: the panel starts directly under the site header (the
 *   header stays in view) and its header is sticky, collapsing to the
 *   path and one title line once the body scrolls.
 * - `handover`: the panel replaces another one (a step inside the panel
 *   path): no slide-in, no overlay fade. */
export type PanelShell = { docked?: boolean; handover?: boolean };

const PanelShellContext = createContext<PanelShell>({});

export function PanelShellProvider({
  value,
  children,
}: {
  value: PanelShell;
  children: ReactNode;
}) {
  return <PanelShellContext value={value}>{children}</PanelShellContext>;
}

/** The page's panel shell settings (PanelShellProvider). */
export function usePanelShell() {
  return useContext(PanelShellContext);
}

/** Scroll position of the panel (px) past the full header height after
 * which a docked header collapses; it opens again at the top. */
const compactMargin = 16;

/** The link that "Copy link" copies, for the page at `here` (pure; the
 * button passes `window.location`). */
export function panelShareHref(
  share: PanelShare,
  here: { href: string; origin: string },
) {
  const url = typeof share.url === "function" ? share.url() : share.url;
  if (url === undefined) return withoutVersionParams(here.href);
  const absolute = /^https?:\/\//.test(url)
    ? url
    : new URL(withBasePath(url), here.origin).href;
  return withoutVersionParams(absolute);
}

/** The copy-link state: "idle", "copied" for 2 s, or "failed". The
 * failure is logged and said in visible text (never silent). */
function useCopyLink(share: PanelShare | undefined) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (state !== "copied") return;
    const timer = window.setTimeout(() => setState("idle"), copiedFor);
    return () => window.clearTimeout(timer);
  }, [state]);
  const copy = () => {
    if (!share) return;
    const href = panelShareHref(share, window.location);
    if (!navigator.clipboard) {
      // Not a secure context (plain http) or an old browser.
      console.error("Copy link: navigator.clipboard is not available");
      setState("failed");
      return;
    }
    navigator.clipboard.writeText(href).then(
      () => setState("copied"),
      (error: unknown) => {
        console.error("Copy link: the link could not be copied", error);
        setState("failed");
      },
    );
  };
  return { state, copy };
}

/** The header of every side panel (r11): the DetailPanel layout of
 * @un-eosg/ui (mandates.un.org) with its real `DetailPanelControls`
 * (share, close), but a sentence-case eyebrow (DetailPanel's eyebrow is
 * uppercase). White, a hairline under it; eyebrow 14/500 with the area
 * dot; title 20/1.3/600; meta 14/1.45. The controls stay at the top
 * right while the panel scrolls; the header itself stays in view only on
 * screens of 30rem × 40rem and more (on a phone it scrolls away, so it
 * never fills the screen). Must be rendered inside a Radix
 * `Dialog.Content` (SidePanel does that). */
export function PanelHeader({
  beforeTitle,
  title,
  eyebrow,
  dot,
  meta,
  actions,
  color,
  photo,
  closeLabel = "Close",
  share,
  onClose,
  titleRef,
  headerRef,
  compact = false,
}: PanelHeaderProps & {
  onClose: () => void;
  titleRef?: RefObject<HTMLHeadingElement | null>;
  headerRef?: RefObject<HTMLElement | null>;
  /** Collapsed to the path and one title line (docked panels). */
  compact?: boolean;
}) {
  const { state, copy } = useCopyLink(share);
  const showDot = (dot ?? !!color) && !photo;
  return (
    <>
      {/* First in the DOM (as a close button often is) and sticky with no
          height, so the buttons stay at the top right over the header and
          the body while the panel scrolls. */}
      <div className={styles.controls} data-photo={photo ? "" : undefined}>
        <DetailPanelControls
          share={
            share
              ? {
                  label: state === "copied" ? "Link copied" : share.label,
                  icon:
                    state === "copied" ? (
                      <Check aria-hidden className="size-4" />
                    ) : (
                      <Share2 aria-hidden className="size-4" />
                    ),
                  onClick: copy,
                }
              : undefined
          }
          close={{
            label: closeLabel,
            icon: <X aria-hidden className="size-4" />,
            onClick: onClose,
          }}
        />
      </div>
      <header
        ref={headerRef}
        className={styles.header}
        data-compact={compact && !photo ? "" : undefined}
        data-photo={photo ? "" : undefined}
        data-share={share ? "" : undefined}
        style={
          color ? ({ "--panel-color": color } as CSSProperties) : undefined
        }
      >
        {photo && (
          <>
            <Image
              src={withBasePath(photo.src)}
              alt=""
              width={photo.width}
              height={photo.height}
              sizes="40rem"
              className={styles.photo}
              style={{ objectPosition: photo.focus }}
            />
            <span aria-hidden className={styles.photoShade} />
            <span className={styles.credit}>{photo.credit}</span>
          </>
        )}
        {beforeTitle}
        {eyebrow && (
          <p className={styles.eyebrow} data-tone={color ? "area" : undefined}>
            {showDot && <span aria-hidden className={styles.dot} />}
            {eyebrow}
          </p>
        )}
        <Dialog.Title ref={titleRef} tabIndex={-1} className={styles.title}>
          {title}
        </Dialog.Title>
        {meta && <div className={styles.meta}>{meta}</div>}
        {actions && <div className={styles.actions}>{actions}</div>}
        {state === "failed" && (
          <p className={styles.copyFailed}>Could not copy the link.</p>
        )}
        <span role="status" className="sr-only">
          {state === "copied"
            ? "Link copied"
            : state === "failed"
              ? "Could not copy the link."
              : ""}
        </span>
      </header>
    </>
  );
}

/** The one side panel of the site: 40rem from the right, white, the
 * PanelHeader on top. Controlled by `open`/`onOpenChange`. On open, focus
 * goes to the title (not to "Copy link"), unless `onOpenAutoFocus` moves
 * it (it calls `event.preventDefault()`). On close, focus returns to the
 * element that had it when the panel opened, unless `onCloseAutoFocus`
 * is given. `style` is set on the panel (e.g. an `areaStyle()` for the
 * content). The body style follows `?panel=` (`html[data-panel]`).
 * `docked` and `handover`: see PanelShell; a prop wins over the page's
 * PanelShellProvider. */
export function SidePanel({
  docked: dockedProp,
  handover: handoverProp,
  open,
  onOpenChange,
  onOpenAutoFocus,
  onCloseAutoFocus,
  overlayClassName,
  className,
  style,
  children,
  ...header
}: PanelHeaderProps &
  PanelShell & {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Radix Dialog's open focus: call `event.preventDefault()` and focus
     * another element (e.g. a section heading) to open the panel there. */
    onOpenAutoFocus?: (event: Event) => void;
    onCloseAutoFocus?: (event: Event) => void;
    className?: string;
    overlayClassName?: string;
    style?: CSSProperties;
    children: ReactNode;
  }) {
  const shellSettings = usePanelShell();
  const docked = dockedProp ?? shellSettings.docked ?? false;
  const handover = handoverProp ?? shellSettings.handover ?? false;
  const opener = useRef<HTMLElement | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (open && document.activeElement instanceof HTMLElement)
      opener.current = document.activeElement;
  }, [open]);
  const { shellRef, headerRef, compact } = useCompactHeader(docked && open);
  const shellClass = cn(docked && styles.docked, handover && styles.handover);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          className={cn(styles.overlay, overlayClassName, shellClass)}
        />
        <Dialog.Content
          ref={shellRef}
          aria-describedby={undefined}
          className={cn(styles.shell, className, shellClass)}
          style={style}
          onOpenAutoFocus={(event) => {
            onOpenAutoFocus?.(event);
            if (event.defaultPrevented) return;
            event.preventDefault();
            title.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            if (onCloseAutoFocus) return onCloseAutoFocus(event);
            if (opener.current?.isConnected) {
              event.preventDefault();
              opener.current.focus();
            }
          }}
        >
          <PanelHeader
            {...header}
            titleRef={title}
            headerRef={headerRef}
            compact={compact}
            onClose={() => onOpenChange(false)}
          />
          <div className={styles.body} data-panel-body="">
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** The collapsing header of a docked panel: compact once the panel (the
 * one scroller) is scrolled past the full header, full again at the top.
 * On collapse the scroll position moves up by the height the header lost,
 * so the text under it does not jump; a panel whose body is too short to
 * stay scrolled after that never collapses (no flicker). */
function useCompactHeader(active: boolean) {
  // A callback ref with state: Radix mounts the content after the first
  // commit, and the scroll listener must start then.
  const shellNode = useRef<HTMLDivElement | null>(null);
  const [shell, setShell] = useState<HTMLDivElement | null>(null);
  const shellRef = useCallback((node: HTMLDivElement | null) => {
    shellNode.current = node;
    setShell(node);
  }, []);
  const headerRef = useRef<HTMLElement>(null);
  // The shell that is compact (a new shell starts full).
  const [compactShell, setCompactShell] = useState<HTMLElement | null>(null);
  const compact = active && shell !== null && compactShell === shell;
  const fullHeight = useRef(0);
  useEffect(() => {
    if (!active || !shell) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const header = headerRef.current;
      if (!header || header.hasAttribute("data-photo")) return;
      const top = shell.scrollTop;
      if (header.hasAttribute("data-compact")) {
        if (top < 1) setCompactShell(null);
        return;
      }
      const height = header.offsetHeight;
      if (
        top > height + compactMargin &&
        shell.scrollHeight - shell.clientHeight > height + compactMargin
      ) {
        fullHeight.current = height;
        setCompactShell(shell);
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    shell.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      shell.removeEventListener("scroll", onScroll);
    };
  }, [active, shell]);
  // Before paint: keep the text under the header in place.
  useLayoutEffect(() => {
    const node = shellNode.current;
    const header = headerRef.current;
    if (!compact || !node || !header) return;
    node.scrollTop -= fullHeight.current - header.offsetHeight;
  }, [compact]);
  return { shellRef, headerRef, compact };
}
