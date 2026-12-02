import { formatMoney } from "./format";
import type { Money } from "./money";

const parts = [
  {
    key: "regular",
    label: "Regular budget",
    color: "var(--data-ink, #3b3936)",
  },
  {
    key: "otherAssessed",
    label: "Other assessed",
    color: "color-mix(in oklab, var(--data-ink, #3b3936) 55%, white)",
  },
  {
    key: "voluntary",
    label: "Voluntary",
    color: "var(--data-ink-soft, #8a857d)",
  },
] as const;

/** The funding split of a Money as a thin 3-part bar with a legend, in
 * neutral data ink (not UN blue). Swiss francs join "Voluntary" in the
 * legend as printed and size the bar at par. Nothing for null. */
export function MoneySplitBar({
  money,
  className,
}: {
  money: Money | null;
  className?: string;
}) {
  if (!money) return null;
  const value = (key: (typeof parts)[number]["key"]) =>
    key === "voluntary" ? money.voluntary + money.chf : money[key];
  const total = parts.reduce((sum, part) => sum + value(part.key), 0);
  if (total <= 0) return null;
  const shown = parts.filter((part) => value(part.key) > 0);
  return (
    <span className={className} style={{ display: "grid", gap: 6 }}>
      <span
        aria-hidden="true"
        style={{
          display: "flex",
          height: 6,
          gap: 2,
          overflow: "hidden",
          borderRadius: 999,
          maxWidth: 420,
        }}
      >
        {shown.map((part) => (
          <span
            key={part.key}
            style={{
              flex: `${value(part.key) / total} 1 0`,
              minWidth: 3,
              background: part.color,
            }}
          />
        ))}
      </span>
      <span
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "2px 14px",
          fontSize: 12,
          color: "#5c5c5c",
        }}
      >
        {shown.map((part) => (
          <span
            key={part.key}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <span
              aria-hidden="true"
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                background: part.color,
              }}
            />
            {part.label}{" "}
            {part.key === "voluntary"
              ? formatMoney(money.voluntary, money.chf)
              : formatMoney(money[part.key])}
          </span>
        ))}
      </span>
    </span>
  );
}
