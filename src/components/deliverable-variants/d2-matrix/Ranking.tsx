"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { areaColor } from "@/components/look";
import { ChoiceList } from "@/components/variants/shared/sentence/ChoiceList";
import {
  PopoverHeading,
  SentencePopover,
} from "@/components/variants/shared/sentence/SentencePopover";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { capitalize, formatDisplay, plural } from "../shared/kit";
import { narrativeBody } from "../shared/data";
import {
  wordsColumn,
  type Category,
  type Office,
  type OutputType,
  type WordsType,
} from "./model";
import type { Selection } from "./Panels";

const percent = (rate: number) => `${Math.round(rate * 100)}%`;

/** A type with quantities (not one in words). */
const isCounted = (type: OutputType | WordsType): type is OutputType =>
  "total" in type;

/** The matrix on narrow screens: one type at a time. A counted type: the
 * entities ranked by it, each bar in the entity's area colour (share of
 * plan: status colours, with a tick at 100 %). A type in words: the
 * entities by name, each with the start of its text. */
export function Ranking({
  categories,
  focus,
  offices,
  query,
  clearSearch,
  mode,
  modeToggle,
  context,
  onSelect,
  onFocus,
}: {
  categories: Category[];
  /** The category of the page address: its first type shows first. The
   * choice of a type sets it (`onFocus`). */
  focus: Category | null;
  offices: Office[];
  /** The entity search, and the button that clears it. */
  query: string;
  clearSearch: ReactNode;
  mode: "volume" | "rate";
  /** "Delivered" or "Share of plan": shown for a counted type. */
  modeToggle: ReactNode;
  context: SecretariatContext;
  onSelect: (selection: Selection) => void;
  onFocus: (category: Category) => void;
}) {
  const types: (OutputType | WordsType)[] = categories.flatMap((category) => [
    ...category.counted,
    ...category.words,
  ]);
  const [key, setKey] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const chosen = types.find((entry) => entry.key === key);
  const current =
    chosen && (!focus || chosen.category === focus.code)
      ? chosen
      : (focus?.counted[0] ?? focus?.words[0] ?? types[0]);
  const type = isCounted(current) ? current : null;
  const rows = offices
    .flatMap((office) => {
      const cell = type && office.cells.get(type.key);
      return cell ? [{ office, cell }] : [];
    })
    .map((row) => ({
      ...row,
      value:
        mode === "rate"
          ? (row.cell.agg.rate ?? -1)
          : row.cell.agg.actualLines
            ? row.cell.agg.actual
            : -1,
    }))
    .sort((a, b) => b.value - a.value);
  const max =
    mode === "rate" ? 1.5 : Math.max(1, ...rows.map((row) => row.value));
  return (
    <div className="flex flex-col gap-4">
      <SentencePopover
        open={open}
        onOpenChange={setOpen}
        label="Type of deliverable"
        trigger={
          <button
            type="button"
            className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-un-black/12 bg-white px-4 py-2 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
          >
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-muted-foreground">
                Type of deliverable
              </span>
              <span className="block text-[17px] leading-snug font-semibold">
                {current.name}
                {type?.showUnit && (
                  <span className="font-normal text-muted-foreground">
                    {" "}
                    · {type.unit}
                  </span>
                )}
              </span>
            </span>
            <ChevronDown aria-hidden className="size-5 shrink-0 opacity-60" />
          </button>
        }
      >
        <PopoverHeading>Type of deliverable</PopoverHeading>
        <ChoiceList
          name="Type of deliverable"
          searchable
          selected={current.key}
          options={categories.flatMap((category) =>
            [...category.counted, ...category.words].map((entry, index) => ({
              value: entry.key,
              label: entry.name,
              secondary: isCounted(entry)
                ? entry.showUnit
                  ? entry.unit
                  : undefined
                : "in words",
              section: index ? undefined : category.title,
              count: entry.offices,
            })),
          )}
          onSelect={(value) => {
            const next = types.find((entry) => entry.key === value);
            if (next) {
              setKey(next.key);
              onFocus(
                categories.find((entry) => entry.code === next.category)!,
              );
            }
            setOpen(false);
          }}
        />
      </SentencePopover>
      <p className="text-[13px] text-muted-foreground">
        {!type
          ? "The work of 2025–2027 as the budget describes it, by entity."
          : mode === "rate"
            ? "Share of the 2025 plan delivered, over deliverables that report both. The tick marks 100 %."
            : `${type.unit} delivered in 2025, by entity.`}
      </p>
      {type && <div className="self-start">{modeToggle}</div>}
      {!offices.some((office) =>
        type ? office.cells.has(type.key) : office.words.has(current.key),
      ) && (
        <p className="border-y border-border py-6 text-[15px]">
          No entity matches “{query}” for {current.name}. {clearSearch}
        </p>
      )}
      {!type && (
        <WordsList
          type={current as WordsType}
          offices={offices}
          context={context}
          onSelect={onSelect}
        />
      )}
      <ul className="flex flex-col">
        {rows.map(({ office, cell, value }) => {
          const color =
            mode === "rate"
              ? value < 1
                ? "var(--status-below)"
                : "var(--status-above)"
              : areaColor(office.priority, context);
          return (
            <li key={office.id}>
              <button
                type="button"
                onClick={() =>
                  onSelect({
                    kind: "cell",
                    office: office.id,
                    type: current.key,
                  })
                }
                className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1.5 border-t border-un-black/8 py-3 text-start focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue"
              >
                <span className="min-w-0 text-[15px] leading-snug">
                  <b
                    className="font-semibold"
                    style={{
                      color: `color-mix(in oklab, ${areaColor(office.priority, context)} 78%, black)`,
                    }}
                  >
                    {office.label}
                  </b>
                  {office.office && office.shortName !== office.label && (
                    <span className="block text-[13px] text-muted-foreground">
                      {office.shortName}
                    </span>
                  )}
                </span>
                <span className="text-end text-[15px] font-semibold tabular-nums">
                  {value < 0
                    ? "–"
                    : mode === "rate"
                      ? percent(value)
                      : formatDisplay(value)}
                  {mode === "rate" &&
                    cell.agg.rate !== null &&
                    cell.agg.coverage < 0.5 && (
                      <span className="block text-[11px] font-normal text-muted-foreground">
                        few deliverables compared
                      </span>
                    )}
                </span>
                <span
                  aria-hidden
                  className="relative col-span-2 h-2 rounded-full bg-[var(--data-track,#e8e4dc)]"
                >
                  {value > 0 && (
                    <span
                      className="absolute inset-y-0 start-0 rounded-full"
                      style={{
                        width: `${Math.min(100, (100 * value) / max)}%`,
                        background: color,
                      }}
                    />
                  )}
                  {mode === "rate" && (
                    <span
                      className="absolute -top-1 -bottom-1 w-0.5 bg-foreground"
                      style={{ left: `${100 / 1.5}%` }}
                    />
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The entities that list a type in words, by name. */
function WordsList({
  type,
  offices,
  context,
  onSelect,
}: {
  type: WordsType;
  offices: Office[];
  context: SecretariatContext;
  onSelect: (selection: Selection) => void;
}) {
  const column = wordsColumn(offices, type.category, type.name, [type]);
  const rows = offices
    .filter((office) => office.words.has(type.key))
    .toSorted((a, b) => a.label.localeCompare(b.label));
  return (
    <ul className="flex flex-col">
      {rows.map((office) => {
        const texts = office.words.get(type.key)!;
        return (
          <li key={office.id}>
            <button
              type="button"
              onClick={() =>
                onSelect({ kind: "words", office: office.id, column })
              }
              className="block w-full border-t border-un-black/8 py-3 text-start text-[15px] leading-snug focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-un-blue"
            >
              <b
                className="font-semibold"
                style={{
                  color: `color-mix(in oklab, ${areaColor(office.priority, context)} 78%, black)`,
                }}
              >
                {office.label}
              </b>
              <span className="mt-0.5 line-clamp-3">
                {capitalize(narrativeBody(texts[0]))}
              </span>
              {texts.length > 1 && (
                <span className="text-[13px] text-muted-foreground">
                  +{plural(texts.length - 1, "more text")}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
