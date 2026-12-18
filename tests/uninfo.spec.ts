import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { UninfoManifest, UninfoPlanSummary } from "../src/lib/uninfo";

const manifest: UninfoManifest = JSON.parse(
  readFileSync("public/data/uninfo/plans/manifest.json", "utf8"),
);
const annual = JSON.parse(
  readFileSync("public/data/uninfo/annual-expenditure-2025.json", "utf8"),
) as { year: number };
const results = JSON.parse(
  readFileSync("public/data/uninfo/results/manifest.json", "utf8"),
) as { defaultPlanId: number; frameworks: { planId: number }[] };

const base = "/system/country-teams/";
/** The detailed tests run on the "Full detail" view (with indicators). */
const page_ = `${base}?view=full`;

/** The plan shown first: the one covering the map year, else the latest. */
function mapYearPlan(code: string): UninfoPlanSummary {
  const country = manifest.countries[code];
  return manifest.plans[
    String(
      country.plan_ids.find((id) => {
        const plan = manifest.plans[String(id)];
        return (
          plan.start &&
          plan.end &&
          plan.start <= `${annual.year}-12-31` &&
          plan.end >= `${annual.year}-01-01`
        );
      }) ?? country.latest_plan_id,
    )
  ];
}

const years = (plan: UninfoPlanSummary) =>
  `${plan.start!.slice(0, 4)}–${plan.end!.slice(0, 4)}`;

/** The country section, named by its heading. */
const countrySection = (page: Page, name: string) =>
  page.getByRole("region", { name, exact: true });

async function findCountry(page: Page, name: string) {
  const search = page.getByRole("combobox", { name: "Find a country" });
  await search.fill(name);
  await page
    .getByRole("listbox", {
      name: "Countries and territories with a UN country team plan on UN INFO",
    })
    .getByRole("option", { name: new RegExp(`^${name}`) })
    .first()
    .click();
  return countrySection(page, name);
}

