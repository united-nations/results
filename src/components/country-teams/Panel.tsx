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

/** A heading inside a panel. */
export function PanelHeading({ children }: { children: ReactNode }) {
  return (
    <h3 className="mb-3 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
      {children}
    </h3>
  );
}
