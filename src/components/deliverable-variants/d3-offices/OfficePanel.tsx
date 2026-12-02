"use client";

import { areaShortName } from "@/components/look";
import type { SecretariatBudget } from "@/lib/secretariat-budget";
import type { SecretariatContext } from "@/lib/secretariat-context";
import { DeliverablePanel } from "../shared/kit";
import { OfficeBody } from "../shared/OfficeBody";
import type { Office } from "./offices";

export function OfficePanel({
  office,
  onClose,
  budget,
  context,
}: {
  office: Office | null;
  onClose: () => void;
  budget: SecretariatBudget;
  context: SecretariatContext;
}) {
  return (
    <DeliverablePanel
      open={office !== null}
      onOpenChange={(open) => !open && onClose()}
      priority={office?.priority}
      context={context}
      eyebrow={
        office &&
        (office.isOffice
          ? [office.code, areaShortName(office.priority, context)]
              .filter(Boolean)
              .join(" · ")
          : "Other work · budget line")
      }
      title={office?.shortName}
      meta={office && office.name !== office.shortName && office.name}
    >
      {office && (
        <OfficeBody
          key={office.id}
          rows={office.records}
          context={context}
          budget={budget}
        />
      )}
    </DeliverablePanel>
  );
}
