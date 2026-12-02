import { test, expect, type Page } from "@playwright/test";

const title = "What the UN does, for whom, and what it achieves";

/** The two "ways in" cards: the UN Secretariat and the UN System. */
function worlds(page: Page) {
  const region = page.getByRole("region", { name: /^Two ways in/ });
  const cards = region.getByRole("article");
  return {
    cards,
    // Each card starts with its eyebrow.
    secretariat: cards.filter({ hasText: /^UN Secretariat/ }),
    system: cards.filter({ hasText: /^UN System/ }),
  };
}

for (const width of [1440, 390, 320]) {
  test(`homepage photo mosaic and entry cards fit at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(
      page.getByRole("banner").getByRole("link", { name: "Home", exact: true }),
    ).toHaveCount(0);
    await expect(
      page
        .getByRole("banner")
        .getByRole("link", { name: "Results home", exact: true })
        .first(),
    ).toHaveAttribute("href", "/");

    // Nine priority-area photos, each with its credit, each opening Stories.
    const mosaic = page.getByRole("list", {
      name: "The nine priority areas of the UN Secretariat",
    });
    await expect(mosaic.getByRole("listitem")).toHaveCount(9);
    await expect(mosaic.locator("img")).toHaveCount(9);
    for (const link of await mosaic.getByRole("link").all()) {
      await expect(link).toHaveAttribute(
        "href",
        /^\/secretariat\/results\/\?view=n6-stories&about=/,
      );
      await expect(link).toHaveAccessibleName(/Photo: .+/);
    }

    const { cards, secretariat, system } = worlds(page);
    await expect(cards).toHaveCount(2);
    await expect(
      secretariat.getByRole("link", { name: /^Read the stories/ }),
    ).toHaveAttribute("href", "/secretariat/results/?view=n6-stories");
    await expect(
      secretariat.getByRole("link", { name: /^Find results/ }),
    ).toHaveAttribute("href", "/secretariat/results/?view=n5-finder");
    await expect(
      secretariat.getByRole("link", { name: /^Deliverables/ }),
    ).toHaveAttribute("href", /^\/secretariat\/deliverables\/?$/);
    await expect(
      system.getByRole("link", { name: /^Organizations by Goal/ }),
    ).toHaveAttribute("href", /^\/system\/(organizations\/?)?$/);
    await expect(
      system.getByRole("link", { name: /^Country teams/ }),
    ).toHaveAttribute("href", /^\/system\/country-teams\/?$/);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width >= 1024) {
      const left = await secretariat.boundingBox();
      const right = await system.boundingBox();
      expect(Math.abs(left!.y - right!.y)).toBeLessThan(2);
      expect(right!.x).toBeGreaterThan(left!.x + left!.width - 1);
    }
    await page.screenshot({
      path: `/tmp/results-home-${width}.png`,
      fullPage: true,
    });
    expect(errors).toEqual([]);
  });
}

test("homepage entries open the four section pages and reload at the same destination", async ({
  page,
}) => {
  for (const [world, link, href, tab, navigation] of [
    [
      "secretariat",
      /^Read the stories/,
      /\/secretariat\/results\/\?view=n6-stories$/,
      /^Results/,
      "UN Secretariat pages",
    ],
    [
      "secretariat",
      /^Deliverables/,
      /\/secretariat\/deliverables\/$/,
      /^Deliverables/,
      "UN Secretariat pages",
    ],
    [
      "system",
      /^Organizations by Goal/,
      /\/system\/(organizations\/)?$/,
      /^Organizations/,
      "UN System pages",
    ],
    [
      "system",
      /^Country teams/,
      /\/system\/country-teams\/$/,
      /^Country teams/,
      "UN System pages",
    ],
  ] as const) {
    await page.goto("/");
    const card = worlds(page)[world];
    await card.getByRole("link", { name: link }).click();
    await expect(page).toHaveURL(href);
    await page.reload();
    await expect(
      page
        .getByRole("navigation", { name: navigation, exact: true })
        .getByRole("link", { name: tab }),
    ).toHaveAttribute("aria-current", "page");
    const section = navigation.replace(/ pages$/, "");
    await expect(
      page
        .getByRole("banner")
        .getByRole("navigation", { name: "Main" })
        .getByRole("link", { name: section, exact: true }),
    ).toHaveAttribute("aria-current", "true");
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
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
});
