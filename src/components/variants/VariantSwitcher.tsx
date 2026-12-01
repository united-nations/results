"use client";

import { Suspense, useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SegmentedControl } from "@un-eosg/ui/components/segmented-control";
import { typography } from "@un-eosg/ui/typography";
import { defaultVariant, variants } from "./registry";
import type { VariantProps } from "./types";

type SwitcherProps = Omit<VariantProps, "data"> & {
  data: Record<string, unknown>;
};

function Switcher(props: SwitcherProps) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const requested = params.get("view");
  const active =
    variants.find((variant) => variant.id === requested) ??
    variants.find((variant) => variant.id === defaultVariant)!;
  const select = useCallback(
    (id: string) => {
      const next = new URLSearchParams(params);
      if (id === defaultVariant) next.delete("view");
      else next.set("view", id);
      const query = next.toString();
      router.replace(`${pathname}${query ? `?${query}` : ""}`, {
        scroll: false,
      });
    },
    [params, pathname, router],
  );
  const groups = [
    { id: "past", label: "Earlier versions" },
    { id: "new", label: "New concepts" },
  ] as const;
  const { Component } = active;
  return (
    <>
      <section
        aria-label="Prototype views"
        className="mb-8 rounded-md border border-dashed border-border bg-secondary/40 px-4 py-3"
      >
        <label className="flex items-center gap-3 md:hidden">
          <span className={`${typography.eyebrow} shrink-0`}>Prototype</span>
          <select
            value={active.id}
            onChange={(event) => select(event.target.value)}
            className={`${typography.body} h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-2 text-foreground focus-visible:outline-2 focus-visible:outline-ring`}
          >
            {groups.map((group) => (
              <optgroup key={group.id} label={group.label}>
                {variants
                  .filter((variant) => variant.group === group.id)
                  .map((variant) => (
                    <option key={variant.id} value={variant.id}>
                      {variant.date
                        ? `${variant.label} · ${variant.date}`
                        : variant.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <p className={`${typography.eyebrow} max-md:hidden`}>
          Prototype · choose a view
        </p>
        <div className="mt-2 grid gap-2 max-md:hidden md:grid-cols-[9rem_1fr] md:items-center">
          {groups.map((group) => (
            <div key={group.id} className="contents">
              <span className={`${typography.caption} md:pt-0`}>
                {group.label}
              </span>
              <div className="overflow-x-auto">
                <SegmentedControl
                  label={group.label}
                  value={active.group === group.id ? active.id : ""}
                  onValueChange={select}
                  options={variants
                    .filter((variant) => variant.group === group.id)
                    .map((variant) => ({
                      value: variant.id,
                      label: variant.date
                        ? `${variant.label} · ${variant.date}`
                        : variant.label,
                      description: variant.description,
                    }))}
                />
              </div>
            </div>
          ))}
        </div>
        <p
          className={`${typography.meta} mt-3 max-md:line-clamp-2`}
          aria-live="polite"
        >
          <span className="font-medium text-foreground">{active.label}.</span>{" "}
          {active.description}
        </p>
      </section>
      <Component {...props} data={props.data[active.id]} />
    </>
  );
}

export function VariantSwitcher(props: SwitcherProps) {
  return (
    <Suspense fallback={null}>
      <Switcher {...props} />
    </Suspense>
  );
}
