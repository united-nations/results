import type { ReactNode } from "react";

/** A source or entry link inside a page lead: semibold and underlined, as
 * the sources in the intro of Open UN. External links open in a new tab. */
export function SourceLink({
  href,
  internal = false,
  children,
}: {
  href: string;
  internal?: boolean;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className="font-semibold underline decoration-1 underline-offset-2 hover:text-un-blue"
      {...(internal ? {} : { target: "_blank", rel: "noreferrer" })}
    >
      {children}
    </a>
  );
}