test("system page tabs link to reloadable pages with their own resources and no Evaluations page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/system/");
  const navigation = page.getByRole("navigation", {
    name: "UN System pages",
    exact: true,
  });
  await expect(navigation.getByRole("link")).toHaveCount(2);
  const organizations = navigation.getByRole("link", {
    name: /^Organizations/,
  });
  const countryTeams = navigation.getByRole("link", {
    name: /^Country teams/,
  });
  // /system/ opens the organizations page.
  await expect(organizations).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "Evaluations", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Evaluations", exact: true }),
  ).toHaveCount(0);

  async function expectResources(hrefs: string[]) {
    const region = page.getByRole("region", {
      name: "Further resources",
      exact: true,
    });
    const links = region.getByRole("link");
    await expect(links).toHaveCount(hrefs.length);
    expect(
      await links.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("href")),
      ),
    ).toEqual(hrefs);
    for (const link of await links.all()) {
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", /noopener/);
      await expect(link).toHaveAccessibleName(/\(opens in new tab\)$/);
    }
  }
  await expectResources([
    "https://unsdg.un.org/2026-unsdg-chair-report/sdg-results",
    "https://systemchart.un.org/",
    "https://open.un.org/",
  ]);
  await countryTeams.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/system\/country-teams\/?$/);
  await page.reload();
  await expect(countryTeams).toHaveAttribute("aria-current", "page");
  await expectResources([
    "https://uninfo.org/",
    "https://unsdg.un.org/",
    "https://unsdg.un.org/2026-unsdg-chair-report/sdg-results",
    "https://open.un.org/",
    "https://systemchart.un.org/",
  ]);
  await organizations.click();
  await expect(page).toHaveURL(/\/system\/organizations\/?$/);
  await expect(organizations).toHaveAttribute("aria-current", "page");
  await expectResources([
    "https://unsdg.un.org/2026-unsdg-chair-report/sdg-results",
    "https://systemchart.un.org/",
    "https://open.un.org/",
  ]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("map shades every framework country and a click opens that country", async ({
  page,
}) => {
  await page.goto(page_);
  const map = page.getByTestId("uninfo-map");
  await expect(map.getByRole("img")).toBeVisible();
  const frameworkCodes = await map
    .locator("path[data-iso]")
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-iso")!),
    );
  const covered = new Set(
    frameworkCodes.filter((code) => manifest.countries[code]),
  );
  // Every country with a plan is on the map (as a shape).
  expect(covered.size).toBeGreaterThan(140);
  // Countries whose indicators are on the page carry a ring.
  await expect(map.locator('circle[data-iso="KEN"]')).not.toHaveCount(0);

  await map.locator('path[data-iso="ETH"]').first().dispatchEvent("click");
  const ethiopia = countrySection(page, "Ethiopia");
  await expect(
    ethiopia.getByRole("heading", { level: 2, name: "Ethiopia" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/[?&]country=ETH\b/);
  await expect(
    ethiopia.getByRole("radio", { name: years(mapYearPlan("ETH")) }),
  ).toHaveAttribute("aria-checked", "true");

  // Region chips zoom the map; the country stays selected.
  await page.getByRole("button", { name: /^Africa/ }).click();
  await expect(page.getByRole("button", { name: /^Africa/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(map.getByRole("img")).toHaveAccessibleName(/zoomed to Africa/);
  await expect(
    map.locator('path[data-iso="ETH"][data-selected]').first(),
  ).toBeAttached();
});

test("search opens a country with its plan, priorities and a priority panel", async ({
  page,
}) => {
  await page.goto(page_);
  const nepal = await findCountry(page, "Nepal");
  await expect(nepal.getByRole("heading", { level: 2 })).toHaveText("Nepal");
  await expect(page).toHaveURL(/[?&]country=NPL\b/);
  const plan = JSON.parse(
    readFileSync(
      `public/data/uninfo/plans/${mapYearPlan("NPL").id}.json`,
      "utf8",
    ),
  ) as { framework: unknown[] };
  await expect(
    nepal.getByRole("heading", { name: "What the team set out to do" }),
  ).toBeVisible();
  const priorities = nepal.getByRole("heading", { level: 4 }).filter({
    has: page.getByRole("button"),
  });
  await expect(priorities.first()).toBeVisible();
  const priorityButton = priorities.first().getByRole("button");
  const title = (await priorityButton.textContent())!.trim();
  expect(plan.framework.length).toBeGreaterThan(0);

  await priorityButton.click();
  const panel = page.getByRole("dialog", { name: title, exact: true });
  await expect(panel).toBeVisible();
  await expect(
    panel.getByRole("heading", { name: /^\d+ outcomes?, with their outputs$/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(priorityButton).toBeFocused();

  // Changing the plan period shows that plan's priorities.
  await page.goto(`${page_}&country=ETH`);
  const ethiopia = countrySection(page, "Ethiopia");
  await ethiopia.getByRole("radio", { name: "2020–2025" }).click();
  await expect(ethiopia.getByRole("heading", { level: 4 }).first()).toHaveText(
    "People",
  );
});

test("indicators show a status summary, page in steps and open a panel", async ({
  page,
}) => {
  const [code, country] = Object.entries(manifest.countries).find(([, item]) =>
    item.plan_ids.includes(results.defaultPlanId),
  )!;
  await page.goto(`${page_}&country=${code}`);
  const section = countrySection(page, country.name);
  const indicators = section.getByRole("region", { name: "What changed" });
  await expect(
    indicators.getByRole("group", { name: "Filter by status" }),
  ).toBeVisible();
  const cards = indicators.locator("article");
  // Indicators are grouped by priority; a long group shows six, then the rest.
  const long = indicators
    .getByRole("region")
    .filter({ has: page.getByRole("button", { name: /^Show \d+ more/ }) })
    .first();
  // Pin the group by its heading: the "Show more" button goes away.
  const groupName = (await long.getByRole("heading", { level: 4 }).innerText())
    .replace(/\s+/g, " ")
    .trim();
  const group = indicators.getByRole("region", { name: groupName });
  const more = group.getByRole("button", { name: /^Show \d+ more/ });
  const hidden = Number((await more.innerText()).match(/\d+/)![0]);
  await expect(group.locator("article")).toHaveCount(6);
  await more.click();
  await expect(group.locator("article")).toHaveCount(6 + hidden);
  await expect(more).toHaveCount(0);

  // A status chip filters the cards.
  const met = indicators.getByRole("button", { name: /^Target met/ });
  await met.click();
  await expect(met).toHaveAttribute("aria-pressed", "true");
  await expect(cards.first()).toContainText("Target met");
  await indicators.getByRole("button", { name: "Clear filters" }).click();

  const open = cards
    .first()
    .getByRole("heading", { level: 5 })
    .getByRole("button");
  const name = (await open.textContent())!.trim();
  await open.click();
  const panel = page.getByRole("dialog", { name, exact: true });
  await expect(panel).toBeVisible();
  await expect(
    panel.getByRole("heading", {
      name: "What has been reported, year by year?",
    }),
  ).toBeVisible();
  await expect(panel.getByRole("table")).toBeVisible();
  await expect(
    panel.getByRole("link", { name: /^Source record in UN INFO/ }),
  ).toHaveAttribute("href", /api\.uninfo\.org/);
  await panel.getByRole("button", { name: "Close", exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(open).toBeFocused();

  await expect(
    section.getByRole("link", { name: /Kenya 2022–2027 framework evaluation/ }),
  ).toHaveAttribute("target", "_blank");
});

test("?country= opens that country; without one or with an unknown code, no country shows", async ({
  page,
}) => {
  await page.goto(`${page_}&country=col`);
  const colombia = countrySection(page, "Colombia");
  await expect(colombia.getByRole("heading", { level: 2 })).toHaveText(
    "Colombia",
  );
  await expect(
    colombia.getByRole("button", { name: "Choose another country" }),
  ).toBeVisible();
  await expect(
    colombia.getByRole("region", { name: "What changed" }),
  ).toBeVisible();

  for (const address of [page_, `${page_}&country=XXX`]) {
    await page.goto(address);
    await expect(page.getByText(/^Select a country on the map/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Choose another country" }),
    ).toHaveCount(0);
  }

  // A country without indicators on the page says so.
  await page.goto(`${page_}&country=SDN`);
  const sudan = countrySection(page, "Sudan");
  await expect(
    sudan.getByText("No indicators for Sudan on this page yet."),
  ).toBeVisible();
  // It suggests plans that have indicators.
  await expect(
    sudan
      .locator("p")
      .filter({ hasText: "Plans with indicators:" })
      .getByRole("button")
      .first(),
  ).toBeVisible();
  await expect(sudan.getByRole("region", { name: "What changed" })).toHaveCount(
    0,
  );
});

test("shared-plan data can be retried after a failed request", async ({
  page,
}) => {
  const planId = mapYearPlan("COK").id;
  let fail = true;
  await page.route(`**/data/uninfo/plans/${planId}.json`, async (route) => {
    if (fail) await route.fulfill({ status: 503, body: "unavailable" });
    else await route.continue();
  });
  await page.goto(`${page_}&country=COK`);
  const section = countrySection(page, "Cook Islands");
  await expect(section.getByRole("alert")).toContainText(
    "The plan could not be loaded",
  );
  fail = false;
  await section.getByRole("button", { name: "Try again" }).click();
  await expect(
    section.getByRole("heading", { level: 4 }).first(),
  ).toBeVisible();
  await expect(section).toContainText(/shared with 13 other countries/);
});

test("on mobile, search works when the basemap fails, without sideways scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/data/world-map.geojson", (route) =>
    route.fulfill({ status: 503, body: "unavailable" }),
  );
  await page.goto(page_);
  await expect(
    page.getByRole("alert").filter({ hasText: "The map could not be loaded" }),
  ).toBeVisible();
  const ethiopia = await findCountry(page, "Ethiopia");
  await expect(ethiopia.getByRole("heading", { level: 2 })).toHaveText(
    "Ethiopia",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("Framework chart view (?view=entry): map, the plan in short and links out", async ({
  page,
}) => {
  await page.goto(`${base}?view=entry&country=KEN`);
  await expect(
    page.getByRole("radio", { name: /^Framework chart/ }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(page.getByTestId("uninfo-map").getByRole("img")).toBeVisible();
  const kenya = countrySection(page, "Kenya");
  await expect(kenya.getByRole("heading", { level: 2 })).toHaveText("Kenya");

  // Links to where the team reports its results (new tab).
  const reports = kenya.getByRole("list", {
    name: "Where the team reports its results",
  });
  const uninfo = reports.getByRole("link", { name: /^UN INFO/ });
  await expect(uninfo).toHaveAttribute(
    "href",
    "https://uninfo.org/v2/location/135",
  );
  await expect(uninfo).toHaveAttribute("target", "_blank");
  await expect(reports.getByRole("link", { name: /^UNSDG/ })).toHaveAttribute(
    "href",
    "https://unsdg.un.org/un-in-action/kenya",
  );
  await expect(
    reports.getByRole("link", { name: /^Country team website/ }),
  ).toHaveAttribute("href", /^https:\/\/kenya\.un\.org\//);

  // The plan in short: the framework graphic and a link to the plan on
  // UN INFO (its overview page); no money; the evaluations; no indicator
  // cards here.
  await expect(
    kenya.getByRole("heading", { name: "The plan in short" }),
  ).toBeVisible();
  const framework = kenya.getByRole("list", {
    name: /^Results framework of the Kenya 2022–2027 plan/,
  });
  await expect(framework).toBeVisible();
  await expect(framework.locator(":scope > li")).toHaveCount(3);
  const explore = kenya.getByRole("link", {
    name: /^Explore the plan on UN INFO/,
  });
  await expect(explore).toHaveAttribute(
    "href",
    "https://uninfo.org/v2/location/135/programming/overview",
  );
  await expect(explore).toHaveAttribute("target", "_blank");
  await expect(kenya).not.toContainText("spent");
  await expect(kenya).not.toContainText("required");
  await expect(kenya).not.toContainText("Sustainable Development Goal");
  await expect(
    kenya.getByRole("link", { name: /Kenya 2022–2027 framework evaluation/ }),
  ).toBeVisible();
  await expect(kenya.getByRole("region", { name: "What changed" })).toHaveCount(
    0,
  );
});

test("Framework chart: a shared plan names the team that covers the country; years and the CEB note are clear", async ({
  page,
}) => {
  await page.goto(`${base}?view=entry&country=AIA`);
  const anguilla = countrySection(page, "Anguilla");
  await expect(anguilla).toContainText(
    "The UN team in Barbados and the Eastern Caribbean covers Anguilla and reports its results itself.",
  );
  await expect(anguilla).not.toContainText(
    "The UN team in Anguilla reports its results itself",
  );
  await expect(
    anguilla.getByRole("link", { name: /^Country team website/ }),
  ).toHaveAttribute("href", "https://easterncaribbean.un.org/");

  // No comparison with all UN system expenditure and no ranking of the
  // largest country teams (owner, 10 Dec 2026).
  await expect(
    page.getByRole("figure", {
      name: "How much of UN expenditure these plans show",
    }),
  ).toHaveCount(0);
  await expect(page.getByText(/UN system expenditure/)).toHaveCount(0);
  await expect(page.getByText(/^Largest country teams/)).toHaveCount(0);
  // Without the ranking, the empty search is the keyboard list of all
  // countries (review V-impl1 S7): focus opens it with every option.
  const finder = page.getByRole("combobox", { name: "Find a country" });
  await finder.focus();
  await expect(
    page
      .getByRole("listbox", {
        name: "Countries and territories with a UN country team plan on UN INFO",
      })
      .getByRole("option"),
  ).toHaveCount(
    Object.keys(
      JSON.parse(readFileSync("public/data/uninfo/plans/manifest.json", "utf8"))
        .countries,
    ).length,
  );
  await page.keyboard.press("Escape");
});

test("an older plan period: the UN INFO link says it opens the current plan", async ({
  page,
}) => {
  await page.goto(`${base}?view=entry&country=KEN`);
  const kenya = countrySection(page, "Kenya");
  await kenya
    .getByRole("radio", { name: years(manifest.plans["838"]) })
    .click();
  await expect(
    kenya.getByRole("link", { name: /^Explore the current plan on UN INFO/ }),
  ).toBeVisible();
  await expect(kenya).toContainText("UN INFO opens on the current plan.");
});

test("Side panel view (default): a country opens in the side panel, not below the map; report cards first, then the plan; close returns focus", async ({
  page,
}) => {
  await page.goto(`${base}?country=KEN`);
  await expect(
    page.getByRole("radio", { name: /^Side panel/ }),
  ).toHaveAttribute("aria-checked", "true");
  const panel = page.getByRole("dialog", { name: "Kenya" });
  await expect(panel).toBeVisible();
  // Nothing opens below the map.
  await expect(page.locator("#country-dossier")).toHaveCount(0);

  // First: where the team reports its results, as link cards (new tab).
  const headings = panel.getByRole("heading", { level: 3 });
  await expect(headings.first()).toHaveText(
    "Where does the team report its results?",
  );
  const reports = panel.getByRole("list", {
    name: "Where the team reports its results",
  });
  const uninfo = reports.getByRole("link", {
    name: /^UN INFO Country team overview/,
  });
  await expect(uninfo).toHaveAttribute(
    "href",
    "https://uninfo.org/v2/location/135",
  );
  await expect(uninfo).toHaveAttribute("target", "_blank");
  await expect(reports.getByRole("link", { name: /^UNSDG/ })).toHaveAttribute(
    "href",
    "https://unsdg.un.org/un-in-action/kenya",
  );
  await expect(
    reports.getByRole("link", { name: /^Country team website/ }),
  ).toHaveAttribute("href", /^https:\/\/kenya\.un\.org\//);

  // Then: a small preview of the plan (the framework chart) and the plan
  // on UN INFO.
  await expect(headings.nth(1)).toHaveText(
    "What is in the Cooperation Framework?",
  );
  await expect(
    panel
      .getByRole("list", { name: /^Results framework of the Kenya 2022–2027/ })
      .locator(":scope > li"),
  ).toHaveCount(3);
  await expect(
    panel.getByRole("link", { name: /^See the plan on UN INFO/ }),
  ).toHaveAttribute(
    "href",
    "https://uninfo.org/v2/location/135/programming/overview",
  );
  // Evaluations (extended only, as this spec) start closed.
  await expect(
    panel.getByRole("button", { name: /^Has the plan been evaluated\?/ }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(panel).not.toContainText("spent");

  // Escape closes it and removes ?country=. Opened from the address,
  // it has no opener: focus goes to the map, and the country list stays
  // closed.
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(page).not.toHaveURL(/[?&]country=/);
  await expect(
    page.getByRole("region", { name: "Map of the country teams" }),
  ).toBeFocused();
  await expect(page.getByRole("listbox")).toHaveCount(0);

  // From the search: focus returns to the field, without its list.
  const search = page.getByRole("combobox", { name: "Find a country" });
  await search.fill("Kenya");
  await search.press("Enter");
  await expect(page.getByRole("dialog", { name: "Kenya" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(search).toBeFocused();
  await expect(search).toHaveAttribute("aria-expanded", "false");
});

test("Full detail at 390px: the indicator section fits the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${page_}&country=KEN`);
  await expect(
    countrySection(page, "Kenya").getByRole("heading", {
      name: "What changed",
    }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
