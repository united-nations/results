import { test, expect } from "./static-preview";
import { openOictResult } from "./open-result";

test("overview cards keep metadata inside their bounds and omit chart previews at every width", async ({
  page,
}) => {
  const trigger = await openOictResult(page);
  await page.getByRole("button", { name: "Close result", exact: true }).click();
  const card = page.locator("li[data-readable]");
  await expect(card).toContainText("OICT");
  await expect(card.locator("svg, canvas, img")).toHaveCount(0);
  for (const width of [1600, 1000, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect
      .poll(() =>
        card.evaluate((node) => {
          const box = node.getBoundingClientRect();
          const footer = node
            .querySelector("abbr")!
            .parentElement!.parentElement!.getBoundingClientRect();
          return (
            box.width > 150 &&
            footer.bottom <= box.bottom + 1 &&
            footer.left >= box.left &&
            footer.right <= box.right + 1 &&
            document.documentElement.scrollWidth <= innerWidth
          );
        }),
      )
      .toBe(true);
  }
  await expect(trigger).toHaveAccessibleName(
    /More reliable and stable connectivity for delegates and staff due to improved Wi-Fi at Headquarters/,
  );
});

test("keyboard result opening retains charts, related cards, context navigation and source citations in the sidebar", async ({
  page,
}) => {
  const trigger = await openOictResult(page);
  await page.getByRole("button", { name: "Close result", exact: true }).click();
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("dialog", {
    name: /More reliable and stable connectivity for delegates and staff due to improved Wi-Fi at Headquarters/,
  });
  await expect(
    panel.getByRole("img", { name: /number of Wi-Fi incidents/i }),
  ).toBeVisible();
  await expect(
    panel.getByRole("navigation", { name: "Result context" }),
  ).toBeVisible();
  await expect(
    panel.getByRole("button", { name: /Entity Office of Information/ }),
  ).toBeVisible();
  const related = panel.getByRole("region", { name: "Related results" });
  await expect(related.getByRole("button").first()).toBeVisible();
  await expect(
    related.getByRole("button", {
      name: /More reliable and stable connectivity for delegates and staff/,
    }),
  ).toHaveCount(0);
  const sources = panel.locator('footer[aria-label="Sources"]');
  await expect(sources).toBeVisible();
  await expect(sources.getByRole("link").first()).toHaveAttribute(
    "href",
    /documents\.un\.org/,
  );
  expect(
    await sources.evaluate(
      (node) => node === node.parentElement?.lastElementChild,
    ),
  ).toBe(true);
  await panel
    .getByRole("button", { name: "Close result", exact: true })
    .click();
  await expect(trigger).toBeFocused();
});
