"use client";

import * as Popover from "@radix-ui/react-popover";
import { Info } from "lucide-react";

/** Info mark in the top-right corner of a map; it opens the UN map
 * boundary disclaimer (the same text and place as on Open UN,
 * src/components/MapBoundaryDisclaimer.tsx there; owner, 18 Dec 2026).
 * The parent must be `relative`. */
export function MapBoundaryDisclaimer() {
  return (
    <div className="absolute top-2 right-2 z-10">
      <Popover.Root>
        <Popover.Trigger className="flex size-8 items-center justify-center rounded-sm border border-foreground/20 bg-white text-muted-foreground shadow-xs hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue pointer-coarse:size-11">
          <Info className="size-4" aria-hidden />
          <span className="sr-only">Map boundary disclaimer</span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="end"
            sideOffset={6}
            aria-label="Map boundary disclaimer"
            className="z-50 w-80 max-w-[calc(100vw-2rem)] rounded-md border border-foreground/15 bg-white p-3 text-xs leading-relaxed text-muted-foreground shadow-lg"
          >
            <p>
              The boundaries and names shown and the designations used on this
              map do not imply official endorsement or acceptance by the United
              Nations. Dotted line represents approximately the Line of Control
              in Jammu and Kashmir agreed upon by India and Pakistan. The final
              status of Jammu and Kashmir has not yet been agreed upon by the
              parties. Final boundary between the Republic of Sudan and the
              Republic of South Sudan has not yet been determined. A dispute
              exists between the Governments of Argentina and the United Kingdom
              of Great Britain and Northern Ireland concerning sovereignty over
              the Falkland Islands (Malvinas).
            </p>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
