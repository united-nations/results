/* The filter options of the version "With peacekeeping" (client safe: no
 * peacekeeping data here; the server sends it, preview only). */
import type { ExplorerOption, ExplorerOptions } from "./result-explorer";

/** The two first levels of the budget filter (as the Mandate Registry):
 * the parts of the programme budget go under `part:pb`. */
export const programmeBudgetRoot = "part:pb";
export const peacekeepingBudgetRoot = "part:pk";

export function mergePeacekeepingOptions(
  options: ExplorerOptions,
  peacekeeping: { budget: ExplorerOption[]; locations: ExplorerOption[] },
): ExplorerOptions {
  const known = new Set(options.location.map((option) => option.value));
  const added = peacekeeping.locations.filter((o) => !known.has(o.value));
  // "Global coverage" first and "No location tags" last stay in place.
  const [first, ...rest] = options.location;
  const last = rest.pop()!;
  return {
    ...options,
    location: [
      first,
      ...[...rest, ...added].sort((a, b) => a.label.localeCompare(b.label)),
      last,
    ],
    budget: [
      { value: programmeBudgetRoot, label: "Programme budget" },
      ...options.budget.map((option) =>
        option.parent ? option : { ...option, parent: programmeBudgetRoot },
      ),
      ...peacekeeping.budget,
    ],
  };
}
