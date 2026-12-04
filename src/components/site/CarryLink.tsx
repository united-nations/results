"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { withCarried } from "@/lib/carry-params";
import { useUrlSearch } from "@/components/variants/shared/sentence/url-state";

/** A link that carries `carry` query parameters of the current page (read
 * after hydration; the prerendered link is the plain `href`). */
export function CarryLink({
  href,
  carry,
  ...props
}: Omit<ComponentProps<typeof Link>, "href"> & {
  href: string;
  carry: readonly string[];
}) {
  const search = useUrlSearch();
  return <Link href={withCarried(href, search, carry)} {...props} />;
}
