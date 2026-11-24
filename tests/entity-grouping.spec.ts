import { test, expect } from "./static-preview";

test("political mission category headings retain separate named mission groups", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", {
      name: "Expand Maintenance of international peace and security",
      exact: true,
    })
    .click();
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
  await page.goto("/");
  await page
    .getByRole("button", {
      name: "Expand Promotion of sustained economic growth and sustainable development",
      exact: true,
    })
    .click();
  const europe = page.locator('section[data-kind="section"]').filter({
    has: page.getByRole("heading", {
      level: 3,
      name: /^Economic development in Europe/,
    }),
  });
  await expect(
    europe.getByRole("heading", { name: "Regional commissions", exact: true }),
  ).toBeVisible();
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
