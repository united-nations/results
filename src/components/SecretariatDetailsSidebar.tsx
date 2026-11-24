"use client";

import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronRight } from "lucide-react";
import { Button } from "@un-eosg/ui/components/button";
import { BudgetOverviewSidebar } from "@/components/BudgetOverviewSidebar";
import { SidecarContent } from "@/components/SidecarContent";
import { secretariatActionBox } from "@/lib/secretariat-action-box";
import { SecretariatActionArrow } from "@/components/SecretariatActionArrow";
import type { SecretariatDisplayRecord } from "@/lib/secretariat-display";

type DetailsTarget = {
  entityId: string;
  subprogrammeId?: string;
  title: string;
};

export function secretariatDetailsTargets(
  results: SecretariatDisplayRecord[],
  includeSubprogrammes = true,
) {
  const targets = new Map<string, DetailsTarget>();
  for (const result of results) {
    const entity = result.reference.context.entity;
    const programme = includeSubprogrammes
      ? result.reference.context.subprogramme
      : undefined;
    targets.set(`${entity.id}:${programme?.id ?? "entity"}`, {
      entityId: entity.id,
      subprogrammeId: programme?.id,
      title: programme?.name ?? entity.name,
    });
  }
  return [...targets.values()];
}

export function SecretariatDetailsSidebar({
  title,
  targets,
}: {
  title: string;
  targets: DetailsTarget[];
}) {
  const [open, setOpen] = useState(false);
  if (!targets.length) return null;
  const trigger = (
    <Button
      variant="ghost"
      className={secretariatActionBox}
      aria-label={`Details: ${title}`}
    >
      <span className="min-w-0 flex-1 text-left">Details</span>
      <SecretariatActionArrow direction="right" />
    </Button>
  );
  if (targets.length === 1) {
    const target = targets[0];
    return <BudgetOverviewSidebar {...target} trigger={trigger} />;
  }
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <SidecarContent
        title={title}
        eyebrow="Programme budget overview"
        closeLabel="Close details"
        onClose={() => setOpen(false)}
      >
        <ul className="space-y-3">
          {targets.map((target) => (
            <li key={`${target.entityId}:${target.subprogrammeId ?? "entity"}`}>
              <BudgetOverviewSidebar
                {...target}
                trigger={
                  <Button
                    variant="outline"
                    className="h-auto w-full justify-between gap-3 px-4 py-3 text-left whitespace-normal"
                  >
                    {target.title}
                    <ChevronRight
                      className="size-4 shrink-0"
                      aria-hidden="true"
                    />
                  </Button>
                }
              />
            </li>
          ))}
        </ul>
      </SidecarContent>
    </Dialog.Root>
  );
}
