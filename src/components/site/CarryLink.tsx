"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { withCarried } from "@/lib/carry-params";
import { useUrlSearch } from "@/components/variants/shared/sentence/url-state";
import { usePageCarry } from "./page-carry";

/** A link that carries `carry` query parameters of the current page, or
 * the values the page set with setPageCarry (read after hydration; the
 * prerendered link is the plain `href`). */
export function CarryLink({
  href,
  carry,
  ...props
}: Omit<ComponentProps<typeof Link>, "href"> & {
  href: string;
  carry: readonly string[];
}) {
  const search = useUrlSearch();
  const page = usePageCarry();
  return <Link href={withCarried(href, search, carry, page)} {...props} />;
}
