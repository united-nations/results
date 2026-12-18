import { test, expect, type Page } from "@playwright/test";

const title = "See what the UN achieves.";

/** The two parts of the home page with ways in: the hero (UN Secretariat)
 * and the UN System band. */
function worlds(page: Page) {
  return {
    secretariat: page.getByRole("region", { name: title }),
    system: page.getByRole("region", {
      name: "Results across the UN system",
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

    // Nine area-of-work photos, each opening its chapter (credits behind
    // an info mark, owner 18 Dec 2026).
    const mosaic = page.getByRole("list", {
      name: "The nine areas of work of the UN Secretariat",
    });
    await expect(mosaic.getByRole("listitem")).toHaveCount(9);
    await expect(mosaic.locator("img")).toHaveCount(9);
    for (const link of await mosaic.getByRole("link").all()) {
      await expect(link).toHaveAttribute(
        "href",
        /^\/secretariat\/results\/\?about=/,
      );
    }

    // Under the hero: the UN System band, one link per Goal on the
    // extended profile; elsewhere plain tiles (owner, 18 Dec 2026).
    const goals = page.getByRole("list", {
      name: "The 17 Sustainable Development Goals",
    });
    await expect(goals.getByRole("listitem")).toHaveCount(17);
    await expect(goals.getByRole("link")).toHaveCount(
      process.env.SITE_VARIANT === "extended" ? 17 : 0,
    );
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
      secretariat.getByRole("link", { name: /^Explore (all|the) results/ }),
    ).toHaveAttribute("href", "/secretariat/results/");
    // Only the default results view is linked; never the prototype views.
    await expect(page.locator('a[href*="view="]')).toHaveCount(0);
    await expect(
      secretariat.getByRole("link", { name: /^Explore (the )?deliverables/ }),
    ).toHaveAttribute("href", /^\/secretariat\/deliverables\/?$/);
    await expect(
      system.getByRole("link", { name: /^Organizations and their/ }),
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
      /^Explore (all|the) results/,
      /\/secretariat\/results\/$/,
      /^Results/,
      "UN Secretariat pages",
    ],
    [
      "secretariat",
      /^Explore (the )?deliverables/,
      /\/secretariat\/deliverables\/$/,
      /^Deliverables/,
      "UN Secretariat pages",
    ],
    [
      "system",
      /^Organizations and their/,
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

// Owner, 10 Dec 2026: the sister-site title is the only home header; an
// old ?home= link shows it too. The bar (extended profile only) has one
// choice, the hero version (?view=), and no switches.
for (const query of ["", "?home=large", "?home=sister"])
  test(`home header at /${query}: sister title, one h1, the intro once`, async ({
    page,
  }) => {
    const intro =
      "The results that the UN Secretariat and UN organizations plan and report, by area of work, group of people and place.";
    await page.goto(`/${query}`);
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toHaveText(title);
    // 36px, 700: the page title of mandates.un.org and transcripts.un.org.
    await expect(h1).toHaveCSS("font-size", "36px");
    await expect(page.getByText(intro, { exact: true })).toHaveCount(1);
    const bar = page.getByRole("region", {
      name: "Prototype views",
      exact: true,
    });
    if (await bar.count())
      await expect(bar.getByRole("radiogroup")).toHaveCount(1);
    // No all-caps label: "Further resources" is a section title.
    await expect(
      page.getByRole("heading", { name: "Further resources" }),
    ).toHaveCSS("text-transform", "none");
  });
