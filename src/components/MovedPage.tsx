"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** An old address: sends the reader to its new place (static export, so the
 * redirect runs in the browser) and keeps a visible link. */
export function MovedPage({ href, label }: { href: string; label: string }) {
  const router = useRouter();
  useEffect(() => router.replace(href), [href, router]);
  return (
    <p className="py-16 text-lg">
      This page has moved to{" "}
      <Link href={href} className="font-medium text-un-blue-text underline">
        {label}
      </Link>
      .
    </p>
  );
}
