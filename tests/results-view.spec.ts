import { test, expect } from "@playwright/test";

// /secretariat/results has one view, Priority areas (owner, 10 Dec 2026).
// An old ?view= link shows it too; the bar has no view group; the page is
// white unless ?bg=tint.
for (const query of ["", "?view=n5-finder", "?view=n7-zoom", "?view=current"])
  test(`the Priority areas view shows at /secretariat/results/${query}`, async ({
    page,
  }) => {
    await page.goto(`/secretariat/results/${query}`);
    await expect(
      page.getByRole("navigation", { name: "Priority areas" }),
    ).toBeAttached();
    const bar = page.getByRole("region", {
      name: "Prototype",
      exact: true,
    });
    await expect(bar.getByRole("radiogroup")).toHaveCount(2);
    await expect(
      bar.getByRole("radiogroup", { name: "Background" }),
    ).toBeVisible();
    await expect(bar.getByRole("radiogroup", { name: "Panels" })).toBeVisible();
    await expect(
      bar.getByRole("radio", { name: "White", exact: true }),
    ).toHaveAttribute("aria-checked", "true");
  });

test("?bg=tint sets the tinted version before paint", async ({ page }) => {
  await page.goto("/secretariat/results/?bg=tint");
  expect(await page.evaluate(() => document.documentElement.dataset.bg)).toBe(
    "tint",
  );
});
