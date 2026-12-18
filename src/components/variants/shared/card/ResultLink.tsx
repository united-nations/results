import { ArrowRight } from "lucide-react";
import { formatBudgetHeading } from "@/lib/budget-text";
import type { ExplorerResult } from "@/lib/result-explorer";
import { resultTitles } from "./describe";
import { Highlight } from "./Highlight";
import styles from "./card.module.css";

export function ResultLink({
  result,
  query,
  onOpen,
  note,
}: {
  result: ExplorerResult;
  query?: string | null;
  onOpen: (result: ExplorerResult) => void;
  note?: string | null;
}) {
  return (
    <button
      type="button"
      className={styles.relatedLink}
      onClick={() => onOpen(result)}
    >
      <span>
        <Highlight
          text={formatBudgetHeading(resultTitles(result).title)}
          query={query}
        />
        {note && (
          <span className="mt-1 block text-sm text-muted-foreground">
            {note}
          </span>
        )}
      </span>
      <ArrowRight aria-hidden size={24} />
    </button>
  );
}
