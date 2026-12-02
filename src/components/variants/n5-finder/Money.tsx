"use client";

import type { ReactElement } from "react";
import { ArrowUpRight } from "lucide-react";
import { ExternalLink } from "@un-eosg/ui/components/external-link";
import { FinancialTooltip } from "@un-eosg/ui/components/financial-tooltip";
import { Tooltip } from "@un-eosg/ui/components/tooltip";
import { fundingSources } from "@un-eosg/ui/funding-sources";
import {
  formatMoney,
  formatMoneyOn,
  MoneyFigure,
  moneyWords,
  noMoneyPhrase,
  officeRestLabel,
  type Money,
} from "../shared/money";
import {
  mandateLink,
  type LinkedMoney,
  type Mandates,
  type OfficeMoneyIndex,
  type SectionIndex,
} from "./model";
import styles from "./finder.module.css";

const year = 2025;
const sentenceCase = (text: string) => text[0].toUpperCase() + text.slice(1);

/** The funding sources of a Money, with the colours of Open UN. Swiss
 * francs belong to the voluntary part and stay in francs. */
function sources(money: Money) {
  return [
    {
      key: "regular_budget" as const,
      value: money.regular,
      text: formatMoney(money.regular),
    },
    {
      key: "other_assessed" as const,
      value: money.otherAssessed,
      text: formatMoney(money.otherAssessed),
    },
    {
      key: "extrabudgetary" as const,
      // At par only for the bar length.
      value: money.voluntary + money.chf,
      text: formatMoney(money.voluntary, money.chf),
    },
  ];
}

/** The expenditure tooltip of Open UN around a trigger. */
export function MoneyTooltip({
  linked,
  title,
  children,
}: {
  linked: LinkedMoney;
  title?: string;
  children: ReactElement;
}) {
  const { money } = linked;
  return (
    <Tooltip
      interactive
      width={400}
      content={
        <div className="space-y-3">
          <FinancialTooltip
            title={title ?? linked.destination}
            context={`${year} expenditure, all funding sources`}
            total={{ label: "Expenditure", value: formatMoneyOn(money)! }}
            rows={sources(money)
              .filter((part) => part.value > 0)
              .map((part) => ({
                label: fundingSources[part.key].label,
                value: part.text,
                color: fundingSources[part.key].color,
              }))}
          />
          <ExternalLink
            href={linked.href}
            className="inline-block rounded-sm text-un-blue-text underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            View details on Open UN
          </ExternalLink>
        </div>
      }
    >
      {children}
    </Tooltip>
  );
}

/** Thin bar of the funding sources of one amount. Decorative: the tooltip
 * has the numbers. */
export function SourceBar({ money }: { money: Money }) {
  const parts = sources(money).filter((part) => part.value > 0);
  if (!parts.length) return null;
  return (
    <span className={styles.sourceBar} aria-hidden>
      {parts.map((part) => (
        <span
          key={part.key}
          style={{
            flexGrow: part.value,
            background: fundingSources[part.key].color,
          }}
        />
      ))}
    </span>
  );
}

export function SourceLegend() {
  return (
    <span className={styles.sourceLegend}>
      {(["regular_budget", "other_assessed", "extrabudgetary"] as const).map(
        (key) => (
          <span key={key}>
            <i style={{ background: fundingSources[key].color }} aria-hidden />
            {key === "extrabudgetary"
              ? "Voluntary (extrabudgetary)"
              : fundingSources[key].label}
          </span>
        ),
      )}
    </span>
  );
}

/** A money figure as a link to Open UN with the expenditure tooltip. */
function LinkedFigure({ linked, note }: { linked: LinkedMoney; note: string }) {
  const text = formatMoneyOn(linked.money)!;
  return (
    <MoneyTooltip linked={linked}>
      <ExternalLink
        href={linked.href}
        aria-label={`${text} ${note}. Open UN: ${linked.destination}.`}
        className={styles.fundingLink}
      >
        <MoneyFigure money={linked.money} className={styles.fundingAmount} />
        <SourceBar money={linked.money} />
        <span className={styles.fundingNote}>
          {note}
          <ArrowUpRight aria-hidden />
        </span>
      </ExternalLink>
    </MoneyTooltip>
  );
}

/** Money and mandates of one programme. A programme without money of its
 * own shows its office's spending, reported for the office as a whole.
 * Never used for a single result. */
export function ProgrammeFunding({
  money,
  office,
  section,
  mandates,
}: {
  money: LinkedMoney | null;
  office?: OfficeMoneyIndex;
  section?: SectionIndex;
  mandates?: Mandates;
}) {
  const link = mandates ? mandateLink(mandates) : null;
  return (
    <div className={styles.funding}>
      {money ? (
        money.money.usd + money.money.chf === 0 ? (
          <span className={styles.fundingMuted}>
            {sentenceCase(noMoneyPhrase.none)}
          </span>
        ) : (
          <LinkedFigure linked={money} note={moneyWords("all", year)} />
        )
      ) : office?.line ? (
        <LinkedFigure
          linked={office.line}
          note={`${moneyWords("all", year)} · ${office.label}: ${noMoneyPhrase.officeOnly}`}
        />
      ) : section ? (
        <LinkedFigure
          linked={section.money}
          note={`${moneyWords("all", year)} · ${section.label}, ${section.name}: ${noMoneyPhrase.sectionOnly}`}
        />
      ) : (
        <span className={styles.fundingMuted}>
          {sentenceCase(noMoneyPhrase.none)}
        </span>
      )}
      {link && <MandateLink mandates={link} />}
    </div>
  );
}

export { officeRestLabel };

export function MandateLink({
  mandates,
  compact = false,
}: {
  mandates: NonNullable<ReturnType<typeof mandateLink>>;
  compact?: boolean;
}) {
  const word =
    mandates.count === null
      ? "Mandates (not counted)"
      : mandates.count === 1
        ? "mandate"
        : "mandates";
  if (compact)
    return mandates.count === null ? (
      // Not counted: a quiet dash that still links to the mandates.
      <ExternalLink
        href={mandates.href}
        className={styles.tableLinkQuiet}
        aria-label="Mandates (not counted)"
        title="Mandates (not counted)"
      >
        —
      </ExternalLink>
    ) : (
      <ExternalLink href={mandates.href} className={styles.tableLink}>
        {`${mandates.count.toLocaleString("en")} ${word}`}
        <ArrowUpRight aria-hidden />
      </ExternalLink>
    );
  return (
    <ExternalLink href={mandates.href} className={styles.fundingLink}>
      {mandates.count !== null && (
        <span className={styles.fundingAmount}>
          {mandates.count.toLocaleString("en")}
        </span>
      )}
      <span className={styles.fundingNote}>
        {word}
        <ArrowUpRight aria-hidden />
      </span>
    </ExternalLink>
  );
}
