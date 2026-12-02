"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { areaColor } from "@/components/look";
import { ChoiceList } from "@/components/variants/shared/sentence/ChoiceList";
import {
  PopoverHeading,
  SentencePopover,
} from "@/components/variants/shared/sentence/SentencePopover";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { formatDisplay } from "../shared/kit";
import type { Office, OutputType } from "./model";
import type { Selection } from "./Panels";

const percent = (rate: number) => `${Math.round(rate * 100)}%`;

/** The matrix on narrow screens: one output type at a time, offices ranked
 * by it, each bar in the office's area colour (share of plan: status
 * colours, with a tick at 100 %). */
export function Ranking({
  types,
  offices,
  mode,
  context,
  onSelect,
}: {
  types: OutputType[];
  offices: Office[];
  mode: "volume" | "rate";
  context: SecretariatContext;
  onSelect: (selection: Selection) => void;
}) {
  const [key, setKey] = useState(types[0]?.key ?? "");
  const [open, setOpen] = useState(false);
  const type = types.find((entry) => entry.key === key) ?? types[0];
  if (!type) return null;
  const rows = offices
    .flatMap((office) => {
      const cell = office.cells.get(type.key);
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
        label="Output type"
        trigger={
          <button
            type="button"
            className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-un-black/12 bg-white px-4 py-2 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
          >
            <span className="min-w-0">
              <span className="block text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Output type
              </span>
              <span className="block text-[17px] leading-snug font-semibold">
                {type.name}
                {type.showUnit && (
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
        <PopoverHeading>Output type</PopoverHeading>
        <ChoiceList
          name="Output type"
          searchable
          selected={type.key}
          options={types.map((entry) => ({
            value: entry.key,
            label: entry.name,
            secondary: entry.showUnit ? entry.unit : undefined,
            count: entry.offices,
          }))}
          onSelect={(value) => {
            if (value) setKey(value);
            setOpen(false);
          }}
        />
      </SentencePopover>
      <p className="text-[13px] text-muted-foreground">
        {mode === "rate"
          ? "Share of the 2025 plan delivered, over outputs that report both. The tick marks 100 %."
          : `${type.unit} delivered in 2025, by office.`}
      </p>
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
                  onSelect({ kind: "cell", office: office.id, type: type.key })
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
                        few outputs compared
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
