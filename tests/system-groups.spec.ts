import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

type Entity = {
  code: string;
  sdgSpending: Record<string, number>;
  category: string;
  strategicPlan: string | null;
};
const snapshot = JSON.parse(readFileSync("data/system-entities.json", "utf8"));
const entities: Entity[] = snapshot.entities;
const goals: { number: number; name: string }[] = snapshot.goals.filter(
  (goal: { number: number }) => goal.number !== 0,
);

/** Card titles: the organization code (see entityTitle). */
const title = (code: string) => code;
const byTitle = (a: string, b: string) => a.localeCompare(b, "en");

const goalTiles = (page: Page) =>
  page
    .getByRole("list", {
      name: "Show the organizations of a Sustainable Development Goal",
    })
    .getByRole("button");
const goalTile = (page: Page, goal: number) =>
  page.getByRole("button", {
    name: new RegExp(`^Sustainable Development Goal ${goal}:`),
  });
const cardNames = (page: Page) =>
  page
    .getByRole("list", { name: "Organizations", exact: true })
    .getByRole("heading", { level: 3 })
    .allTextContents();

/** Load the page and wait until it is interactive (dev builds hydrate late). */
async function open(page: Page, search = "") {
  await page.goto(`/system/organizations/${search}`);
  await page.waitForLoadState("networkidle");
}

test("Goal and type of organization; the five Ps rearrange the same 17 Goals", async ({
  page,
}) => {
  await open(page);
  const filter = page.getByRole("group", { name: "Filter organizations" });
  const lens = filter.getByRole("radiogroup", {
    name: "Show organizations by",
  });
  await expect(lens.getByRole("radio", { name: "Goal" })).toBeChecked();
  await expect(filter.getByRole("searchbox")).toBeVisible();
  await expect(goalTiles(page)).toHaveCount(17);
  // Owner, 15 Dec 2026: no SDG explainer and no Open UN line under the
  // tiles; a count heading above the list.
  await expect(
    page.getByText("What are the Sustainable Development Goals?"),
  ).toHaveCount(0);
  await expect(page.getByRole("link", { name: /see Open UN/ })).toHaveCount(0);
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: `${entities.length} organizations`,
    }),
  ).toBeVisible();

  const pillars = page.getByRole("button", { name: "Group by the five Ps" });
  await pillars.click();
  await expect(pillars).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/pillars=1/);
  for (const name of ["People", "Planet", "Prosperity", "Peace", "Partnership"])
    await expect(
      page.getByRole("list", {
        name: `Show the organizations of a Sustainable Development Goal: ${name}`,
      }),
    ).toBeVisible();
  // Small square number tiles (owner, 15 Dec 2026): flat, two rows at
  // 640px and one row from 1024px, at most 56px wide; by the five Ps,
  // two rows, at most 84px wide.
  for (const grouped of [true, false]) {
    if (!grouped) await pillars.click();
    for (const width of [640, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const boxes = await page
        .getByRole("button", { name: /^Sustainable Development Goal \d+:/ })
        .evaluateAll((tiles) =>
          tiles.map((tile) => {
            const box = tile.getBoundingClientRect();
            return { ...box.toJSON(), top: Math.round(box.top) };
          }),
        );
      expect(boxes).toHaveLength(17);
      expect(new Set(boxes.map((box) => box.top)).size, `${width}px`).toBe(
        grouped || width < 1024 ? 2 : 1,
      );
      for (const box of boxes) {
        expect(Math.abs(box.width - box.height)).toBeLessThan(1);
        expect(box.width).toBeLessThanOrEqual(grouped ? 84.5 : 56.5);
      }
    }
  }
  await pillars.click();
  await expect(pillars).toHaveAttribute("aria-pressed", "true");
  // The tiles show numbers; a caption names the Goal under the pointer.
  await page.setViewportSize({ width: 800, height: 900 });
  await goalTile(page, 12).hover();
  await expect(
    page.getByText("Goal 12 · Responsible consumption"),
  ).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 900 });

  await lens.getByRole("radio", { name: "Type of organization" }).click();
  await expect(page).toHaveURL(/by=system/);
  await expect(goalTiles(page)).toHaveCount(0);
  await expect(
    page
      .getByRole("navigation", { name: "Types of organization" })
      .getByRole("link"),
  ).toHaveCount(snapshot.categories.length);
  await expect(
    page.getByRole("heading", { level: 3, name: "UN Secretariat" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 3, name: "Regional Commissions" }),
  ).toBeVisible();
  // No money anywhere on the cards.
  for (const text of await page.getByRole("article").allTextContents())
    expect(text).not.toMatch(/\$|spent|spending/);
});

