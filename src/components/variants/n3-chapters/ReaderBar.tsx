"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { Check, ChevronDown } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@un-eosg/ui/components/selector-popover";
import { SearchInput } from "@un-eosg/ui/components/search-input";
import { typography } from "@un-eosg/ui/typography";
import {
  beneficiaryLabel,
  type BeneficiaryCount,
  type Chapter,
} from "./chapters";
import type { ReaderFilter, StructuredQuery } from "./search";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function ForWhom({
  value,
  options,
  onChange,
}: {
  value: string | null;
  options: BeneficiaryCount[];
  onChange: (value: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const choose = (next: string | null) => {
    onChange(next);
    setOpen(false);
  };
  const item = (option: string | null, label: string, count?: number) => {
    const selected = option === value;
    return (
      <li key={option ?? "anyone"}>
        <button
          type="button"
          role="menuitemradio"
          aria-checked={selected}
          onClick={() => choose(option)}
          className={`${typography.body} flex w-full items-baseline gap-2 rounded-sm px-2 py-1.5 text-start hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${selected ? "text-un-blue-text" : "text-foreground"}`}
        >
          <Check
            aria-hidden="true"
            className={`size-4 shrink-0 self-center ${selected ? "" : "invisible"}`}
          />
          <span className="min-w-0 flex-1">{label}</span>
          {count !== undefined && (
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {count}
            </span>
          )}
        </button>
      </li>
    );
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`${typography.body} inline-flex h-9 max-w-[45%] shrink-0 items-center gap-1 rounded-sm border-b border-border px-1 sm:max-w-72 ${value ? "text-un-blue-text" : "text-foreground"} hover:text-un-blue-text ${focusRing}`}
        >
          <span className="truncate">
            For {value ? beneficiaryLabel(value) : "anyone"}
          </span>
          <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={6}
        collisionPadding={8}
        className="w-[26rem] p-1"
      >
        <ul role="menu" aria-label="For whom">
          {item(null, "Anyone")}
          {options.map(({ value: option, count }) =>
            item(option, beneficiaryLabel(option), count),
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function ChapterLinks({
  chapters,
  current,
  onJump,
}: {
  chapters: Chapter[];
  current: string | null;
  onJump: (id: string) => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // Scroll only the list (narrow screens), never the page.
    const element = list.current;
    const item = element?.querySelector<HTMLElement>(
      `[data-target="${current}"]`,
    );
    if (!element || !item || element.scrollWidth <= element.clientWidth) return;
    const box = element.getBoundingClientRect();
    const target = item.getBoundingClientRect();
    if (target.left < box.left + 32)
      element.scrollBy({
        left: target.left - box.left - 32,
        behavior: "smooth",
      });
    else if (target.right > box.right - 32)
      element.scrollBy({
        left: target.right - box.right + 32,
        behavior: "smooth",
      });
  }, [current]);
  return (
    <nav aria-label="Chapters">
      <ul
        ref={list}
        className="flex [scrollbar-width:none] gap-x-4 overflow-x-auto lg:flex-wrap lg:overflow-visible"
      >
        {chapters.map((chapter) => {
          const active = chapter.id === current;
          return (
            <li key={chapter.id} className="flex shrink-0">
              <a
                href={`#${chapter.id}`}
                data-target={chapter.id}
                aria-current={active ? "location" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  onJump(chapter.id);
                }}
                className={`${typography.body} flex items-center border-b-2 py-1 whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
                  active
                    ? "border-un-blue text-un-blue-text"
                    : "border-transparent text-foreground hover:text-un-blue-text"
                }`}
              >
                {chapter.shortName}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Search, "for whom" and the chapter links: one bar that stays in view. */
export function ReaderBar({
  ref,
  chapters,
  current,
  onJump,
  filter,
  onFilter,
  beneficiaries,
  structured,
  active,
  total,
  areas,
}: {
  ref: Ref<HTMLDivElement>;
  chapters: Chapter[];
  current: string | null;
  onJump: (id: string) => void;
  filter: ReaderFilter;
  onFilter: (filter: ReaderFilter) => void;
  beneficiaries: BeneficiaryCount[];
  structured: StructuredQuery | null;
  active: boolean;
  total: number;
  areas: number;
}) {
  return (
    <div
      ref={ref}
      className="sticky z-30 -mx-4 border-b bg-background/95 px-4 pt-2 backdrop-blur-sm sm:mx-0 sm:px-0"
      style={{ top: "var(--site-header-height, 0px)" }}
    >
      <div role="search" className="flex items-center gap-3 sm:gap-6">
        <div className="min-w-0 flex-1">
          <SearchInput
            variant="border-bottom"
            aria-label="Search results and programmes"
            placeholder="Search results and programmes"
            value={filter.query}
            onChange={(event) =>
              onFilter({ ...filter, query: event.target.value })
            }
            showClear
            onClear={() => onFilter({ ...filter, query: "" })}
          />
        </div>
        <ForWhom
          value={filter.beneficiary}
          options={beneficiaries}
          onChange={(beneficiary) => onFilter({ ...filter, beneficiary })}
        />
      </div>
      {active && (
        <p
          role="status"
          className={`${typography.caption} mt-1.5 flex flex-wrap gap-x-1`}
        >
          {structured && (
            <span className="text-foreground">
              Showing {structured.labels.join(" or ")} ·
            </span>
          )}
          <span>
            {total} {total === 1 ? "result" : "results"} in {areas}{" "}
            {areas === 1 ? "area" : "areas"} ·
          </span>
          <button
            type="button"
            onClick={() => onFilter({ query: "", beneficiary: null })}
            className={`rounded-sm text-un-blue-text hover:underline hover:underline-offset-4 ${focusRing}`}
          >
            Clear
          </button>
        </p>
      )}
      <div className="mt-1">
        <ChapterLinks chapters={chapters} current={current} onJump={onJump} />
      </div>
    </div>
  );
}
