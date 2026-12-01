"use client";

import { groupEntities } from "@/lib/entity-presentation";
import { useState, type ReactElement } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "@un-eosg/ui/components/button";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { typography } from "@un-eosg/ui/typography";
import { BudgetOverviewSidebar } from "@/components/BudgetOverviewSidebar";
import {
  ContextCardContent,
  contextCardClassName,
} from "@/components/ContextCard";
import { usePublicJson } from "@/hooks/usePublicJson";
import { SidecarContent } from "@/components/SidecarContent";
import {
  useCurrentOverviewFocus,
  useOverviewFocus,
} from "@/components/OverviewFocus";
import {
  priorityAreaIntroduction,
  priorityAreaPhoto,
  priorityAreaReport,
} from "@/lib/priority-area-context";
import { PriorityAreaPhoto } from "@/components/PriorityAreaPhoto";

function PriorityEntities({ priority }: { priority: string }) {
  const { data, failed, retry } = usePublicJson<
    { id: string; name: string; priority: string | null }[]
  >("/data/priority-entities.json");
  const entities = data
    ?.filter((entity) => entity.priority === priority)
    .toSorted((a, b) => a.name.localeCompare(b.name));
  return (
    <section aria-label="Entities in this priority area" className="space-y-3">
      <h2 className={typography.sectionTitle}>Entities</h2>
      {!entities ? (
        <p role="status">
          {failed ? (
            <>
              Entities could not be loaded.{" "}
              <button type="button" className="underline" onClick={retry}>
                Try again
              </button>
            </>
          ) : (
            "Loading entities…"
          )}
        </p>
      ) : (
        <div className="space-y-6">
          {groupEntities(priority, entities).map((group) => (
            <section
              key={group.key}
              data-entity-cluster={group.key}
              className="space-y-3"
            >
              {group.label && (
                <h3 className={typography.sectionTitle}>{group.label}</h3>
              )}
              <ul className="grid gap-3 sm:grid-cols-2">
                {group.entities.map((entity) => (
                  <li
                    key={entity.id}
                    data-entity-id={entity.id}
                    className="flex min-w-0"
                  >
                    <BudgetOverviewSidebar
                      entityId={entity.id}
                      title={entity.name}
                      trigger={
                        <button type="button" className={contextCardClassName}>
                          <ContextCardContent
                            label="Entity"
                            title={entity.name}
                          />
                        </button>
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}

export function PriorityAreaSidebar({
  priority,
  disabled = false,
  trigger,
}: {
  priority: string;
  disabled?: boolean;
  trigger?: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const parentFocus = useCurrentOverviewFocus();
  const [focusGroup, setFocusGroup] = useState<string>();
  const introduction = priorityAreaIntroduction(priority);
  const photo = priorityAreaPhoto(priority);
  useOverviewFocus({ kind: "priority", priority, groupId: focusGroup }, open);
  if (!introduction) return null;
  const pages = [
    ...new Set(introduction.sections.map((section) => section.printedPage)),
  ].sort((a, b) => a - b);
  const pageLabel =
    pages.length === 1 ? `p. ${pages[0]}` : `pp. ${pages[0]}–${pages.at(-1)}`;
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (value) setFocusGroup(parentFocus?.groupId);
        setOpen(value);
      }}
    >
      <Dialog.Trigger asChild disabled={disabled}>
        {trigger ?? (
          <Button
            variant="link"
            size="sm"
            disabled={disabled}
            aria-label={`Learn more. ${priority}`}
            className="inline h-auto rounded-none p-0 text-sm leading-[inherit] font-normal text-foreground underline underline-offset-4"
          >
            Learn more.
          </Button>
        )}
      </Dialog.Trigger>
      <SidecarContent
        title={priority}
        eyebrow={`Priority area · Annual report ${priorityAreaReport.reportYear}`}
        closeLabel="Close priority area"
        onClose={() => setOpen(false)}
      >
        {photo && (
          <PriorityAreaPhoto
            photo={photo}
            aspect="aspect-[16/9]"
            sizes="(min-width: 1024px) 48rem, 100vw"
          />
        )}
        {introduction.sections.map((section) => (
          <section key={section.heading} className="space-y-3">
            <h2 className={typography.sectionTitle}>{section.heading}</h2>
            {section.paragraphs.map((paragraph, index) => (
              <p key={index} className={typography.prose}>
                {paragraph}
              </p>
            ))}
          </section>
        ))}
        <PriorityEntities priority={priority} />
        <footer aria-label="Sources" className="space-y-3 border-t pt-6">
          <h2 className={typography.subTitle}>Source</h2>
          <p className={typography.body}>{priorityAreaReport.reportTitle}</p>
          <ExternalLink
            href={`${priorityAreaReport.inspectedCopy}#page=${introduction.pdfPage}`}
            className={`${typography.body} inline-block underline underline-offset-4`}
          >
            View annual report {priorityAreaReport.reportYear}, {pageLabel}
          </ExternalLink>
        </footer>
      </SidecarContent>
    </Dialog.Root>
  );
}
