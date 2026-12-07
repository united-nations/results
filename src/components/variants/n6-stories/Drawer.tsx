"use client";

import type { CSSProperties, ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { SidePanel } from "@/components/look";
import { cn } from "@/lib/utils";
import type { PriorityAreaPhoto } from "@/lib/priority-area-context";

/** Side panel of the Stories view: the site's SidePanel (C5) with a photo
 * or an area-tinted header, an optional "Back" link, then free content. */
/** Where focus goes when a panel closes: the element that opened it, or a
 * function that finds a target then (a panel opened from the URL has no
 * opener). */
export type ReturnFocus = HTMLElement | null | (() => HTMLElement | null);

export function Drawer({
  open,
  onClose,
  eyebrow,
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
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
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
  return (
    <SidePanel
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
      eyebrow={eyebrow}
      title={title}
      meta={subtitle}
      color={color}
      photo={
        photo
          ? {
              src: photo.src,
              width: photo.width,
              height: photo.height,
              credit: photo.credit,
            }
          : null
      }
      style={{ "--area": color } as CSSProperties}
    >
      <PanelNav
        onBack={onBack}
        backLabel={backLabel}
        trail={trail}
        className="-mt-2 mb-6"
      />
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
