import { test, expect, type Page } from "@playwright/test";

const title = "What the UN does, for whom, and what it achieves";

/** The two parts of the home page with ways in: the hero (UN Secretariat)
 * and the UN System band. */
function worlds(page: Page) {
  return {
    secretariat: page.getByRole("region", { name: title }),
    system: page.getByRole("region", {
      name: "The UN System and the 17 Goals",
    }),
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

    // Nine priority-area photos, each with its credit, each opening its chapter.
    const mosaic = page.getByRole("list", {
      name: "The nine priority areas of the UN Secretariat",
    });
    await expect(mosaic.getByRole("listitem")).toHaveCount(9);
    await expect(mosaic.locator("img")).toHaveCount(9);
    for (const link of await mosaic.getByRole("link").all()) {
      await expect(link).toHaveAttribute(
        "href",
        /^\/secretariat\/results\/\?about=/,
      );
      await expect(link).toHaveAccessibleName(/Photo: .+/);
    }

    // Under the hero: the UN System band, one link per Goal.
    const goals = page.getByRole("list", {
      name: "The 17 Sustainable Development Goals",
    });
    await expect(goals.getByRole("link")).toHaveCount(17);
    for (const [index, link] of (await goals.getByRole("link").all()).entries())
      await expect(link).toHaveAttribute(
        "href",
        `/system/organizations/?group=sdg-${index + 1}`,
      );
    // Square Goal tiles; no name is cut off, also on small phones.
    const cut = await goals.getByRole("link").evaluateAll((links) =>
      links
        .filter((link) => {
          const name = link.lastElementChild as HTMLElement;
          return (
            name.scrollWidth > name.clientWidth + 1 ||
            link.scrollHeight > link.clientHeight + 1 ||
            Math.abs(link.clientWidth - link.clientHeight) > 1
          );
        })
        .map((link) => link.textContent),
    );
    expect(cut).toEqual([]);
    const { secretariat, system } = worlds(page);
    await expect(
      secretariat.getByRole("link", { name: /^Explore the results/ }),
    ).toHaveAttribute("href", "/secretariat/results/");
    // Only the default results view is linked; never the prototype views.
    await expect(page.locator('a[href*="view="]')).toHaveCount(0);
    await expect(
      secretariat.getByRole("link", { name: /^Explore the deliverables/ }),
    ).toHaveAttribute("href", /^\/secretariat\/deliverables\/?$/);
    await expect(
      system.getByRole("link", { name: /^Organizations by Goal/ }),
    ).toHaveAttribute("href", /^\/system\/(organizations\/?)?$/);
    await expect(
      system.getByRole("link", { name: /^Country-team plans/ }),
    ).toHaveAttribute("href", /^\/system\/country-teams\/?$/);

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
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
      /^Explore the results/,
      /\/secretariat\/results\/$/,
      /^Results/,
      "UN Secretariat pages",
    ],
    [
      "secretariat",
      /^Explore the deliverables/,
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
      /^Country-team plans/,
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
        .getByRole("button", { name: section, exact: true }),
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

test("home header versions: the switch, one h1, the intro once", async ({
  page,
}) => {
  const intro =
    "What the UN Secretariat set out to do in its nine priority areas, and what it achieved, year by year.";
  await page.goto("/");
  const versions = page.getByRole("radiogroup", { name: "Home header" });
  await expect(
    versions.getByRole("radio", { name: "Large title" }),
  ).toHaveAttribute("aria-checked", "true");
  await versions.getByRole("radio", { name: "Sister-site title" }).click();
  await expect(page).toHaveURL(/\?home=sister/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  // 36px, 700: the page title of mandates.un.org and transcripts.un.org.
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
    "font-size",
    "36px",
  );
  await expect(page.getByText(intro, { exact: true })).toHaveCount(2);
  await expect(
    page.getByText(intro, { exact: true }).locator("visible=true"),
  ).toHaveCount(1);
  // No all-caps label: "Further resources" is a section title.
  await expect(
    page.getByRole("heading", { name: "Further resources" }),
  ).toHaveCSS("text-transform", "none");
});

test("home: a hard load of ?home=sister paints the 36px title at once; only home switches", async ({
  page,
}) => {
  await page.goto("/?home=sister");
  expect(await page.evaluate(() => document.documentElement.dataset.home)).toBe(
    "sister",
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
    "font-size",
    "36px",
  );
  const bar = page.getByRole("region", { name: "Prototype views" });
  await expect(
    bar.getByRole("radiogroup", { name: "Home header" }),
  ).toHaveCount(1);
  await expect(
    bar.getByRole("radiogroup", { name: "Area colours" }),
  ).toHaveCount(1);
  await expect(bar.getByRole("radiogroup", { name: "Header" })).toHaveCount(0);
});
