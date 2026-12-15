import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { SHOW_PORTAL } from "@/lib/site-variant";

/** The layout of every top-level folder of pages except home: on the
 * placeholder profile each page is "Page not found" (the build then
 * removes the files, scripts/prune-site-variant.mjs). */
export default function PortalLayout({ children }: { children: ReactNode }) {
  if (!SHOW_PORTAL) notFound();
  return children;
}