test("a Goal lists its organizations (CEB), largest expenditure on the Goal first, and is in the URL", async ({
  page,
}) => {
  await open(page);
  const peace = goalTile(page, 16);
  await peace.click();
  await expect(peace).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/group=sdg-16/);
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: goals.find((goal) => goal.number === 16)!.name,
    }),
  ).toBeVisible();
  // Owner, 8 Dec 2026: largest expenditure on the Goal first (CEB), A–Z
  // on a tie; the cards show no amounts.
  const expected = entities
    .filter((entity) => entity.sdgSpending["16"] > 0)
    .sort(
      (a, b) =>
        b.sdgSpending["16"] - a.sdgSpending["16"] ||
        byTitle(title(a.code), title(b.code)),
    )
    .map((entity) => title(entity.code));
  expect(await cardNames(page)).toEqual(expected);
  await page.getByRole("button", { name: "All organizations" }).click();
  await expect(peace).toHaveAttribute("aria-pressed", "false");
  await expect(page).not.toHaveURL(/group=/);
});

test("a shared link opens the same Goal and organization panel", async ({
  page,
}) => {
  await open(page, "?group=sdg-3&org=WHO");
  const panel = page.getByRole("dialog");
  await expect(panel.getByRole("heading", { level: 2 })).toContainText("WHO");
  await expect(
    panel.getByRole("heading", {
      level: 3,
      name: "What did WHO achieve in 2025?",
    }),
  ).toBeVisible();
  await expect(panel.locator("blockquote")).toHaveCount(0);
  // Visible, not behind a mark: where the highlights come from.
  await expect(panel).toContainText("Selected highlights from its report:");
  // Each result card: an arrow button "Read more" at the report page; the
  // page number is only in its name, not in the text.
  const readMore = panel
    .getByRole("link", { name: /^Read more in the WHO report, page \d+/ })
    .first();
  await expect(readMore).toBeVisible();
  await expect(readMore).toHaveText("Read more");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(page).not.toHaveURL(/org=/);
  await expect(page).toHaveURL(/group=sdg-3/);
  await expect(goalTile(page, 3)).toHaveAttribute("aria-pressed", "true");
});

test("cards: version B browses the results with two small buttons and a counter, no automatic change", async ({
  page,
}) => {
  await open(page, "?orgcard=browse");
  // The card versions: a labelled group in the prototype bar, the only
  // text switch is gone (owner: short texts).
  const cardGroup = page.getByRole("radiogroup", { name: "Card", exact: true });
  await expect(cardGroup).toBeVisible();
  await expect(
    cardGroup.getByRole("radio", { name: "Browse results" }),
  ).toBeChecked();
  await expect(
    page.getByRole("radiogroup", { name: "Result text" }),
  ).toHaveCount(0);
  const carousel = page.getByRole("group", { name: "Results of WFP" });
  await expect(carousel).toHaveAttribute("aria-roledescription", "carousel");
  await expect(carousel).toContainText(/1 \/ \d+/);
  const next = carousel.getByRole("button", { name: "Next result" });
  await next.click();
  await expect(
    carousel.getByText("Result 2 of", { exact: false }),
  ).toBeAttached();
  await expect(carousel).toContainText(/2 \/ \d+/);
  await carousel.getByRole("button", { name: "Previous result" }).click();
  await expect(
    carousel.getByText("Result 1 of", { exact: false }),
  ).toBeAttached();
  // "More results" opens the panel at its results heading.
  await carousel.getByRole("button", { name: "More results from WFP" }).click();
  const panel = page.getByRole("dialog");
  await expect(
    panel.getByRole("heading", {
      level: 3,
      name: "What did WFP achieve in 2025?",
    }),
  ).toBeFocused();
});

