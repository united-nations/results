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

/** One row of chapter links, fixed under the reader bar once the reader has
 * passed the chapter cards. Scrolls sideways when the names do not fit. */
export function ChapterNav({
  chapters,
  current,
  onJump,
  visible,
}: {
  chapters: Chapter[];
  current: string | null;
  onJump: (id: string) => void;
  visible: boolean;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });
  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const update = () => {
      const start = Math.abs(element.scrollLeft);
      setEdges({
        start: start > 1,
        end: start + element.clientWidth < element.scrollWidth - 1,
      });
    };
    update();
    element.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => {
      element.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);
  useEffect(() => {
    // Scroll only the list, never the page.
    const element = list.current;
    const item = element?.querySelector<HTMLElement>(
      `[data-target="${current}"]`,
    );
    if (!visible || !element || !item) return;
    const box = element.getBoundingClientRect();
    const target = item.getBoundingClientRect();
    const margin = 48;
    if (target.left < box.left + margin)
      element.scrollBy({
        left: target.left - box.left - margin,
        behavior: "smooth",
      });
    else if (target.right > box.right - margin)
      element.scrollBy({
        left: target.right - box.right + margin,
        behavior: "smooth",
      });
  }, [current, visible]);
  const mask = `linear-gradient(to right, ${edges.start ? "transparent" : "black"}, black 3rem, black calc(100% - 3rem), ${edges.end ? "transparent" : "black"})`;
  return (
    <nav
      aria-label="Chapters"
      aria-hidden={!visible}
      inert={!visible}
      className={`fixed inset-x-0 z-20 h-10 border-b bg-background transition duration-200 ${
        visible
          ? "translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-2 opacity-0"
      }`}
      style={{
        top: "calc(var(--site-header-height, 0px) + var(--reader-bar-height, 0px))",
      }}
    >
      <div className="mx-auto h-full max-w-6xl px-4 sm:px-8 lg:px-16">
        <ul
          ref={list}
          style={{ maskImage: mask, WebkitMaskImage: mask }}
          className="flex h-full [scrollbar-width:none] items-stretch gap-x-5 overflow-x-auto"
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
                  className={`${typography.body} flex items-center border-b-2 whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring ${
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
      </div>
    </nav>
  );
}

/** Search and "for whom": one bar that stays in view. */
export function ReaderBar({
  ref,
  filter,
  onFilter,
  beneficiaries,
  structured,
  active,
  total,
  areas,
}: {
  ref: Ref<HTMLDivElement>;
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
      className="sticky z-30 -mx-4 border-b bg-background px-4 pt-2 pb-2 sm:mx-0 sm:px-0"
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
    </div>
  );
}
