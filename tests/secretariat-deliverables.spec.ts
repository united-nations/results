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
) as { records: unknown[] };

const total = snapshot.records.length.toLocaleString("en");

/** The "Categories" view (the deliverables view before this round). */
async function categories(page: Page, query = "") {
  await page.goto(
    `/secretariat/deliverables/?view=current${query ? `&q=${encodeURIComponent(query)}` : ""}`,
  );
  const region = page.getByRole("region", {
    name: "Secretariat deliverables",
    exact: true,
  });
  const bar = region.getByRole("group", { name: "Filter outputs" });
  await expect(bar).toBeVisible();
  return { region, bar };
}

test.use({ viewport: { width: 1440, height: 1000 } });

test("historical programme names remain searchable in the Categories view", async ({
  page,
}) => {
  const programme =
    "Reduced spatial inequality and poverty in communities across the urban-rural continuum";
  const { region, bar } = await categories(page);
  await expect(bar.getByRole("status")).toHaveText(`${total} outputs`);
  await bar.getByRole("button", { name: "Search", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Search outputs" });
  await search.fill(programme);
  await search.press("Enter");
  await expect(page).toHaveURL(/[?&]q=Reduced/);
  await expect(bar.getByRole("status")).toHaveText("8 outputs");
  await region.getByRole("listitem").getByRole("button").first().click();
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText(programme);
  const source = panel.getByRole("link", { name: /^A\/81\/6 \(Sect\. 15\)/ });
  await expect(source).toHaveAttribute("href", /documents\.un\.org/);
  await expect(source).toHaveAttribute("target", "_blank");
});

test("a card keeps its source measures and its panel links to the budget document", async ({
  page,
}) => {
  const title =
    "Reports to the Security Council Working Group on Children and Armed Conflict in specific situations";
  const { region, bar } = await categories(page, title);
  await expect(bar.getByRole("status")).toHaveText("1 output");
  const card = region
    .getByRole("listitem")
    .getByRole("button", { name: new RegExp(title) });
  await expect(card).toHaveAccessibleName(/6 of 8 planned documents/);
  await card.click();
  const panel = page.getByRole("dialog", { name: title });
  await expect(
    panel.getByRole("heading", { name: "Planned and delivered" }),
  ).toBeVisible();
  const source = panel.getByRole("link", { name: /^A\/81\/6 \(Sect\. 1\)/ });
  await expect(source).toHaveAttribute("href", /documents\.un\.org/);
  await expect(source).toHaveAttribute("target", "_blank");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(card).toBeFocused();
});

test("the default In numbers view shows its headline and filters by office through the URL", async ({
  page,
}) => {
  await page.goto("/secretariat/deliverables/");
  const region = page.getByRole("region", {
    name: "Secretariat deliverables in numbers",
    exact: true,
  });
  // A fixed title, without numbers; filters do not change it. Header
  // version A shows it as the view h2, B as the page h1 (same name).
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
