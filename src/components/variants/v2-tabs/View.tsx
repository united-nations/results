"use client";

// "Lens tabs" stage of 17 Nov, restored from commit cdb8b01
// (src/components/SecretariatPage.tsx, src/app/page.tsx,
// src/app/beneficiaries/page.tsx and src/app/locations/page.tsx). The three
// sub-pages are now tabs inside this view.
import { useMemo, useRef, useState } from "react";
import { SecondaryHeader } from "@un-eosg/ui/components/secondary-header";
import type { VariantProps } from "../types";
import { BeneficiaryDirectory } from "./BeneficiaryDirectory";
import type { V2Data } from "./data";
import { PriorityDirectory } from "./PriorityDirectory";
import { ResultLocations } from "./ResultLocations";

const tabs = [
  { href: "#entities", label: "Entities and priority areas" },
  { href: "#beneficiaries", label: "Beneficiaries" },
  { href: "#locations", label: "Locations" },
];

export default function View({
  results,
  edition,
  context,
  data,
}: VariantProps) {
  const { directory, budgetHierarchy } = data as V2Data;
  const [active, setActive] = useState(tabs[0].href);
  const top = useRef<HTMLDivElement>(null);
  const entityOrder = useMemo(
    () => Object.keys(context.entities),
    [context.entities],
  );
  // The old stage showed only results with OICT beneficiary and location tags
  // in these two tabs. Untagged results have no location value.
  const taggedResults = useMemo(
    () => results.filter((result) => result.locations !== null),
    [results],
  );

  function select(href: string) {
    setActive(href);
    // The old tabs were separate pages that opened at the top. Bring the
    // start of the new tab into view when the tab bar is stuck.
    const anchor = top.current;
    if (anchor && anchor.getBoundingClientRect().top < 0) {
      anchor.scrollIntoView({ block: "start" });
    }
  }

  return (
    <div>
      <div ref={top} className="scroll-mt-[var(--site-header-height,49px)]" />
      <SecondaryHeader
        label="Browse Secretariat results"
        items={tabs}
        activeHref={active}
        containerClassName="px-0"
        className="top-[var(--site-header-height,49px)] min-[1408px]:top-[var(--site-header-height,49px)]"
        renderLink={({ href, children, ...props }) => (
          <button
            type="button"
            {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
            className={`${props.className ?? ""} cursor-pointer`}
            onClick={() => select(href)}
          >
            {children}
          </button>
        )}
      />
      {active === "#entities" && (
        <PriorityDirectory
          groups={directory}
          budgetHierarchy={budgetHierarchy}
          results={results}
          edition={edition}
        />
      )}
      {active === "#beneficiaries" && (
        <BeneficiaryDirectory
          results={results}
          taggedResults={taggedResults}
          entityOrder={entityOrder}
          edition={edition}
        />
      )}
      {active === "#locations" && (
        <ResultLocations
          taggedResults={taggedResults}
          entityOrder={entityOrder}
          edition={edition}
        />
      )}
    </div>
  );
}
