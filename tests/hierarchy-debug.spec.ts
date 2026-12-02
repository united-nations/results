import { test, expect } from "./static-preview";

const debug = process.env.NEXT_PUBLIC_DEBUG_HIERARCHY === "true";

test("hierarchy diagnostics follow the feature flag and identify semantic levels", async ({
  page,
}) => {
  await page.goto("/secretariat/results/?view=current");
  const labels = page.locator("[data-hierarchy-category]");
  if (!debug) {
    await expect(labels).toHaveCount(0);
    return;
  }
  await expect(
    page.locator(
      '[data-hierarchy-category="Priority area"], [data-hierarchy-category="Beneficiary"]',
    ),
  ).toHaveCount(0);
  const space = page.locator('section[data-kind="section"]').filter({
    has: page.getByRole("heading", {
      level: 3,
      name: /^Peaceful uses of outer space/,
    }),
  });
  await expect(
    space.locator('h3 [data-hierarchy-category="Budget section / programme"]'),
  ).toBeVisible();
  await expect(
    space.locator('h4 [data-hierarchy-category="Entity"]'),
  ).toBeVisible();
  await expect(
    space.locator('[data-hierarchy-category="Subprogramme"]'),
  ).toHaveCount(0);
  await expect(
    space.locator('[data-hierarchy-category="Result"]').first(),
  ).toBeVisible();
  await expect(
    page.locator('[data-hierarchy-category="Entity group"]').first(),
  ).toBeVisible();
  const color = await labels
    .first()
    .evaluate((label) => getComputedStyle(label).color);
  expect(color).not.toBe("rgb(0, 0, 0)");
  await expect(labels.first()).toHaveAttribute("aria-hidden", "true");

  await expect(
    page.locator('[data-hierarchy-category="Subprogramme"]').first(),
  ).toBeVisible();
  await expect(
    page.locator('[data-hierarchy-category="Component"]').first(),
  ).toBeVisible();

  for (const [title, category] of [
    ["Trade and development", "Budget section / programme"],
    ["International Trade Centre", "Budget section / not a programme"],
    ["UN-Women", "Budget section / not a programme"],
  ]) {
    const heading = page
      .locator('section[data-kind="section"] > h3')
      .filter({ hasText: title });
    await expect(
      heading.locator(`[data-hierarchy-category="${category}"]`),
    ).toBeVisible();
  }

  await page.goto("/secretariat/deliverables/?view=current");
  const deliverables = page.getByRole("region", {
    name: "Secretariat deliverables",
    exact: true,
  });
  await expect(
    deliverables
      .locator('h2 [data-hierarchy-category="Deliverable category"]')
      .first(),
  ).toBeVisible();
  await deliverables.locator("h2 button").first().click();
  await expect(
    deliverables
      .locator('h3 [data-hierarchy-category="Deliverable subcategory"]')
      .first(),
  ).toBeVisible();
  await deliverables.locator("h3 button").first().click();
  await expect(
    deliverables.locator('h4 [data-hierarchy-category="Programme"]').first(),
  ).toBeVisible();
  await expect(
    deliverables
      .locator('h5 [data-hierarchy-category="Entity-wide scope"]')
      .first(),
  ).toBeVisible();
  await expect(
    deliverables.locator('[data-hierarchy-category="Deliverable"]').first(),
  ).toBeVisible();

  await page.setViewportSize({ width: 390, height: 900 });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    )
    .toBe(true);
});
