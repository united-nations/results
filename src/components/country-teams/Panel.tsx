"use client";

import type { ReactNode } from "react";
import { SidePanel } from "@/components/look";

/** The site side panel (look/SidePanel) with the props this page uses.
 * Focus goes back to the button that opened it. */
export function Panel({
  open,
  onClose,
  eyebrow,
  title,
  subtitle,
  color,
  children,
}: {
  open: boolean;
  onClose: () => void;
  eyebrow: ReactNode;
  title: string;
  subtitle?: ReactNode;
  /** Identity colour: the SDG colour of an indicator, navy for a plan. */
  color: string;
  children: ReactNode;
}) {
  return (
    <SidePanel
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={title}
      eyebrow={eyebrow}
      meta={subtitle}
      color={color}
    >
      {children}
    </SidePanel>
  );
}

/** Body text of the panel kit (16/1.5, the kit tokens), for lists and
 * tables that are not a kit part. r11: the panels of this page use the
 * kit (PanelSections, PanelSection questions); there is no own heading. */
export const bodyText =
  "text-[length:var(--panel-body)] leading-[var(--panel-body-leading)]";

/** Meta text of the panel kit (14/1.45, muted). */
export const metaText =
  "text-[length:var(--panel-meta)] leading-[var(--panel-meta-leading)] text-muted-foreground";
