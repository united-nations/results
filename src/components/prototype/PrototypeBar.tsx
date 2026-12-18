"use client";

import { Suspense, useCallback, useEffect, useRef } from "react";
import { FlaskConical } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SourcesToggle } from "@/components/sources/SourceOverlayLoader";
import { SiteSwitches } from "@/components/site/HeaderVersion";
import {
  siteSwitches,
  type SiteSwitchParam,
} from "@/components/site/header-version";
import { carryParams } from "@/lib/carry-params";
import { SHOW_VERSIONS } from "@/lib/site-variant";
import { cn } from "@/lib/utils";

export type PrototypeOption = {
  id: string;
  group: string;
  label: string;
  date?: string;
  description: string;
};

export type PrototypeGroup = { id: string; label: string };

/** No parameters carried (a stable default for the hook's dependencies). */
const carryNone: readonly string[] = [];

/** The `?view=` selection shared by the bar and the page content. A switch
 * keeps only the `carry` parameters (e.g. the sentence filter), never the
 * keys of open panels. */
export function useVariantSelection<T extends { id: string }>(
  options: readonly T[],
  defaultId: string,
  carry: readonly string[] = carryNone,
  /** The query key of this choice; "view" unless an area registers its own
   * key (e.g. "orgcard" on the Organizations page). */
  param = "view",
) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  // Outside the extended profile each page has one version, its default:
  // the URL cannot select another (config/site-variants.mjs).
  const requested = SHOW_VERSIONS ? params.get(param) : null;
  const active =
    options.find((option) => option.id === requested) ??
    // Undefined only for a bar without versions (options: []).
    (options.find((option) => option.id === defaultId) as T);
  const select = useCallback(
    (id: string) => {
      const next = new URLSearchParams();
      if (id !== defaultId) next.set(param, id);
      for (const [key, value] of new URLSearchParams(
        carryParams(window.location.search, carry),
      ))
        next.append(key, value);
      // The Sources overlay stays on across versions (the toggle sets it
      // with history.replaceState, so read the live URL).
      if (new URLSearchParams(window.location.search).get("sources") === "1")
        next.set("sources", "1");
      // The pre-paint versions (site/header-version.ts) stay.
      const live = new URLSearchParams(window.location.search);
      for (const { param: key } of siteSwitches) {
        const value = live.get(key);
        if (value !== null) next.set(key, value);
      }
      const query = next.toString();
      router.replace(`${pathname}${query ? `?${query}` : ""}`, {
        scroll: false,
      });
    },
    [defaultId, pathname, router, carry, param],
  );
  return { active, select };
}

type BarProps = {
  children?: React.ReactNode;
  options: readonly PrototypeOption[];
  groups: readonly PrototypeGroup[];
  defaultId: string;
  /** Query parameters a switch keeps (see useVariantSelection). */
  carry?: readonly string[];
  /** Query key of the versions (default "view"; see useVariantSelection). */
  param?: string;
  /** The pre-paint switches that act on this page (default: none). */
  switches?: readonly SiteSwitchParam[];
};

const noSwitches: readonly SiteSwitchParam[] = [];

function LiveBar(props: BarProps) {
  const { active, select } = useVariantSelection(
    props.options,
    props.defaultId,
    props.carry,
    props.param,
  );
  return <BarView {...props} active={active} select={select} />;
}

function BarView({
  options,
  groups,
  switches = noSwitches,
  children,
  active,
  select,
}: BarProps & {
  /** Undefined on a page without versions (the bar then has only the
   * Sources toggle). */
  active: PrototypeOption | undefined;
  select: (id: string) => void;
}) {
  const row = useRef<HTMLDivElement>(null);
  // Keep the chosen pill in view in the scrolling row on narrow screens
  // (horizontal scroll only, so the page itself never jumps).
  useEffect(() => {
    const container = row.current;
    const pill = container?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!container || !pill || container.scrollWidth <= container.clientWidth)
      return;
    const left = pill.offsetLeft - container.offsetLeft;
    if (
      left < container.scrollLeft ||
      left + pill.offsetWidth > container.scrollLeft + container.clientWidth
    )
      container.scrollLeft = left - 16;
  }, [active?.id]);

  return (
    <section
      // "views" only where the bar has a view choice (not on Home, Results
      // or a bare section bar with only switches and the Sources toggle).
      aria-label={options.length ? "Prototype views" : "Prototype"}
      className="relative w-full min-w-0 overflow-x-clip bg-[#1b1a17] text-white shadow-[inset_0_-1px_0_rgb(255_255_255/0.08)]"
    >
      <div className="mx-auto w-full max-w-screen-2xl py-2 sm:px-8">
        <div
          ref={row}
          className="flex [scrollbar-width:none] items-center gap-x-5 gap-y-2 overflow-x-auto max-md:[mask-image:linear-gradient(to_right,black_85%,transparent)] max-sm:px-4 md:flex-wrap [&::-webkit-scrollbar]:hidden"
        >
          <p className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-white/55">
            <FlaskConical aria-hidden className="size-3.5" />
            Prototype
          </p>
          {groups.map((group) => (
            <div
              key={group.id}
              role="radiogroup"
              aria-label={group.label.replace(/:$/, "")}
              className="flex shrink-0 items-center gap-1"
            >
              <span className="me-1.5 text-xs whitespace-nowrap text-white/50">
                {group.label}
              </span>
              {options
                .filter((option) => option.group === group.id)
                .map((option) => {
                  const selected = option.id === active?.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      title={
                        option.date
                          ? `${option.date}: ${option.description}`
                          : option.description
                      }
                      onClick={() => select(option.id)}
                      className={cn(
                        "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 text-xs whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue",
                        selected
                          ? "bg-white font-semibold text-[#1b1a17] shadow-sm"
                          : "text-white/80 ring-1 ring-white/15 ring-inset hover:bg-white/10 hover:text-white",
                      )}
                    >
                      {option.label}
                      {option.date && (
                        <span
                          className={cn(
                            "font-normal max-xl:hidden",
                            selected ? "text-[#1b1a17]/55" : "text-white/45",
                          )}
                        >
                          {option.date}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          ))}
          {children}
          <SiteSwitches params={switches} />
          <SourcesToggle className="ms-auto inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full px-3 text-xs whitespace-nowrap text-white/80 ring-1 ring-white/15 ring-inset hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:text-[#1b1a17]" />
        </div>
        {/* The description of the chosen view: in each pill's tooltip, and
            announced here when the view changes. */}
        {active && (
          <p className="sr-only" aria-live="polite">
            {active.label}. {active.description}
          </p>
        )}
      </div>
    </section>
  );
}

/** A dark band above the site header: tooling, not part of the page.
 * Extended profile only. */
export function PrototypeBar(props: BarProps) {
  if (!SHOW_VERSIONS) return null;
  const fallback = props.options.find(
    (option) => option.id === props.defaultId,
  );
  return (
    <Suspense
      fallback={<BarView {...props} active={fallback} select={() => {}} />}
    >
      <LiveBar {...props} />
    </Suspense>
  );
}
