"use client";

import { useEffect } from "react";
import { X } from "lucide-react";
import { usePublicJson } from "@/hooks/usePublicJson";
import type { ExplorerResult } from "@/lib/result-explorer";

/** A `?result=` link with an id this data does not have (F7). The ids of
 * earlier imports open their result through the alias table
 * (data/result-id-aliases-2027.json, served at
 * /data/result-id-aliases.json); any other id gets a visible message. */
export function OldResultLink({
  id,
  known,
  onFound,
  onDismiss,
}: {
  id: string;
  known: ReadonlyMap<string, ExplorerResult>;
  onFound: (id: string) => void;
  onDismiss: () => void;
}) {
  const aliases = usePublicJson<Record<string, string>>(
    "/data/result-id-aliases.json",
  );
  const target = aliases.data?.[id];
  const found = target !== undefined && known.has(target);
  useEffect(() => {
    if (found) onFound(target);
  }, [found, target, onFound]);
  if (found || (!aliases.data && !aliases.failed)) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-xl items-start gap-3 rounded-2xl border border-un-black/10 bg-white p-4 text-sm shadow-lg"
    >
      <p className="flex-1">
        {aliases.failed ? (
          <>
            The link names a result that this page could not look up.{" "}
            <button
              type="button"
              className="underline underline-offset-4"
              onClick={aliases.retry}
            >
              Try again
            </button>
          </>
        ) : (
          <>
            This link names a result that is not in the current data of the
            programme budget (the link is out of date). Search the results or
            browse by budget section.
          </>
        )}
      </p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Close the message"
        className="rounded-full p-1 hover:bg-un-black/5"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}
