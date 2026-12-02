"use client";

import { ArrowUpRight, FileText } from "lucide-react";
import { usePublicJson } from "@/hooks/usePublicJson";

const overviewURL =
  "https://unsdg.un.org/resources/unct-key-documents?f%5B0%5D=country_document_type_api:Eval&page=0";

type EvaluationIndex = {
  countries: Record<
    string,
    { current: EvaluationReport[]; previous: EvaluationReport[] }
  >;
};

type EvaluationReport = {
  title: string;
  url: string;
  period: string;
  publicationDate?: string;
};

function Report({
  report,
  current,
}: {
  report: EvaluationReport;
  current: boolean;
}) {
  return (
    <li>
      <a
        href={report.url}
        target="_blank"
        rel="noreferrer"
        className="group flex h-full items-start gap-4 rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgb(0_0_0/0.06),0_4px_14px_rgb(0_0_0/0.05)] transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgb(0_0_0/0.06),0_12px_28px_rgb(0_0_0/0.1)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      >
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#e6f3fa] text-un-blue-text"
        >
          <FileText className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold tracking-wider text-muted-foreground uppercase">
            {current ? "Current plan" : "Earlier plan"} · {report.period}
          </span>
          <span className="mt-1 block leading-snug font-semibold text-foreground group-hover:text-un-blue-text">
            {report.title}
          </span>
          {report.publicationDate && (
            <span className="mt-1 block text-sm text-muted-foreground">
              Published {report.publicationDate}
            </span>
          )}
        </span>
        <ArrowUpRight
          aria-hidden="true"
          className="size-5 shrink-0 text-muted-foreground group-hover:text-un-blue-text"
        />
        <span className="sr-only">(PDF, opens in a new tab)</span>
      </a>
    </li>
  );
}

/** Independent evaluations of a country's frameworks, current plan first. */
export function UninfoEvaluationLinks({
  countryCode,
  currentPeriod,
}: {
  countryCode: string;
  currentPeriod: string;
}) {
  const { data, failed } = usePublicJson<EvaluationIndex>(
    "/data/uninfo/evaluations.json",
  );
  const current = data?.countries[countryCode]?.current ?? [];
  const previous = data?.countries[countryCode]?.previous ?? [];
  const reports = [
    ...current.map((report) => ({ report, current: true })),
    ...previous.map((report) => ({ report, current: false })),
  ];
  return (
    <section aria-labelledby="evaluations-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3
            id="evaluations-title"
            className="text-[1.5rem] leading-tight font-bold tracking-tight sm:text-[1.75rem]"
          >
            Independent evaluations
          </h3>
          <p className="mt-1 text-muted-foreground">
            What outside evaluators found about the plans.
          </p>
        </div>
        <a
          href={overviewURL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-full text-sm font-semibold text-un-blue-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-un-blue"
        >
          All country-team evaluations
          <ArrowUpRight aria-hidden="true" className="size-4" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      </div>
      {data ? (
        reports.length ? (
          <ul className="mt-5 grid gap-4 md:grid-cols-2">
            {reports.map(({ report, current: isCurrent }) => (
              <Report key={report.url} report={report} current={isCurrent} />
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-2xl border border-dashed border-[#d9d3c7] p-5 text-muted-foreground">
            No verified evaluation report is linked yet for this country,
            including for the current plan ({currentPeriod}).
          </p>
        )
      ) : (
        <p
          role={failed ? "alert" : "status"}
          className="mt-5 text-sm text-muted-foreground"
        >
          {failed
            ? "Evaluation links could not be loaded. Use the link to all evaluations."
            : "Loading evaluations…"}
        </p>
      )}
    </section>
  );
}