test("cards: no rotating version; an old ?orgcard=live link shows the default", async ({
  page,
}) => {
  await open(page, "?orgcard=live");
  const cardGroup = page.getByRole("radiogroup", { name: "Card", exact: true });
  await expect(cardGroup.getByRole("radio")).toHaveCount(2);
  await expect(
    cardGroup.getByRole("radio", { name: "One result" }),
  ).toBeChecked();
  await expect(
    page.getByRole("button", { name: /rotating results/ }),
  ).toHaveCount(0);
  // Version A also has "More results" (no count: owner, 10 Dec 2026).
  await expect(
    page.getByRole("button", { name: "More results from WFP" }),
  ).toBeVisible();
  await expect(page.getByText(/^All \d+ results$/)).toHaveCount(0);
});

test("the UN Secretariat card links to this site's UN Secretariat results; its panel says why the total differs", async ({
  page,
}) => {
  await open(page);
  const card = page.getByRole("article").filter({
    has: page.getByRole("button", { name: "UN Secretariat", exact: true }),
  });
  await expect(
    card.getByRole("link", { name: "UN Secretariat results" }),
  ).toHaveAttribute("href", /\/secretariat\/results\/$/);
  await expect(card).toContainText(
    "Departments, offices and peacekeeping operations",
  );
  // Peacekeeping is part of the UN Secretariat card (as on Mandates).
  await expect(
    page.getByRole("button", { name: "Peacekeeping", exact: true }),
  ).toHaveCount(0);

  await card
    .getByRole("button", { name: "UN Secretariat", exact: true })
    .click();
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText(/Expenditure in 2025: \$/);
  await panel
    .getByRole("button", { name: "About the expenditure figure" })
    .click();
  await expect(panel).toContainText(
    /The UN Secretariat pages show \$[\d.]+B for 2025: the programme budget/,
  );
  await expect(
    panel.getByRole("link", { name: /Revenue, expenditure and staff/ }),
  ).toHaveAttribute(
    "href",
    /^https:\/\/open\.un\.org\/system\/organizations\//,
  );
  // Owner, 10 Dec 2026: no UN System Chart link in the panel.
  await expect(
    panel.getByRole("link", { name: /Where it sits in the UN system/ }),
  ).toHaveCount(0);
  // Department reports, by their own titles.
  await expect(
    panel
      .getByRole("region", { name: "Which reports cover its departments?" })
      .getByRole("link", { name: /UNODC Annual Report 2025/ }),
  ).toBeVisible();
  await expect(panel).not.toContainText("OCHA Annual Report");
});

test("an organization without its own CEB row says where its spending is", async ({
  page,
}) => {
  await open(page, "?org=ECA");
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText(
    "Spending is part of the UN Secretariat figure.",
  );
  await expect(panel).not.toContainText(/Expenditure in 2025: \$/);
});

test("search filters organizations across groupings, reports no match and fits a 320px screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await open(page);
  const search = page.getByRole("searchbox", { name: "Search organizations" });
  const status = page.getByRole("status").filter({ hasText: "organization" });
  await search.fill("wfp");
  await expect(status).toHaveText("1 organization matches “wfp”");
  expect(await cardNames(page)).toEqual(["WFP"]);
  for (const label of ["Type of organization", "Goal"]) {
    await page
      .getByRole("radiogroup", { name: "Show organizations by" })
      .getByRole("radio", { name: label })
      .click();
    await expect(search).toHaveValue("wfp");
    expect(await cardNames(page)).toEqual(["WFP"]);
  }
  await search.fill("no-such-organization-xyz");
  await expect(status).toHaveText(
    "0 organizations match “no-such-organization-xyz”",
  );
  await expect(page.getByText(/^No organization matches/)).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: "Search the whole site for “no-such-organization-xyz”",
    }),
  ).toBeVisible();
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
  const opener = page.getByRole("button", {
    name: title(entity.code),
    exact: true,
  });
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
