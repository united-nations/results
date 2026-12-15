"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { ArrowRight, ChevronDown, Home, Menu, X } from "lucide-react";
import { UnEmblem } from "@un-eosg/ui/components/un-logos";
import { siteConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import {
  isCurrentPage,
  sectionOf,
  siteSections,
  type SiteSection,
} from "./sections";
import styles from "./site.module.css";
import { HeaderSearchButton } from "@/components/search/SearchTriggers";
import { SHOW_PORTAL } from "@/lib/site-variant";

/* The search dialog is its own chunk, loaded after the page; a click on
 * the button before it loads waits for it (search/events.ts). */
const OmniSearch = dynamic(
  () => import("@/components/search/OmniSearch").then((m) => m.OmniSearch),
  { ssr: false },
);

/* The UN lockup, exactly as the template header draws it: the emblem at the
 * h-10 lockup size, bold brand + light descriptor at the wordmark size, the
 * brand hidden on narrow screens, and the emblem tucked into the page margin
 * (outboard) from 1408px so the wordmark lines up with the main column. */
function Emblem({ className }: { className?: string }) {
  return (
    <UnEmblem
      width={152}
      height={127}
      className={cn("h-10 w-emblem-w shrink-0 select-none", className)}
    />
  );
}

function Lockup() {
  const homeLabel = `${siteConfig.name} home`;
  return (
    <div className="relative flex items-center">
      <Link
        href="/"
        aria-hidden
        tabIndex={-1}
        className="absolute end-[calc(100%+var(--spacing-emblem-gap))] top-1/2 hidden h-10 w-emblem-w -translate-y-1/2 transition-opacity hover:opacity-75 min-[1408px]:block"
      >
        <Emblem />
      </Link>
      <Link
        href="/"
        aria-label={homeLabel}
        className="relative inline-flex items-center gap-emblem-gap ps-[calc(var(--spacing-emblem-w)+var(--spacing-emblem-gap))] transition-opacity hover:opacity-75 focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-un-blue min-[1408px]:ps-0"
      >
        <Emblem className="absolute start-0 top-1/2 -translate-y-1/2 min-[1408px]:hidden" />
        <span className="text-wordmark leading-none tracking-tight text-foreground">
          <span className="hidden font-bold md:inline">
            {siteConfig.brand}{" "}
          </span>
          <span className="font-light">{siteConfig.name}</span>
        </span>
      </Link>
    </div>
  );
}

/** The pages of a section as rich links (dropdown and mobile menu). */
function SectionPages({
  section,
  currentPath,
  onNavigate,
}: {
  section: SiteSection;
  currentPath: string | undefined;
  onNavigate: () => void;
}) {
  return (
    <ul className={styles.pageList}>
      {section.pages.map((page) => {
        const current = isCurrentPage(currentPath, page.href);
        const Icon = page.icon;
        return (
          <li key={page.href}>
            <Link
              href={page.href}
              aria-current={current ? "page" : undefined}
              className={styles.pageLink}
              onClick={onNavigate}
            >
              <span className={styles.pageIcon}>
                <Icon aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className={styles.pageLabel}>{page.label}</span>
                <span className={styles.pageDescription}>
                  {page.description}
                </span>
              </span>
              <ArrowRight aria-hidden className={styles.pageArrow} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

const canHover = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(hover: hover) and (pointer: fine)").matches;

/** A top-level section. The label is a disclosure button: a click, Enter or
 * Space opens a panel with the section's pages, and the reader then picks
 * one. Hovering also opens the panel on devices that can hover; a click
 * after a hover keeps it open. Escape closes it. */
function NavGroup({
  section,
  active,
  currentPath,
}: {
  section: SiteSection;
  active: boolean;
  currentPath: string | undefined;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);
  /** True while the panel is open only because the pointer is over it. */
  const byHover = useRef(false);

  const schedule = (next: boolean, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      byHover.current = next;
      setOpen(next);
    }, delay);
  };
  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    byHover.current = false;
    setOpen(false);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, close]);

  const onKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === "Escape" && open) {
      event.stopPropagation();
      close();
      toggle.current?.focus();
    }
  };

  return (
    <div
      ref={root}
      className={styles.navGroup}
      data-active={active || undefined}
      data-open={open || undefined}
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse" || !canHover()) return;
        if (open) window.clearTimeout(timer.current);
        else schedule(true, 90);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "mouse" || !canHover()) return;
        if (open && !byHover.current) return;
        schedule(false, 200);
      }}
      onBlur={(event) => {
        if (!root.current?.contains(event.relatedTarget as Node | null))
          close();
      }}
      onKeyDown={onKeyDown}
    >
      <button
        ref={toggle}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-current={active ? "true" : undefined}
        className={styles.navToggle}
        onClick={() => {
          window.clearTimeout(timer.current);
          if (open && byHover.current) {
            // Opened by hovering: the click keeps it open.
            byHover.current = false;
            return;
          }
          byHover.current = false;
          setOpen((value) => !value);
        }}
      >
        {section.label}
        <ChevronDown aria-hidden />
      </button>
      {active && <span aria-hidden className={styles.navUnderline} />}
      <div id={panelId} className={styles.dropdown} hidden={!open}>
        <div className={styles.dropdownBody}>
          <p className={styles.dropdownEyebrow}>{section.label}</p>
          <p className={styles.dropdownScope}>{section.scope}</p>
          <SectionPages
            section={section}
            currentPath={currentPath}
            onNavigate={close}
          />
        </div>
      </div>
    </div>
  );
}

