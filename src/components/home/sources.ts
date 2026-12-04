import type { SrcKind } from "@/components/look/SourceOverlay";

/** The data-src-* attributes of the Sources overlay as plain props, for
 * server components (SourceOverlay's srcAttrs lives in a client module). */
export function mark(kind: SrcKind, from: string, note?: string) {
  return {
    "data-src-kind": kind,
    "data-src-from": from,
    ...(note ? { "data-src-note": note } : {}),
  } as Record<string, string>;
}

/** Home copy that earlier rounds wrote into the repository. */
export const HOME_COPY = "src/components/home (repo copy, round 6–7)";
export const HOME_DATA = "src/components/home/home-data.ts";
