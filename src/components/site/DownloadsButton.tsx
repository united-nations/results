"use client";

import { useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import { ActionPill } from "@/components/look/primitives";
import { SidePanel } from "@/components/look/SidePanel";

/** The "Download data" pill (the ActionPill of "Browse by budget
 * section") and the side panel it opens. The panel content comes from the
 * server (`children`). Radix Dialog closes the panel on Escape; SidePanel
 * puts focus back on the pill. */
export function DownloadsButton({
  title,
  eyebrow,
  meta,
  children,
}: {
  title: string;
  eyebrow: string;
  meta: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionPill
        variant="primary"
        icon={Download}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        Download data
      </ActionPill>
      <SidePanel
        open={open}
        onOpenChange={setOpen}
        eyebrow={eyebrow}
        title={title}
        meta={meta}
        closeLabel="Close the downloads"
      >
        {children}
      </SidePanel>
    </>
  );
}