/** Full-width menu below the header on narrow screens. The button sits in
 * the header row; the panel and the backdrop hang from the header's bottom
 * edge (the header is their positioned ancestor). */
function MobileMenu({
  currentPath,
  activeSection,
}: {
  currentPath: string | undefined;
  activeSection: SiteSection | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [maxHeight, setMaxHeight] = useState<number>();
  const panelId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) button.current?.focus();
  }, []);

  // Close the menu when the page changes.
  const pathname = usePathname();
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const measure = () =>
      setMaxHeight(
        window.innerHeight -
          (button.current?.closest("header")?.getBoundingClientRect().bottom ??
            0),
      );
    measure();
    panel.current?.querySelector<HTMLElement>("a")?.focus();
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(true);
    };
    const onResize = () => {
      if (window.matchMedia("(min-width: 64rem)").matches) close(false);
      else measure();
    };
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      root.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open, close]);

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close navigation menu" : "Open navigation menu"}
        className={styles.menuButton}
        onClick={() => setOpen((value) => !value)}
      >
        {activeSection && (
          <span className={styles.menuSection} aria-hidden>
            {activeSection.label}
          </span>
        )}
        <span className={styles.menuIcon}>
          {open ? <X aria-hidden /> : <Menu aria-hidden />}
        </span>
      </button>
      {open && (
        <div
          aria-hidden
          className={styles.menuBackdrop}
          onClick={() => close(false)}
        />
      )}
      <div
        ref={panel}
        id={panelId}
        className={styles.menuPanel}
        style={{ maxHeight }}
        hidden={!open}
      >
        <nav aria-label="Main">
          <Link
            href="/"
            className={styles.menuHome}
            aria-current={currentPath === "/" ? "page" : undefined}
            onClick={() => close(false)}
          >
            <Home aria-hidden />
            Home
          </Link>
          {siteSections.map((section) => (
            <section
              key={section.id}
              className={styles.menuGroup}
              aria-labelledby={`${panelId}-${section.id}`}
            >
              <div className={styles.menuGroupHead}>
                <p
                  id={`${panelId}-${section.id}`}
                  className={styles.menuGroupTitle}
                >
                  {section.label}
                </p>
                <p>{section.scope}</p>
              </div>
              <SectionPages
                section={section}
                currentPath={currentPath}
                onNavigate={() => close(false)}
              />
            </section>
          ))}
        </nav>
      </div>
    </>
  );
}

/** The site header: UN lockup, the two sections with their pages, a mobile
 * menu, and a soft shadow once the page scrolls under it. It publishes its
 * height as `--site-header-height` on <html> for sticky bands below it. */
export function Masthead({ activeHref }: { activeHref?: string }) {
  const header = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);
  const pathname = usePathname();
  const currentPath = activeHref ?? pathname;
  const activeSection = sectionOf(currentPath);
  useEffect(() => {
    const element = header.current;
    if (!element) return;
    const rootStyle = document.documentElement.style;
    const updateHeight = () =>
      rootStyle.setProperty(
        "--site-header-height",
        `${element.getBoundingClientRect().height}px`,
      );
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(element, { box: "border-box" });

    let frame = 0;
    const updateStuck = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() =>
        setStuck(
          window.scrollY > 0 && element.getBoundingClientRect().top <= 0.5,
        ),
      );
    };
    updateStuck();
    window.addEventListener("scroll", updateStuck, { passive: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateStuck);
      rootStyle.removeProperty("--site-header-height");
    };
  }, []);

  return (
    <header
      ref={header}
      className={styles.header}
      data-stuck={stuck || undefined}
    >
      <div className="mx-auto flex h-full w-full max-w-6xl items-center gap-4 px-4 sm:px-8 lg:px-16">
        <Lockup />
        {/* Placeholder profile: the lockup only (no pages to go to). */}
        {SHOW_PORTAL && (
          <>
            <nav aria-label="Main" className={styles.nav}>
              {siteSections.map((section) => (
                <NavGroup
                  key={section.id}
                  section={section}
                  active={activeSection?.id === section.id}
                  currentPath={currentPath}
                />
              ))}
            </nav>
            <div className="ms-auto shrink-0 lg:ms-0">
              <HeaderSearchButton />
              <OmniSearch />
            </div>
            <div className="lg:hidden">
              <MobileMenu
                currentPath={currentPath}
                activeSection={activeSection}
              />
            </div>
          </>
        )}
      </div>
    </header>
  );
}
