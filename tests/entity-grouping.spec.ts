import { test, expect } from "./static-preview";

test("political mission category headings retain separate named mission groups", async ({
  page,
}) => {
  await page.goto("/secretariat/results/?view=current");
  const political = page.locator('section[data-kind="section"]').filter({
    has: page.getByRole("heading", { level: 3, name: /^Political affairs/ }),
  });
  const categories = political.locator('section[data-kind="category"]');
  await expect(categories).toHaveCount(3);
  for (const title of [
    "Special political missions · Envoys and advisers",
    "Special political missions · Sanctions monitoring and other mechanisms",
    "Special political missions · Regional offices and other missions",
  ]) {
    const category = categories.filter({
      has: page.getByRole("heading", { name: title, exact: true }),
    });
    await expect(category).toBeVisible();
    expect(
      await category.locator('section[data-kind="subprogramme"]').count(),
    ).toBeGreaterThan(1);
  }
  const iran = political.getByRole("button", {
    name: "Details: Panel of Experts on the Islamic Republic of Iran",
    exact: true,
  });
  await iran.click();
  await expect(
    page.getByRole("dialog", {
      name: "Panel of Experts on the Islamic Republic of Iran",
      exact: true,
    }),
  ).toBeVisible();
});

test("a regional commission keeps its eight subprogrammes instead of a merged card group", async ({
  page,
}) => {
  await page.goto("/secretariat/results/?view=current");
  const europe = page.locator('section[data-kind="section"]').filter({
    has: page.getByRole("heading", {
      level: 3,
      name: /^Economic development in Europe/,
    }),
  });
  await expect(
    europe.getByRole("heading", { name: "Regional commissions", exact: true }),
  ).toHaveCount(0);
  const subprogrammes = europe.locator('section[data-kind="subprogramme"]');
  await expect(subprogrammes).toHaveCount(8);
  await expect(europe.locator("li[data-readable]")).toHaveCount(32);
  for (const programme of await subprogrammes.all()) {
    await expect(programme.locator("li[data-readable]")).toHaveCount(4);
    await expect(
      programme.getByRole("button", { name: /^Details:/ }),
    ).toHaveCount(1);
  }
});

test("commission and duty station sections omit collective headings and retain their subprogrammes", async ({
  page,
}) => {
  await page.goto("/secretariat/results/?view=current");
  for (const { sections } of [
    {
      sections: [
        ["Economic development in Europe", 8],
        [
          "Economic and social development in Latin America and the Caribbean",
          13,
        ],
        ["Economic and social development in Asia and the Pacific", 9],
        ["Economic and social development in Western Asia", 6],
      ] as const,
    },
    {
      sections: [
        ["Administration, Geneva", 5],
        ["Administration, Nairobi", 4],
        ["Administration, Vienna", 4],
      ] as const,
    },
  ]) {
    for (const [title, count] of sections) {
      const section = page.locator('section[data-kind="section"]').filter({
        has: page.locator("h3").filter({ hasText: title }),
      });
      await expect(
        section.locator('section[data-kind="category"]'),
      ).toHaveCount(0);
      await expect(
        section.locator('section[data-kind="subprogramme"]'),
      ).toHaveCount(count);
      await expect(
        section.locator('section[data-kind="subprogramme"] > h4'),
      ).toHaveCount(count);
      await expect(
        section.getByRole("button", { name: `Details: ${title}`, exact: true }),
      ).toBeVisible();
    }
  }
});
