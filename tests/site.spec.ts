import { test, expect } from "@playwright/test";

test("Secretariat related resources retain their order and announce external tabs", async ({
  page,
}) => {
  await page.goto("/secretariat/results/");
  const resources = page.getByRole("region", {
    name: "Related resources",
    exact: true,
  });
  const links = resources.getByRole("link");
  await expect(links).toHaveCount(2);
  await expect(links.nth(0)).toHaveAttribute(
    "href",
    "https://mandates.un.org/",
  );
  await expect(links.nth(1)).toHaveAttribute("href", "https://open.un.org/");
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
    await expect(link).toHaveAccessibleName(/\(opens in new tab\)$/);
  }
});

test("public pages share navigation, branded footer and keyboard skip link", async ({
  page,
}) => {
  await page.goto("/secretariat/results/");
  // Header version B (default): the page title is the h1; the masthead
  // marks the section.
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "What the Secretariat does, for whom, and what it achieves in its priority areas",
    }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const header = page.getByRole("banner");
  const secretariat = header.getByRole("button", {
    name: "UN Secretariat",
    exact: true,
  });
  await expect(secretariat).toHaveAttribute("aria-current", "true");
  // The section label opens its pages; it does not navigate.
  await secretariat.click();
  await expect(secretariat).toHaveAttribute("aria-expanded", "true");
  await expect(page).toHaveURL(/\/secretariat\/results\/$/);
  await expect(
    header.getByRole("link", { name: /^Deliverables/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(secretariat).toHaveAttribute("aria-expanded", "false");
  await expect(secretariat).toBeFocused();
  const system = header.getByRole("button", { name: "UN System", exact: true });
  await system.press("Enter");
  await expect(system).toHaveAttribute("aria-expanded", "true");
  await header.getByRole("link", { name: /^Organizations/ }).click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /^What UN organizations report they achieved in \d{4}$/,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("contentinfo")).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "United Nations links" }),
  ).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Skip to main content" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation menu" }).click();
  await expect(
    page.getByRole("menuitem", { name: "UN Secretariat", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test.describe("touch navigation and search", () => {
  test.use({
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
  });

  test("browse and open the current mobile views by tapping", async ({
    page,
  }) => {
    await page.goto("/secretariat/results/");
    await expect(
      page.getByRole("navigation", { name: "Priority areas" }),
    ).toBeAttached();
    await page.getByRole("button", { name: "Open navigation menu" }).tap();
    await page.getByRole("menuitem", { name: "UN System", exact: true }).tap();
    await expect(page).toHaveURL(/\/system\/?$/);

    await page
      .getByRole("link", {
        name: "Country-team results frameworks",
        exact: true,
      })
      .tap();
    await page.getByRole("button", { name: "Choose a country or area" }).tap();
    await page
      .getByRole("searchbox", {
        name: "Search countries or areas",
        exact: true,
      })
      .fill("Papua New Guinea");
    await page
      .getByRole("button", { name: "Papua New Guinea", exact: true })
      .tap();
    const country = page.getByRole("dialog", { name: "Papua New Guinea" });
    const period = country.getByRole("button", { name: "Select plan period" });
    const title = country.getByRole("heading", { name: "Papua New Guinea" });
    await expect(period).toHaveText("2024–2028");
    const titleBounds = (await title.boundingBox())!;
    expect((await period.boundingBox())!.y).toBeGreaterThanOrEqual(
      titleBounds.y + titleBounds.height,
    );
    await period.tap();
    await page.getByRole("button", { name: "2018–2023", exact: true }).tap();
    await expect(period).toHaveText("2018–2023");
    await country.getByRole("button", { name: "Close country results" }).tap();
    await expect(country).toHaveCount(0);
  });
});
