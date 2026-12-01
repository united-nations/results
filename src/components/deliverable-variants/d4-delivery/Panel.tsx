"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { typography } from "@un-eosg/ui/typography";
import { SidecarContent } from "@/components/SidecarContent";
import { formatQuantity, periods, reportingUnitName } from "../shared/data";
import { DotKey, DotPlot, LineRow, focusRing } from "./parts";
import {
  diffText,
  lineMain,
  statusLabel,
  unitText,
  type Line,
  type Mode,
} from "./lines";
import { OfficeSummary, type OfficeGroup } from "./office";

export type PanelState =
  | { kind: "line"; line: Line; from?: OfficeGroup }
  | { kind: "office"; group: OfficeGroup };

export function Panel({
  mode,
  state,
  onChange,
}: {
  mode: Mode;
  state: PanelState | null;
  onChange: (next: PanelState | null) => void;
}) {
  const close = () => onChange(null);
  return (
    <Dialog.Root
      open={state !== null}
      onOpenChange={(open) => !open && close()}
    >
      {state?.kind === "line" && (
        <SidecarContent
          title={state.line.item.title}
          eyebrow={state.line.office}
          closeLabel="Close"
          onClose={close}
          headerMetadata={
            state.from && (
              <button
                type="button"
                onClick={() => onChange({ kind: "office", group: state.from! })}
                className={`${typography.meta} ${focusRing} inline-flex cursor-pointer items-center gap-1 rounded-sm hover:text-foreground`}
              >
                <ChevronLeft aria-hidden="true" className="size-4" />
                All lines of {state.from.office}
              </button>
            )
          }
        >
          <LineDetails mode={mode} line={state.line} />
        </SidecarContent>
      )}
      {state?.kind === "office" && (
        <SidecarContent
          title={state.group.officeName}
          eyebrow={state.group.office}
          closeLabel="Close"
          onClose={close}
          headerMetadata={<OfficeSummary group={state.group} mode={mode} />}
        >
          <ul>
            {state.group.lines.map((line) => (
              <LineRow
                key={line.item.id}
                mode={mode}
                line={line}
                showOffice={false}
                onOpen={(next) =>
                  onChange({ kind: "line", line: next, from: state.group })
                }
              />
            ))}
          </ul>
        </SidecarContent>
      )}
    </Dialog.Root>
  );
}

function LineDetails({ mode, line }: { mode: Mode; line: Line }) {
  const { item } = line;
  const unit = unitText(item);
  const markers = [
    ...new Set(item.observations.map((entry) => entry.note).filter(Boolean)),
  ];
  const facts: [string, string][] = [
    [line.isOffice ? "Office" : "Budget unit", reportingUnitName(item)],
    ...(item.subprogramme
      ? ([["Subprogramme", item.subprogramme.name]] as [string, string][])
      : []),
    ["Output type", item.standardizedSubcategory ?? "No standard output type"],
    ["Category", `${item.categoryCode}. ${item.category}`],
    ["Unit", unit ?? "Not stated"],
  ];
  return (
    <>
      <section
        aria-label={mode === "delivery" ? "2025 delivery" : "2025 against 2027"}
        className="space-y-2"
      >
        <p className={typography.lead}>
          {lineMain(mode, line)}
          {mode === "delivery" ? " in 2025" : " (2025 actual → 2027 plan)"}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <DotPlot plan={line.plan} actual={line.actual} width={240} />
          <span className={`${typography.meta} tabular-nums`}>
            {line.diff === 0 || mode === "ahead"
              ? diffText(mode, line.diff)
              : `${diffText(mode, line.diff)} · ${statusLabel[line.status].toLowerCase()}`}
          </span>
        </div>
        <DotKey mode={mode} />
      </section>

      <section aria-labelledby="d4-observations">
        <h3 id="d4-observations" className={`${typography.tableHeader} mb-2`}>
          Figures
        </h3>
        <table className="w-full border-collapse">
          <tbody>
            {periods.map((period) => {
              const entry = item.observations.find(
                (o) => o.year === period.year && o.measure === period.measure,
              );
              const value = entry?.value ?? null;
              return (
                <tr key={period.key} className="border-b border-border">
                  <th
                    scope="row"
                    className={`${typography.meta} py-2 text-start font-normal`}
                  >
                    {period.label}
                  </th>
                  <td className={`${typography.numeric} py-2 text-end`}>
                    {value === null ? (
                      <span className="text-muted-foreground">
                        Not reported
                      </span>
                    ) : (
                      <>
                        {formatQuantity(value)}
                        {unit && (
                          <span className="text-muted-foreground"> {unit}</span>
                        )}
                      </>
                    )}
                    {entry?.note && (
                      <span className="text-muted-foreground">
                        {" "}
                        {entry.note}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {markers.length > 0 && (
          <p className={`${typography.caption} mt-2`}>
            {markers.join(", ")}: footnote
            {markers.length > 1 ? "s" : ""} in the source document.
          </p>
        )}
      </section>

      <section aria-labelledby="d4-facts">
        <h3 id="d4-facts" className={`${typography.tableHeader} mb-2`}>
          Line
        </h3>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2">
          {facts.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className={`${typography.meta} leading-relaxed`}>{term}</dt>
              <dd className={typography.body}>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="d4-source">
        <h3 id="d4-source" className={`${typography.tableHeader} mb-2`}>
          Source
        </h3>
        <p className={typography.body}>
          <ExternalLink
            href={item.source}
            className={`${focusRing} rounded-sm underline underline-offset-2`}
          >
            {item.symbol}
            {item.table ? ` · Table ${item.table}` : ""}
          </ExternalLink>
        </p>
        {item.attribution === "source-unit" && (
          <p className={`${typography.caption} mt-1`}>
            Shown under the budget unit as printed in the source.
          </p>
        )}
      </section>
    </>
  );
}
