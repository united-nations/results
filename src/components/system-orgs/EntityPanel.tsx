"use client";

/* eslint-disable @next/next/no-img-element -- Official goal artwork. */
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Landmark } from "lucide-react";
import { FacetLink, Facets, SidePanel } from "@/components/look";
import { Src, srcAttrs } from "@/components/look/SourceOverlay";
import {
  mandatesSystemDirectoryUrl,
  openOrganizationUrl,
} from "@/lib/sister-sites";
import {
  moneyScope,
  separateOrganizationsNote,
} from "@/components/variants/shared/money";
import { withBasePath } from "@/lib/paths";
import {
  alsoSecretariatSection,
  categoryLabel,
  entityColor,
  entityTitle,
  functionSplit,
  goalColors,
  goalShortNames,
  goalSplit,
  money,
  openUnPage,
  percent,
  plainName,
  secretariatLinks,
  secretariatScopeNote,
  snapshot,
  toneStyle,
  total,
  year,
  type Entity,
} from "./model";
import { documentLinks, EntityLogo } from "./EntityCard";
import styles from "./orgs.module.css";

/** 640px side panel of one organization (the site's SidePanel): who it
 * is, what it spent in 2025 (CEB), on which goals and functions, and its
 * plan documents or this site's Secretariat pages. */
export function EntityPanel({
  entity,
  secretariatTotal,
  onOpenChange,
}: {
  entity: Entity | null;
  /** All Secretariat spending on the Secretariat pages, formatted. */
  secretariatTotal: string;
  onOpenChange: (open: boolean) => void;
}) {
  /* Keep the last organization rendered while the panel closes. */
  const [last, setLast] = useState(entity);
  if (entity && entity !== last) setLast(entity);
  const shown = entity ?? last;
  if (!shown) return null;
  return (
    <SidePanel
      open={entity !== null}
      onOpenChange={onOpenChange}
      color={entityColor(shown)}
      eyebrow={
        <Src kind="data" from={`${ENTITIES} → entities[].category`}>
          {categoryLabel(shown.category)}
        </Src>
      }
      title={
        <Src
          kind="data"
          from={`${ENTITIES} → entities[].code, name`}
          note="Display names: entityTitle/plainName in system-orgs/model.ts."
        >
          <PanelTitle entity={shown} />
        </Src>
      }
      meta={
        officialName(shown) && (
          <Src kind="data" from={`${ENTITIES} → entities[].name`}>
            {officialName(shown)}
          </Src>
        )
      }
      style={toneStyle(entityColor(shown))}
    >
      <PanelBody entity={shown} secretariatTotal={secretariatTotal} />
    </SidePanel>
  );
}

const ENTITIES = "data/system-entities.json";
const PANEL = "system-orgs/EntityPanel.tsx (repo copy)";

function PanelTitle({ entity }: { entity: Entity }) {
  const name = plainName(entity);
  return (
    <>
      {entityTitle(entity)}
      {name !== entityTitle(entity) && (
        <span className={styles.panelPlain}>{name}</span>
      )}
    </>
  );
}

