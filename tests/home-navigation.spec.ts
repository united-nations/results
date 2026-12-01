import { test, expect } from "@playwright/test";

for (const width of [1440, 390, 320]) {
  test(`homepage directory and preview cards fit at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Explore the results of the UN.",
    );
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Home", exact: true }),
    ).toHaveCount(0);
    await expect(
      page
        .getByRole("banner")
        .getByRole("link", { name: "Results home", exact: true })
        .first(),
    ).toHaveAttribute("href", "/");
    const secretariat = page.getByRole("region", {
      name: "UN Secretariat",
      exact: true,
    });
    const system = page.getByRole("region", { name: "UN System", exact: true });
    for (const section of [secretariat, system]) {
      await expect(section.locator("li")).toHaveCount(2);
      await expect(section.locator('svg:not([class*="lucide"])')).toHaveCount(
        2,
      );
    }
    await expect(
      secretariat.getByRole("link", { name: /^Results Explore/ }),
    ).toHaveAttribute("href", "/secretariat/results/");
    await expect(
      secretariat.getByRole("link", { name: /^Deliverables/ }),
    ).toHaveAttribute("href", "/secretariat/deliverables/");
    await expect(
      system.getByRole("link", { name: /^Results by organization/ }),
    ).toHaveAttribute("href", "/system/organizations/");
    await expect(
      system.getByRole("link", { name: /^Country-team/ }),
    ).toHaveAttribute("href", "/system/country-teams/");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width >= 768) {
      const left = await secretariat.locator("li").first().boundingBox();
      const right = await system.locator("li").first().boundingBox();
      expect(Math.abs(left!.y - right!.y)).toBeLessThan(2);
    }
    await page.screenshot({
      path: `/tmp/results-home-${width}.png`,
      fullPage: true,
    });
    expect(errors).toEqual([]);
  });
}

test("homepage cards open the four matching subtabs and reload at the same destination", async ({
  page,
}) => {
  for (const [label, href, navigation] of [
    ["Results", "/secretariat/results/", "UN Secretariat views"],
    ["Deliverables", "/secretariat/deliverables/", "UN Secretariat views"],
    ["Results by organization", "/system/organizations/", "UN System views"],
    [
      "Country-team results frameworks",
      "/system/country-teams/",
      "UN System views",
    ],
  ]) {
    await page.goto("/");
    await page.locator(`main li a[href="${href}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await page.reload();
    await expect(
      page
        .getByRole("navigation", { name: navigation, exact: true })
        .getByRole("link", { name: label, exact: true }),
    ).toHaveAttribute("aria-current", "page");
    const sectionHref = href.startsWith("/secretariat/")
      ? "/secretariat"
      : "/system";
    await expect(
      page.getByRole("banner").locator(`a[href="${sectionHref}"]`),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("link", { name: "Evaluations", exact: true }),
    ).toHaveCount(0);
  }
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Results home", exact: true })
    .last()
    .click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Explore the results of the UN.",
  );
});
