import { readFileSync } from "node:fs";
import { test, expect, type Page } from "./static-preview";

const snapshot = JSON.parse(
  readFileSync(
    new URL(
      "../public/data/secretariat-deliverables-2027.json",
      import.meta.url,
    ),
    "utf8",
  ),
);

async function showDeliverables(page: Page) {
  // The category view ("current") is a historical view; the default is now
  // "In numbers".
  await page.goto("/secretariat/deliverables/?view=current");
  const section = page.getByRole("region", {
    name: "Secretariat deliverables",
    exact: true,
  });
  await expect(section.getByRole("status").first()).toContainText(
    `${snapshot.records.length} deliverables`,
  );
  return section;
}

test.use({ viewport: { width: 1600, height: 1000 } });

test("category charts show three annual plans and the first actual together", async ({
  page,
}) => {
  const section = await showDeliverables(page);
  await expect(
    section.getByRole("group", { name: "Group deliverables" }),
  ).toHaveCount(0);
  await expect(
    section.getByRole("button", { name: "Deliverables reporting year" }),
  ).toHaveCount(0);
  const category = section
    .locator("h2 button")
    .filter({ hasText: "B. Generation and transfer of knowledge" });
  await category.focus();
  await page.keyboard.press("Enter");
  const training = section.locator("h3").filter({
    has: page.getByRole("button", {
      name: "Seminars, workshops and training events (number of days)",
      exact: true,
    }),
  });
  await expect(training.getByRole("group").getByRole("img")).toHaveCount(4);
  await expect(
    training.getByRole("img", { name: "2025 planned: 14,556 (384/442 lines)" }),
  ).toBeVisible();
  await expect(
    training.getByRole("img", {
      name: "2025 actual: 13,917.5 (361/442 lines)",
    }),
  ).toBeVisible();
  await expect(
    training.getByRole("img", { name: "2027 planned: 13,551 (378/442 lines)" }),
  ).toBeVisible();
  const chart = training.getByRole("group", { name: "Reported quantities" });
  const layout = await chart.evaluate((node) => {
    const bounds = node.getBoundingClientRect();
    const [plan, actual, nextPlan] = [...node.children].map((bar) =>
      bar.getBoundingClientRect(),
    );
    return {
      width: bounds.width,
      rightGap:
        node.closest("h3")!.getBoundingClientRect().right - bounds.right,
      pairGap: actual.left - plan.right,
      yearGap: nextPlan.left - actual.right,
    };
  });
  expect(layout.width).toBeLessThan(64);
  expect(layout.rightGap).toBeLessThan(2);
  expect(layout.pairGap).toBe(0);
  expect(layout.yearGap).toBeGreaterThan(0);
  await chart.focus();
  await expect(page.getByRole("tooltip")).toContainText(
    "2025 actual: 13,917.5",
  );
  await page.keyboard.press("Escape");
  await training.getByRole("button").click();
  await expect(training).toHaveCSS("position", "sticky");
  await expect(training).toContainText("13,917.5 / 14,556");
  await expect(section.locator("h4 button")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 900 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("individual cards and narrative categories preserve their source measures", async ({
  page,
}) => {
  const section = await showDeliverables(page);
  const title =
    "Reports to the Security Council Working Group on Children and Armed Conflict in specific situations";
  await section.getByRole("searchbox").fill(title);
  await section
    .locator("h2 button")
    .filter({ hasText: "A. Facilitation" })
    .click();
  await section
    .locator("h3 button")
    .filter({ hasText: "Parliamentary documentation" })
    .click();
  const card = section.locator("article").filter({ hasText: title });
  await expect(
    card.getByText("6 / 8 documents", { exact: true }),
  ).toBeVisible();
  for (const label of [
    "2025 planned: 8",
    "2025 actual: 6",
    "2026 planned: 4",
    "2027 planned: 9",
  ])
    await expect(
      card.getByRole("img", { name: label, exact: true }),
    ).toBeVisible();
  await expect(card.getByRole("link")).toHaveCount(0);
  await card.getByRole("button", { name: "Source information" }).click();
  await expect(
    page.getByRole("dialog", { name: "Source information" }).getByRole("link"),
  ).toHaveAttribute("href", /documents.un.org/);
  await page.keyboard.press("Escape");
  await section.getByRole("searchbox").fill("");
  await section.getByRole("button", { name: "Filters", exact: true }).click();
  await section
    .getByRole("button", { name: "Deliverable category", exact: true })
    .click();
  await page
    .getByRole("option", { name: /^C\. Substantive deliverables/ })
    .click();
  await page.keyboard.press("Escape");
  await section
    .locator("h2 button")
    .filter({ hasText: "C. Substantive deliverables" })
    .click();
  const goodOffices = section
    .locator("h3 button")
    .filter({ hasText: "Good offices" });
  await goodOffices.click();
  await expect(section.locator("article").first()).toBeVisible();
  await expect(section.getByRole("img")).toHaveCount(0);
});

test("conference services combine office and subprogramme lines under numbered programmes", async ({
  page,
}) => {
  const section = await showDeliverables(page);
  await section
    .locator("h2 button")
    .filter({ hasText: "A. Facilitation" })
    .click();
  const group = section.locator("section[data-kind=section]").filter({
    has: page.getByRole("button", {
      name: "Conference and secretariat services for meetings (number of three-hour meetings)",
      exact: true,
    }),
  });
  await group.locator("h3 button").click();
  await expect(group.locator("h4")).toHaveCount(8);
  const environment = group.locator("section[data-kind=category]").filter({
    has: page
      .locator("h4 > span:first-child")
      .filter({ hasText: /^Environment$/ }),
  });
  await expect(environment.locator("article")).toHaveCount(5);
  await expect(
    environment
      .locator("h5")
      .filter({ hasText: "Environmental law and governance" }),
  ).toBeVisible();
  await expect(
    environment
      .locator("h5")
      .filter({ hasText: "Programme-wide deliverables" }),
  ).toBeVisible();
  await expect(environment.locator("h5 button")).toHaveCount(0);
});

test("narrative cards use their own source text and split lists under the subcategory", async ({
  page,
}) => {
  const section = await showDeliverables(page);
  await section
    .getByRole("searchbox")
    .fill("15 press releases and press conferences");
  await section.locator("h2 button").click();
  await section
    .getByRole("button", { name: "External and media relations", exact: true })
    .click();
  const card = section
    .locator("article")
    .filter({ hasText: "15 press releases and press conferences" })
    .first();
  await expect(card.getByRole("listitem")).toHaveText([
    "15 press releases and press conferences",
    "Interviews",
    "And recorded statements.",
  ]);
  await expect(card).not.toContainText("External and media relations:");
});
