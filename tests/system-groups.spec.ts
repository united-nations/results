import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

type Entity = {
  code: string;
  sdgSpending: Record<string, number>;
  primarySdg: number;
  category: string;
  strategicPlan: string | null;
};
const snapshot = JSON.parse(readFileSync("data/system-entities.json", "utf8"));
const functions = JSON.parse(
  readFileSync("data/system-entity-functions-2025.json", "utf8"),
);
const entities: Entity[] = snapshot.entities;
const percent = (share: number) =>
  new Intl.NumberFormat("en", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(share);

/** Card titles: the CEB code, or a short name (see entityTitle). */
const title = (code: string) =>
  code === "Peacekeeping Operations" ? "Peacekeeping" : code;

const mosaic = (
  page: Page,
  lens: "goal" | "function" | "type of organization",
) => page.getByRole("group", { name: new RegExp(`^Spending by ${lens}`) });
const tiles = (page: Page, lens: Parameters<typeof mosaic>[1]) =>
  mosaic(page, lens).getByRole("button");
const cardNames = (page: Page) =>
  page
    .getByRole("list", { name: "Organizations", exact: true })
    .getByRole("heading", { level: 3 })
    .allTextContents();

/** Load the page and wait until it is interactive (dev builds hydrate late). */
async function open(page: Page, search = "") {
  await page.goto(`/system/${search}`);
  await page.waitForLoadState("networkidle");
}

test("the three groupings switch the mosaic, and the five Ps rearrange the same goals", async ({
  page,
}) => {
  await open(page);
  const lens = page.getByRole("radiogroup", { name: "Group spending by" });
  await expect(lens.getByRole("radio", { name: "By Goal" })).toBeChecked();
  await expect(tiles(page, "goal")).toHaveCount(snapshot.goals.length);
  for (const goal of snapshot.goals) {
    const label =
      goal.number === 0 ? /^Other mandated work\./ : `Goal ${goal.number}:`;
    await expect(
      mosaic(page, "goal").getByRole("button", { name: label }).first(),
    ).toHaveAccessibleName(new RegExp(`${percent(goal.share)} of 2025`));
  }

  const pillars = page.getByRole("button", {
    name: "Group goals",
  });
  await pillars.click();
  await expect(pillars).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/pillars=1/);
  await expect(tiles(page, "goal")).toHaveCount(snapshot.goals.length);

  await lens.getByRole("radio", { name: "By function" }).click();
  await expect(tiles(page, "function")).toHaveCount(functions.functions.length);
  await expect(
    page.getByRole("button", {
      name: "Group goals",
    }),
  ).toHaveCount(0);

  await lens.getByRole("radio", { name: "By type of organization" }).click();
  await expect(tiles(page, "type of organization")).toHaveCount(
    snapshot.categories.length,
  );
  await expect(
    mosaic(page, "type of organization").getByRole("button", {
      name: /UN Secretariat and peacekeeping\./,
    }),
  ).toHaveCount(1);
});

test("a Goal lists every organization that spends on it, largest first, and is in the URL", async ({
  page,
}) => {
  await open(page);
  const peace = mosaic(page, "goal").getByRole("button", {
    name: /^Goal 16:/,
  });
  await peace.click();
  await expect(peace).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/group=sdg-16/);
  await expect(
    page.getByRole("heading", {
      level: 3,
      name: snapshot.goals.find(
        (goal: { number: number }) => goal.number === 16,
      ).name,
    }),
  ).toBeVisible();
  const spenders = entities
    .filter((entity) => entity.sdgSpending["16"] > 0)
    .sort((a, b) => b.sdgSpending["16"] - a.sdgSpending["16"]);
  expect(await cardNames(page)).toEqual(
    spenders.map((entity) => title(entity.code)),
  );
  await page.getByRole("button", { name: "All organizations" }).click();
  await expect(peace).toHaveAttribute("aria-pressed", "false");
  await expect(page).not.toHaveURL(/group=/);

  await page
    .getByRole("radiogroup", { name: "Group spending by" })
    .getByRole("radio", { name: "By function" })
    .click();
  await expect(page).toHaveURL(/by=function/);
  for (const item of functions.functions) {
    await mosaic(page, "function")
      .getByRole("button", { name: new RegExp(`: ${item.label}\\.`) })
      .click();
    const expected = entities
      .filter(
        (entity) =>
          (functions.entities[entity.code]?.spending[item.key] ?? 0) > 0,
      )
      .map((entity) => title(entity.code));
    expect((await cardNames(page)).sort()).toEqual(expected.sort());
  }
});

