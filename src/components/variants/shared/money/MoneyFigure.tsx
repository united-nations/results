import { cn } from "@/lib/utils";
import { moneyParts } from "./format";
import type { Money, MoneyBasis } from "./money";

/** A money figure with Swiss francs as smaller secondary text (E5):
 * "$2.4B" big, "+ CHF 109.4M" small after it. Renders nothing for null. */
export function MoneyFigure({
  money,
  basis = "all",
  className,
  secondaryClassName,
}: {
  money: Money | null;
  basis?: MoneyBasis;
  className?: string;
  /** Default: 0.45em, normal weight, no wrap. */
  secondaryClassName?: string;
}) {
  const parts = moneyParts(money, basis);
  if (!parts) return null;
  return (
    <span className={className}>
      {parts.main}
      {parts.secondary && (
        <span
          className={cn(
            "ms-[0.3em] text-[0.45em] font-normal tracking-normal whitespace-nowrap",
            secondaryClassName,
          )}
        >
          {parts.secondary}
        </span>
      )}
    </span>
  );
}
