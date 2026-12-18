/** Below both, an organization's CEB amount for a Goal does not list it
 * under that Goal (OR-07: UN-Habitat had USD 92 for SDG 7, "Clean
 * energy"; owner, 18 Dec 2026). Drops 18 of 363 organization–Goal pairs
 * of the 2025 data. */
export const goalFloor = { usd: 100_000, share: 0.005 } as const;

/** Whether an organization is listed under a Goal: a positive amount of at
 * least USD 100,000 or 0.5% of its amounts for all 17 Goals. */
export function contributesToGoal(
  sdgSpending: Partial<Record<string, number>>,
  goal: number,
) {
  const amount = sdgSpending[String(goal)] ?? 0;
  if (amount <= 0) return false;
  if (amount >= goalFloor.usd) return true;
  let total = 0;
  for (let other = 1; other <= 17; other += 1)
    total += Math.max(0, sdgSpending[String(other)] ?? 0);
  return amount / total >= goalFloor.share;
}