test("a shared link opens the same Goal and organization panel", async ({
  page,
}) => {
  await open(page, "?group=sdg-3&org=WHO");
  const panel = page.getByRole("dialog");
  await expect(panel.getByRole("heading", { level: 2 })).toContainText("WHO");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(page).not.toHaveURL(/org=/);
  await expect(page).toHaveURL(/group=sdg-3/);
  await expect(
    mosaic(page, "goal").getByRole("button", { name: /^Goal 3:/ }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("the UN Secretariat card links to this site's Secretariat results; its panel says why the total differs", async ({
  page,
}) => {
  await open(page);
  const card = page.getByRole("article").filter({
    has: page.getByRole("button", { name: "UN Secretariat", exact: true }),
  });
  await expect(
    card.getByRole("link", { name: "Secretariat results" }),
  ).toHaveAttribute("href", /\/secretariat\/results\/$/);
  await expect(card).toContainText("Departments and offices");
  await expect(card).not.toContainText("CEB scope");
  await expect(page.getByText("Plans not yet linked")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Peacekeeping", exact: true }),
  ).toBeVisible();

  await card
    .getByRole("button", { name: "UN Secretariat", exact: true })
    .click();
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText(
    /The Secretariat pages show \$[\d.]+B for 2025: the programme budget/,
  );
  // UNODC is part of the Secretariat money: the scope note does not name
  // it. Its report is listed under "Departments and offices", by its own
  // title.
  await expect(panel.getByText(/The Secretariat pages show/)).not.toContainText(
    "UNODC",
  );
  await expect(
    panel
      .getByRole("list", { name: "Departments and offices" })
      .getByRole("link", { name: /UNODC Annual Report 2025/ }),
  ).toBeVisible();
  await expect(panel).not.toContainText("OCHA Annual Report");
});

test("search filters organizations across groupings, reports no match and fits a 320px screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await open(page);
  const search = page.getByRole("searchbox", { name: "Search organizations" });
  const status = page.getByRole("status").filter({ hasText: "organization" });
  await search.fill("wfp");
  await expect(status).toHaveText("1 organization");
  expect(await cardNames(page)).toEqual(["WFP"]);
  for (const label of ["By function", "By type of organization", "By goal"]) {
    await page
      .getByRole("radiogroup", { name: "Group spending by" })
      .getByRole("radio", { name: label })
      .click();
    await expect(search).toHaveValue("wfp");
    expect(await cardNames(page)).toEqual(["WFP"]);
  }
  await search.fill("no-such-organization-xyz");
  await expect(status).toHaveText("0 organizations");
  await expect(page.getByText(/^No organization matches/)).toBeVisible();
  await page.getByRole("button", { name: "Clear search", exact: true }).click();
  await expect(search).toHaveValue("");
  await expect(status).toHaveText(`${entities.length} organizations`);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("an organization card opens its side panel with plan links, and Escape returns focus", async ({
  page,
}) => {
  await open(page);
  const entity = entities.find((item) => item.strategicPlan)!;
  const opener = page
    .getByRole("list", { name: "Organizations", exact: true })
    .getByRole("button", { name: entity.code, exact: true });
  await opener.click();
  const panel = page.getByRole("dialog");
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("heading", { level: 2 })).toContainText(
    entity.code,
  );
  await expect(
    panel.getByRole("link", { name: /Strategic plan/ }),
  ).toHaveAttribute("href", entity.strategicPlan!);
  const box = await panel.boundingBox();
  expect(Math.round(box!.width)).toBeLessThanOrEqual(640);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(opener).toBeFocused();
});
