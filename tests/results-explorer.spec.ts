import { test, expect } from "./static-preview";

const resultTitle =
  "More reliable and stable connectivity for delegates and staff";

test("free-text search shows matching cards directly and empty searches can reset", async ({
  page,
}) => {
  await page.goto("/secretariat/results/?view=current");
  const search = page.getByRole("combobox", { name: "Search all results" });
  await search.fill(resultTitle);
  await search.press("Escape");
  await expect(
    page.locator("[data-explorer-controls]").getByRole("status"),
  ).toHaveText("1 result");
  await expect(page.locator("li[data-readable]")).toHaveCount(1);
  await expect(page.locator("li[data-readable] button")).toHaveAccessibleName(
    /More reliable and stable connectivity for delegates and staff due to improved Wi-Fi at Headquarters/,
  );
  await expect(search).toHaveValue(resultTitle);
  await search.fill("zzzz_no_such_result");
  await search.press("Escape");
  await expect(
    page.getByText("No results match your search and filters."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Clear search and filters", exact: true })
    .click();
  await expect(search).toHaveValue("");
  await expect(
    page.getByRole("heading", {
      level: 3,
      name: /^Economic and social affairs/,
    }),
  ).toBeVisible();
});

test("a global location filter persists when filter controls close", async ({
  page,
}) => {
  await page.goto("/secretariat/results/?view=current");
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByRole("button", { name: "Location", exact: true }).click();
  await page.getByRole("option", { name: /^Global coverage/ }).click();
  await page.keyboard.press("Escape");
  const count = await page
    .locator("[data-explorer-controls]")
    .getByRole("status")
    .textContent();
  expect(count).toMatch(/\d+ results/);
  const filter = page.getByRole("button", { name: "Filters (1)", exact: true });
  await filter.click();
  await expect(filter).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.locator("[data-explorer-controls]").getByRole("status"),
  ).toHaveText(count!);
  const chip = page.getByRole("button", {
    name: "Remove location filter: Global coverage",
    exact: true,
  });
  await expect(chip).toBeVisible();
  await expect(page.locator("li[data-readable]").first()).toContainText(
    "Global reach",
  );
  await chip.click();
  await expect(chip).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Filters", exact: true }),
  ).toBeVisible();
});

test("keyboard suggestions distinguish free text from categorical filters and preserve chips", async ({
  page,
}) => {
  await page.goto("/secretariat/results/?view=current");
  const search = page.getByRole("combobox", { name: "Search all results" });
  await search.fill("Kenya");
  await expect(
    page.getByRole("option", { name: /^Location · Kenya$/ }),
  ).toBeVisible();
  await search.press("Enter");
  await expect(search).toHaveValue("Kenya");
  await expect(
    page.getByRole("button", { name: /^Remove .* filter:/ }),
  ).toHaveCount(0);
  await search.fill("Keny");
  await search.press("ArrowDown");
  await expect(page.getByRole("option", { selected: true })).toHaveText(
    /Location · Kenya/,
  );
  await search.press("Enter");
  const kenya = page.getByRole("button", {
    name: "Remove location filter: Kenya",
    exact: true,
  });
  await expect(search).toHaveValue("");
  await expect(kenya).toBeVisible();
  await search.fill("DESA");
  await page.getByRole("option", { name: /^Entity · DESA/ }).click();
  await expect(search).toHaveValue("");
  const desa = page.getByRole("button", {
    name: /^Remove budget structure filter: DESA/,
  });
  await expect(desa).toBeVisible();
  await expect(kenya).toBeVisible();
  await kenya.click();
  await expect(kenya).toHaveCount(0);
  await expect(desa).toBeVisible();
});