/** The official name, when it says more than the plain name. */
function officialName(entity: Entity) {
  const short = entity.name
    .replace(/^United Nations\b/, "UN")
    .replace(/'/g, "’");
  return short !== plainName(entity) && entity.name !== entity.code
    ? entity.name
    : undefined;
}

function PanelBody({
  entity,
  secretariatTotal,
}: {
  entity: Entity;
  secretariatTotal: string;
}) {
  const goals = goalSplit(entity);
  const goalSum = goals.reduce((sum, item) => sum + item.amount, 0);
  const maxGoal = goals[0]?.amount ?? 0;
  const functions = functionSplit(entity);
  const functionSum = functions.reduce((sum, item) => sum + item.amount, 0);
  const docs = documentLinks(entity);
  const internal = secretariatLinks[entity.code] ?? [];
  return (
    <div className={styles.panelStack}>
      <div className={styles.panelStats}>
        <EntityLogo entity={entity} size="lg" logo />
        <div>
          <span
            className={styles.panelBig}
            {...srcAttrs(
              "data",
              `${ENTITIES} → entities[].spending`,
              "CEB expenditure via Open UN (scripts/prepare-system-entities.mjs).",
            )}
          >
            {money(entity.spending)}
          </span>
          <span className={styles.panelBigLabel} {...srcAttrs("repo", PANEL)}>
            {year} expenditure
          </span>
        </div>
        <div>
          <span
            className={styles.panelBig}
            {...srcAttrs(
              "data",
              `${ENTITIES} → entities[].spending / totalSpending`,
              "Share computed in the browser from one dataset.",
            )}
          >
            {percent(entity.spending / total)}
          </span>
          <span className={styles.panelBigLabel} {...srcAttrs("repo", PANEL)}>
            of the UN system
          </span>
        </div>
      </div>
      <p
        className={styles.panelScope}
        {...srcAttrs(
          "repo",
          "system-orgs/model.ts moneyScope, secretariatScopeNote",
        )}
      >
        {moneyScope.ceb}, {year}.
        {entity.code === "UN Secretariat" &&
          ` ${secretariatScopeNote(secretariatTotal)}`}
        {alsoSecretariatSection.has(entity.code) &&
          ` ${separateOrganizationsNote}`}
      </p>

      {entity.description && (
        <p
          className={styles.panelLead}
          {...srcAttrs(
            "data",
            `${ENTITIES} → entities[].description`,
            "Description from the UN System Chart (systemchart.un.org).",
          )}
        >
          {entity.description}
        </p>
      )}

      <section aria-labelledby="panel-docs">
        <h3
          id="panel-docs"
          className={styles.panelHeading}
          {...srcAttrs("repo", PANEL)}
        >
          Plans and results
        </h3>
        {internal.length > 0 && (
          <ul className={`${styles.docList} mb-2.5`}>
            {internal.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={styles.docCard}>
                  <span className={styles.docIcon}>
                    <Landmark aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={styles.docTitle}
                      {...srcAttrs(
                        link.label === "Full programme page" ? "agent" : "repo",
                        "system-orgs/model.ts secretariatLinks",
                      )}
                    >
                      {link.label}
                    </span>
                    <span
                      className={styles.docHost}
                      {...srcAttrs("repo", PANEL)}
                    >
                      On this site
                    </span>
                  </span>
                  <ArrowRight aria-hidden className={styles.docGo} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {docs.length ? (
          <ul className={styles.docList}>
            {docs.map((doc) => (
              <li key={doc.label}>
                <a
                  href={doc.href}
                  target="_blank"
                  rel="noreferrer"
                  className={styles.docCard}
                >
                  <span className={styles.docIcon}>
                    <doc.icon aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={styles.docTitle}>{doc.label}</span>
                    <span className={styles.docHost}>
                      {new URL(doc.href).hostname.replace(/^www\./, "")}
                    </span>
                  </span>
                  <ArrowUpRight aria-hidden className={styles.docGo} />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        ) : internal.length ? null : (
          <p className={styles.panelNote}>
            No strategic plan or results framework is linked for {entity.code}{" "}
            yet.
          </p>
        )}
      </section>

      {goals.length > 0 && (
        <section aria-labelledby="panel-goals">
          <h3
            id="panel-goals"
            className={styles.panelHeading}
            {...srcAttrs("repo", PANEL)}
          >
            Spending by goal, {year}
          </h3>
          <ul className={styles.goalRows}>
            {goals.map(({ goal, amount }) => (
              <li key={goal.number} style={toneStyle(goalColors[goal.number])}>
                {goal.icon ? (
                  <img
                    src={withBasePath(goal.icon)}
                    alt=""
                    width={40}
                    height={40}
                    loading="lazy"
                    className={styles.goalIcon}
                  />
                ) : (
                  <span aria-hidden className={styles.goalIconBlank}>
                    –
                  </span>
                )}
                <span
                  className={styles.goalRowName}
                  {...srcAttrs("repo", "system-orgs/model.ts goalShortNames")}
                >
                  {goal.number ? `${goal.number} · ` : ""}
                  {goalShortNames[goal.number]}
                </span>
                <span
                  className={styles.goalRowFigures}
                  {...srcAttrs(
                    "data",
                    `${ENTITIES} → entities[].sdgSpending`,
                    "Percent computed in the browser from the same organization's goal split.",
                  )}
                >
                  {money(amount)}
                  <span>{Math.round((amount / goalSum) * 100) || "<1"}%</span>
                </span>
                <span aria-hidden className={styles.goalRowTrack}>
                  <span style={{ width: `${(amount / maxGoal) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {functions.length > 0 && (
        <section aria-labelledby="panel-functions">
          <h3
            id="panel-functions"
            className={styles.panelHeading}
            {...srcAttrs("repo", PANEL)}
          >
            Spending by function, {year}
          </h3>
          <span aria-hidden className={styles.functionBar}>
            {functions.map(({ item, look, amount }) => (
              <span
                key={item.key}
                style={{
                  flexGrow: amount / functionSum,
                  background: look?.color,
                }}
              />
            ))}
          </span>
          <ul className={styles.functionLegend}>
            {functions.map(({ item, look, amount }) => (
              <li key={item.key}>
                <span
                  aria-hidden
                  className={styles.legendDot}
                  style={{ background: look?.color }}
                />
                <span
                  className="flex-1"
                  {...srcAttrs(
                    "data",
                    "data/system-entity-functions-2025.json → functions[].label",
                  )}
                >
                  {item.label}
                </span>
                <span
                  className="tabular-nums"
                  {...srcAttrs(
                    "data",
                    "data/system-entity-functions-2025.json",
                    "Percent computed in the browser from the same organization's function split.",
                  )}
                >
                  {money(amount)} ·{" "}
                  {Math.round((amount / functionSum) * 100) || "<1"}%
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div
        className="mt-8"
        {...srcAttrs(
          "repo",
          "look/Facets.tsx, look/sites.ts, lib/sister-sites.ts (commit ef3175a)",
        )}
      >
        <Facets
          id="panel-sites"
          facets={{
            mandates: (
              <FacetLink href={mandatesSystemDirectoryUrl}>
                UN System directory
              </FacetLink>
            ),
            open: (
              <FacetLink href={openOrganizationUrl(entity.code, year)}>
                Revenue, expenditure and staff
              </FacetLink>
            ),
          }}
        />
      </div>

      <p className={styles.panelSource} {...srcAttrs("repo", PANEL)}>
        Expenditure: {moneyScope.ceb}, published by{" "}
        <a href={openUnPage} target="_blank" rel="noreferrer">
          Open UN
        </a>{" "}
        (
        <a href={snapshot.source} target="_blank" rel="noreferrer">
          data
        </a>
        ). Description and logo:{" "}
        <a href="https://systemchart.un.org" target="_blank" rel="noreferrer">
          UN System Chart
        </a>
        .
      </p>
    </div>
  );
}
