"use client";

import type { CSSProperties, ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { SidePanel } from "@/components/look";
import { usePanelShell, type PanelShare } from "@/components/look/SidePanel";
import panelStyles from "@/components/look/panel.module.css";
import cardStyles from "../shared/card/card.module.css";
import { cn } from "@/lib/utils";
import type { PriorityAreaPhoto } from "@/lib/priority-area-context";

/** Where focus goes when a panel closes: the element that opened it, or a
 * function that finds a target then (a panel opened from the URL has no
 * opener). */
export type ReturnFocus = HTMLElement | null | (() => HTMLElement | null);

/** Side panel of the Stories view: the site's SidePanel (C5) with a photo
 * header or the plain one, an optional "Back" link, then free content.
 * `programme`: the look of the programme panel (98127ce): a solid header
 * in `color` with "Back" and the budget path in it; the programme panel
 * and the budget panels (budget, section, office) use it. Budget panels
 * pass `level` (the budget level line) instead of `eyebrow` (the priority
 * area). With a `trail` the level line is left out (the path names the
 * levels). */
export function Drawer({
  programme = false,
  open,
  onClose,
  eyebrow,
  level,
  share,
  title,
  subtitle,
  color,
  photo,
  returnFocus,
  onBack,
  backLabel,
  trail,
  children,
}: {
  programme?: boolean;
  open: boolean;
  onClose: () => void;
  /** The priority area line (with the area dot). */
  eyebrow?: string;
  /** The budget level line (no dot, no area ink); wins over `eyebrow`. */
  level?: string;
  /** "Copy link" (only for a panel that a link opens again). */
  share?: PanelShare;
  title: string;
  subtitle?: ReactNode;
  color: string;
  photo?: PriorityAreaPhoto | null;
  /** The button that opened the panel; focus goes back to it. */
  returnFocus?: ReturnFocus;
  /** A "Back" link above the content, e.g. to the list of results. */
  onBack?: () => void;
  backLabel?: string;
  /** A path of links above the content (budget levels). */
  trail?: ReactNode;
  children: ReactNode;
}) {
  const nav = (
    <PanelNav
      onBack={onBack}
      backLabel={backLabel}
      trail={trail}
      className={programme ? cardStyles.panelTrail : "-mt-2 mb-6"}
    />
  );
  // A docked panel (the page's PanelShellProvider) sits under the site
  // header; the older offset below the filter bar is for undocked ones.
  const { docked } = usePanelShell();
  const offset = !docked && programme && !!trail && panelStyles.belowFilters;
  return (
    <SidePanel
      className={cn(
        programme && [panelStyles.resultShell, panelStyles.programmeShell],
        offset,
      )}
      overlayClassName={cn(programme && panelStyles.resultOverlay, offset)}
      beforeTitle={programme && nav}
      open={open}
      onOpenChange={(next) => !next && onClose()}
      onCloseAutoFocus={(event) => {
        // Never let focus fall to the page body; null while the panel
        // hands over to another panel.
        event.preventDefault();
        const target =
          typeof returnFocus === "function" ? returnFocus() : returnFocus;
        if (target?.isConnected) target.focus();
      }}
      // A budget path in the body already names the levels: no level
      // line above the title then (r11 V2 S7, one context line).
      eyebrow={
        programme
          ? (eyebrow ?? (trail ? undefined : level))
          : level && trail
            ? undefined
            : (level ?? eyebrow)
      }
      dot={programme || level ? false : undefined}
      share={share}
      title={title}
      meta={subtitle}
      // The area colour stays on the panel (`--area`, below) for the
      // result cards; a budget level line is not in the area ink.
      color={level && !programme ? undefined : color}
      photo={
        photo
          ? {
              src: photo.src,
              width: photo.width,
              height: photo.height,
              credit: photo.credit,
              focus: photo.focus,
            }
          : null
      }
      style={{ "--area": color } as CSSProperties}
    >
      {!programme && nav}
      {children}
    </SidePanel>
  );
}

/** "‹ Back" and the budget path on one line, a thin rule between them;
 * the path wraps under "Back" only on narrow panels. Nothing without
 * either. */
export function PanelNav({
  onBack,
  backLabel,
  trail,
  className,
}: {
  onBack?: () => void;
  backLabel?: string;
  trail?: ReactNode;
  className?: string;
}) {
  if (!onBack && !trail) return null;
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 text-sm",
        className,
      )}
    >
      {onBack && <BackLink onBack={onBack} label={backLabel} />}
      {onBack && trail && (
        <span aria-hidden="true" className="h-4 w-px bg-foreground/20" />
      )}
      {trail}
    </div>
  );
}

/** "‹ Back" to the level before (budget path, result list). */
export function BackLink({
  onBack,
  label = "Back",
}: {
  onBack: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onBack}
      className="inline-flex items-center gap-1 rounded-full text-sm font-medium text-un-blue-text hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <ChevronLeft aria-hidden="true" className="size-4" />
      {label}
    </button>
  );
}
