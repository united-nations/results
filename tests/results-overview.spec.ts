import { test, expect } from "./static-preview";
import { openOictResult } from "./open-result";

const development =
  "Promotion of sustained economic growth and sustainable development";

test("section Details supports subprogramme and nested result navigation with focus return", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: `Expand ${development}`, exact: true })
    .click();
  const details = page.getByRole("button", {
    name: "Details: Economic and social affairs",
    exact: true,
  });
  await details.click();
  const overview = page.getByRole("dialog", {
    name: "Department of Economic and Social Affairs",
    exact: true,
  });
  await expect(
    overview.getByRole("heading", { name: "Subprogrammes", exact: true }),
  ).toBeVisible();
  await overview
    .getByRole("button", { name: /^SP 3 Sustainable development/ })
    .click();
  const programme = page.getByRole("dialog", {
    name: "Sustainable development",
    exact: true,
  });
  await expect(
    programme.getByRole("heading", { name: "Objective", exact: true }),
  ).toBeVisible();
  const resultTrigger = programme.getByRole("button", {
    name: /Accelerated progress.*Ocean Conference/,
  });
  await resultTrigger.click();
  const result = page.getByRole("dialog", {
    name: /Accelerated progress.*Ocean Conference/,
  });
  await expect(
    result.getByRole("link", { name: /^View budget document/ }),
  ).toBeVisible();
  await result
    .getByRole("button", { name: "Close result", exact: true })
    .click();
  await expect(programme).toBeVisible();
  await expect(resultTrigger).toBeFocused();
  await programme
    .getByRole("button", { name: "Close overview", exact: true })
    .click();
  await expect(details).toBeFocused();
});

test("nested priority context preserves the source result and returns focus", async ({
  page,
}) => {
  await openOictResult(page);
  const result = page.getByRole("dialog");
  const priority = result.getByRole("button", { name: /^Priority area:/ });
  const title = (await priority.getAttribute("aria-label"))!.replace(
    "Priority area: ",
    "",
  );
  await priority.click();
  const context = page.getByRole("dialog", { name: title, exact: true });
  await expect(
    context.getByRole("heading", {
      name: "Our work and our people",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    context.getByRole("region", { name: "Entities in this priority area" }),
  ).toContainText("Ethics Office");
  await context
    .getByRole("button", { name: "Close priority area", exact: true })
    .click();
  await expect(result).toBeVisible();
  await expect(priority).toBeFocused();
  await result
    .getByRole("button", { name: "Close result", exact: true })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Search all results" }),
  ).toHaveValue(
    "More reliable and stable connectivity for delegates and staff",
  );
});

test("duplicate mission result titles still highlight exactly the selected result", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", {
      name: "Expand Maintenance of international peace and security",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", {
      name: "Details: Panel of Experts on the Islamic Republic of Iran",
      exact: true,
    })
    .click();
  const overview = page.getByRole("dialog", {
    name: "Panel of Experts on the Islamic Republic of Iran",
    exact: true,
  });
  const duplicates = overview.getByRole("button", {
    name: /Enhanced capacity of the Security Council/,
  });
  await expect(duplicates).toHaveCount(2);
  await duplicates.first().click();
  await expect(page.getByRole("dialog").last()).toContainText(
    "Enhanced capacity of the Security Council",
  );
  await expect(page.locator('li[data-highlighted="true"]')).toHaveCount(1);
});
