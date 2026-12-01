"use client";

import { Suspense, useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { typography } from "@un-eosg/ui/typography";
import { cn } from "@/lib/utils";
import { pageContainer } from "@/lib/site-config";

export type PrototypeOption = {
  id: string;
  group: string;
  label: string;
  date?: string;
  description: string;
};

export type PrototypeGroup = { id: string; label: string };

/** The `?view=` selection shared by the bar and the page content. */
export function useVariantSelection<T extends { id: string }>(
  options: readonly T[],
  defaultId: string,
) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const requested = params.get("view");
  const active =
    options.find((option) => option.id === requested) ??
    options.find((option) => option.id === defaultId)!;
  const select = useCallback(
    (id: string) => {
      const next = new URLSearchParams();
      if (id !== defaultId) next.set("view", id);
      const query = next.toString();
      router.replace(`${pathname}${query ? `?${query}` : ""}`, {
        scroll: false,
      });
    },
    [defaultId, pathname, router],
  );
  return { active, select };
}

const optionLabel = (option: PrototypeOption) =>
  option.date ? `${option.label} · ${option.date}` : option.label;

type BarProps = {
  options: readonly PrototypeOption[];
  groups: readonly PrototypeGroup[];
  defaultId: string;
};

function LiveBar(props: BarProps) {
  const { active, select } = useVariantSelection(
    props.options,
    props.defaultId,
  );
  return <BarView {...props} active={active} select={select} />;
}

function BarView({
  options,
  groups,
  active,
  select,
}: BarProps & {
  active: PrototypeOption;
  select: (id: string) => void;
}) {
  const groupRows = groups.map((group) => (
    <div
      key={group.id}
      role="radiogroup"
      aria-label={group.label}
      className="flex flex-wrap items-center gap-1"
    >
      <span
        className={cn(typography.caption, "w-28 shrink-0 text-background/70")}
      >
        {group.label}
      </span>
      {options
        .filter((option) => option.group === group.id)
        .map((option) => {
          const selected = option.id === active.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              title={option.description}
              onClick={() => select(option.id)}
              className={cn(
                typography.caption,
                "rounded-sm px-2.5 py-1 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-un-blue",
                selected
                  ? "bg-background font-medium text-foreground"
                  : "text-background/85 hover:bg-background/15 hover:text-background",
              )}
            >
              {optionLabel(option)}
            </button>
          );
        })}
    </div>
  ));
  return (
    <section
      aria-label="Prototype views"
      className="border-b-4 border-un-blue bg-foreground text-background"
    >
      <div
        className={cn(
          pageContainer,
          "grid gap-x-6 gap-y-1.5 py-3 md:grid-cols-[9rem_1fr]",
        )}
      >
        <p
          className={cn(
            typography.eyebrow,
            "pt-1 text-background/70 max-md:hidden",
          )}
        >
          Prototype views
        </p>
        <label className="flex items-center gap-3 md:hidden">
          <span
            className={cn(typography.eyebrow, "shrink-0 text-background/70")}
          >
            Prototype
          </span>
          <select
            value={active.id}
            onChange={(event) => select(event.target.value)}
            className={cn(
              typography.body,
              "h-9 min-w-0 flex-1 rounded-md border border-background/30 bg-foreground px-2 text-background focus-visible:outline-2 focus-visible:outline-un-blue",
            )}
          >
            {groups.map((group) => (
              <optgroup key={group.id} label={group.label}>
                {options
                  .filter((option) => option.group === group.id)
                  .map((option) => (
                    <option key={option.id} value={option.id}>
                      {optionLabel(option)}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="space-y-1 max-md:hidden">{groupRows}</div>
        <p
          className={cn(
            typography.caption,
            "text-background/75 max-md:line-clamp-2 md:col-start-2",
          )}
          aria-live="polite"
        >
          <span className="font-medium text-background">{active.label}.</span>{" "}
          {active.description}
        </p>
      </div>
    </section>
  );
}

/** A dark band above the site header: tooling, not part of the page. */
export function PrototypeBar(props: BarProps) {
  const fallback = props.options.find(
    (option) => option.id === props.defaultId,
  )!;
  return (
    <Suspense
      fallback={<BarView {...props} active={fallback} select={() => {}} />}
    >
      <LiveBar {...props} />
    </Suspense>
  );
}
