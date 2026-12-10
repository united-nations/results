import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@un-eosg/ui/components/data-table";
import { sentenceCase } from "@/components/BudgetTimeChart";
import { figureDisplayRows } from "@/lib/budget-time-series";
import type { BudgetResult } from "@/lib/programme-budget";

const number = new Intl.NumberFormat("en", { maximumSignificantDigits: 21 });

/** Keep source values readable when they cannot safely form a time chart. */
export function BudgetFigureTable({
  figure,
  label,
  reportedThrough,
}: {
  figure: BudgetResult["figures"][number];
  label: string;
  reportedThrough: number;
}) {
  return (
    <Table aria-label={`${label} data`}>
      <TableHeader>
        <TableRow>
          <TableHead className={sentenceCase}>Series</TableHead>
          <TableHead className={sentenceCase}>Category</TableHead>
          <TableHead numeric className={sentenceCase}>
            Value
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {figureDisplayRows(figure, reportedThrough).map((point, index) => (
          <TableRow key={index}>
            <TableCell>{point.series || "—"}</TableCell>
            <TableCell>{point.category || "Unlabelled"}</TableCell>
            <TableCell numeric>
              {point.value === null ? (
                // The budget prints no value here.
                <span title="No value in the budget">
                  {point.printed ?? "–"}
                </span>
              ) : (
                <>
                  {number.format(point.value)}
                  {point.percent ? "%" : ""}
                </>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
