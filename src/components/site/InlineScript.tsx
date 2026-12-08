"use client";

/** A script that runs while the HTML is parsed (hard loads only). On the
 * client it renders as text/plain, so soft navigations do not insert a
 * script and React does not warn (Next 16 guide "Preventing flash before
 * hydration"). Pass only trusted, static code. */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
