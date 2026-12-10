"use client";

import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { InlineScript } from "./InlineScript";
import {
  areaColourScript,
  areaColourSwitch,
  backgroundScript,
  backgroundSwitch,
  headerScript,
  headerSwitch,
  homeScript,
  homeSwitch,
  panelStyleScript,
  panelStyleSwitch,
  siteSwitches,
  type SiteSwitch,
  type SiteSwitchParam,
} from "./header-version";

const isVersion = (choice: SiteSwitch, value: string | null) =>
  choice.versions.some((version) => version.id === value);

function store(choice: SiteSwitch, id: string) {
  if (choice.persist === false) return;
  try {
    localStorage.setItem(choice.storageKey, id);
  } catch (error) {
    console.error(`${choice.name} version: the choice cannot be stored`, error);
  }
}

function stored(choice: SiteSwitch) {
  try {
    return localStorage.getItem(choice.storageKey);
  } catch (error) {
    console.error(
      `${choice.name} version: the stored choice cannot be read`,
      error,
    );
    return null;
  }
}

/** The inline scripts that set the pre-paint versions (home header,
 * header, area colours, Results background, panel style) before the first paint. In development, React's Strict Mode
 * remount resets the attributes of <html>; the layout effect sets them
 * again (no-op in production, where the scripts already set them). */
export function HeaderVersionScript() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const choice of siteSwitches) {
      if (root.hasAttribute(choice.attribute)) continue;
      const requested = new URLSearchParams(window.location.search).get(
        choice.param,
      );
      if (isVersion(choice, requested)) {
        root.setAttribute(choice.attribute, requested!);
        store(choice, requested!);
        continue;
      }
      if (choice.persist === false) continue;
      const kept = stored(choice);
      if (isVersion(choice, kept)) root.setAttribute(choice.attribute, kept!);
    }
  }, []);
  return (
    <>
      <InlineScript html={homeScript} />
      <InlineScript html={headerScript} />
      <InlineScript html={areaColourScript} />
      <InlineScript html={backgroundScript} />
      <InlineScript html={panelStyleScript} />
    </>
  );
}

function subscribeTo(attribute: string) {
  return (onChange: () => void) => {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: [attribute],
    });
    window.addEventListener("popstate", onChange);
    return () => {
      observer.disconnect();
      window.removeEventListener("popstate", onChange);
    };
  };
}

/** A radio group of the prototype bar for one site-wide choice: sets the
 * attribute on <html>, keeps the choice and writes the parameter into the
 * URL. */
function SiteSwitchGroup({ choice }: { choice: SiteSwitch }) {
  const [subscribe] = useState(() => subscribeTo(choice.attribute));
  const active = useSyncExternalStore(
    subscribe,
    () => {
      const value = document.documentElement.getAttribute(choice.attribute);
      return isVersion(choice, value) ? value! : choice.defaultId;
    },
    () => choice.defaultId,
  );
  // A parameter value that is not a version ("" when there is none).
  const unknown = useSyncExternalStore(
    subscribe,
    () => {
      const value = new URLSearchParams(window.location.search).get(
        choice.param,
      );
      return value !== null && !isVersion(choice, value) ? value : "";
    },
    () => "",
  );
  // Announced after a switch only, not on load.
  const [said, setSaid] = useState("");
  const select = (id: string) => {
    document.documentElement.setAttribute(choice.attribute, id);
    store(choice, id);
    const url = new URL(window.location.href);
    url.searchParams.set(choice.param, id);
    window.history.replaceState(window.history.state, "", url);
    const chosen = choice.versions.find((version) => version.id === id)!;
    setSaid(`${choice.name} ${chosen.label}. ${chosen.description}`);
  };
  return (
    <div
      role="radiogroup"
      aria-label={choice.name}
      className="flex shrink-0 items-center gap-1"
    >
      <span className="me-1.5 text-xs whitespace-nowrap text-white/50">
        {choice.name}
      </span>
      {choice.versions.map((version) => {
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
          {choice.name}: unknown &ldquo;{unknown}&rdquo;
        </span>
      )}
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
    </div>
  );
}

const byParam: Record<SiteSwitchParam, SiteSwitch> = {
  home: homeSwitch,
  header: headerSwitch,
  areas: areaColourSwitch,
  bg: backgroundSwitch,
  panel: panelStyleSwitch,
};

/** The radio groups of the pre-paint switches named in `params`, in that
 * order (?home=, ?header=, ?areas=, ?bg=, ?panel=). */
export function SiteSwitches({
  params,
}: {
  params: readonly SiteSwitchParam[];
}) {
  return params.map((param) => (
    <SiteSwitchGroup key={param} choice={byParam[param]} />
  ));
}
