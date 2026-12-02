import { expect, type Page } from "@playwright/test";

/** Search the historical "current" results view for one title and wait for
 * its single card. The search is retried because text typed before the dev
 * page hydrates is lost. */
export async function searchSingleResult(page: Page, title: string) {
  const search = page.getByRole("combobox", { name: "Search all results" });
  const cards = page.locator("li[data-readable]");
  await expect(async () => {
    await search.fill(title);
    await search.press("Escape");
    await expect(cards).toHaveCount(1, { timeout: 2000 });
  }).toPass({ timeout: 20000 });
  return cards;
}

export async function openOictResult(page: Page) {
  await page.goto("/secretariat/results/?view=current");
  const cards = await searchSingleResult(
    page,
    "More reliable and stable connectivity for delegates and staff",
  );
  const trigger = cards.getByRole("button");
  await trigger.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  return trigger;
}
