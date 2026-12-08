"use client";

import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { InlineScript } from "./InlineScript";
import {
  defaultHeaderVersion,
  headerAttribute,
  headerParam,
  headerScript,
  headerStorageKey,
  headerVersions,
  isHeaderVersion,
  type HeaderVersionId,
} from "./header-version";

function store(id: HeaderVersionId) {
  try {
    localStorage.setItem(headerStorageKey, id);
  } catch (error) {
    console.error("Header version: the choice cannot be stored", error);
  }
}

function stored() {
  try {
    return localStorage.getItem(headerStorageKey);
  } catch (error) {
    console.error("Header version: the stored choice cannot be read", error);
    return null;
  }
}

/** The inline script that sets the header version before the first paint.
 * In development, React's Strict Mode remount resets the attributes of
 * <html>; the layout effect sets the attribute again (no-op in
 * production, where the script already set it). */
export function HeaderVersionScript() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (root.hasAttribute(headerAttribute)) return;
    const requested = new URLSearchParams(window.location.search).get(
      headerParam,
    );
    if (isHeaderVersion(requested)) {
      root.setAttribute(headerAttribute, requested);
      store(requested);
      return;
    }
    const kept = stored();
    if (isHeaderVersion(kept)) root.setAttribute(headerAttribute, kept);
  }, []);
  return <InlineScript html={headerScript} />;
}

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [headerAttribute],
  });
  window.addEventListener("popstate", onChange);
  return () => {
    observer.disconnect();
    window.removeEventListener("popstate", onChange);
  };
}

const activeVersion = (): HeaderVersionId => {
  const value = document.documentElement.getAttribute(headerAttribute);
  return isHeaderVersion(value) ? value : defaultHeaderVersion;
};

/** A ?header= value that is not a version ("" when there is none). */
const unknownRequest = () => {
  const value = new URLSearchParams(window.location.search).get(headerParam);
  return value !== null && !isHeaderVersion(value) ? value : "";
};

/** The "Header" radio group of the prototype bar: sets the attribute on
 * <html>, keeps the choice and writes ?header= into the URL. */
export function HeaderSwitch() {
  const active = useSyncExternalStore(
    subscribe,
    activeVersion,
    () => defaultHeaderVersion,
  );
  const unknown = useSyncExternalStore(subscribe, unknownRequest, () => "");
  // Announced after a switch only, not on load.
  const [said, setSaid] = useState("");
  const select = (id: HeaderVersionId) => {
    document.documentElement.setAttribute(headerAttribute, id);
    store(id);
    const url = new URL(window.location.href);
    url.searchParams.set(headerParam, id);
    window.history.replaceState(window.history.state, "", url);
    const chosen = headerVersions.find((version) => version.id === id)!;
    setSaid(`Header ${chosen.label}. ${chosen.description}`);
  };
  return (
    <div
      role="radiogroup"
      aria-label="Header"
      className="flex shrink-0 items-center gap-1"
    >
      <span className="me-1.5 text-xs whitespace-nowrap text-white/50">
        Header
      </span>
      {headerVersions.map((version) => {
        const selected = version.id === active;
        return (
          <button
            key={version.id}
            type="button"
            role="radio"
            aria-checked={selected}
            title={version.description}
            onClick={() => select(version.id)}
            className={cn(
              "inline-flex h-7 min-w-7 shrink-0 cursor-pointer items-center justify-center rounded-full px-2.5 text-xs whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue",
              selected
                ? "bg-white font-semibold text-[#1b1a17] shadow-sm"
                : "text-white/80 ring-1 ring-white/15 ring-inset hover:bg-white/10 hover:text-white",
            )}
          >
            {version.label}
          </button>
        );
      })}
      {unknown && (
        <span role="alert" className="ms-1.5 text-xs text-[#fe9b48]">
          Header: unknown &ldquo;{unknown}&rdquo;
        </span>
      )}
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
    </div>
  );
}
