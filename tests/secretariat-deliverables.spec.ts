import { test, expect } from "./static-preview";

test.use({ viewport: { width: 1440, height: 1000 } });

test("the default In numbers view shows its headline and filters by office through the URL", async ({
  page,
}) => {
  await page.goto("/secretariat/deliverables/");
  const region = page.getByRole("region", {
    name: "Secretariat deliverables in numbers",
    exact: true,
  });
  // A fixed title, without numbers; filters do not change it: the page
  // h1 of the section header.
  const title =
    "The work behind the results: meetings, documents, training and publications";
  const headline = page.getByRole("heading", { name: title, exact: true });
  await expect(headline).toBeVisible();
  await region
    .getByRole("button", { name: "Office: any office", exact: true })
    .click();
  await page.getByRole("searchbox", { name: "Search office" }).fill("DPPA");
  await page.getByRole("option", { name: /^DPPA/ }).first().click();
  await expect(page).toHaveURL(/[?&]by=entity(:|%3A)dppa\b/);
  const office = region.getByRole("button", {
    name: "Office: DPPA",
    exact: true,
  });
  await expect(office).toBeVisible();
  await expect(headline).toBeVisible();

  // The URL alone restores the filter.
  await page.goto("/secretariat/deliverables/?by=entity:dppa");
  await expect(office).toBeVisible();
});
