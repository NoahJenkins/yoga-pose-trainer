import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { DISCLAIMER } from "../src/disclaimer";
import { test } from "./test";

const OPEN_ROUTES = [
  { path: "/", heading: "Learn yoga poses, one card at a time." },
  { path: "/poses", heading: "Poses" },
  { path: "/progress", heading: "Progress" },
  { path: "/settings", heading: "Settings" },
  { path: "/safety", heading: "Safety notes" },
  { path: "/licenses", heading: "Licenses" },
  { path: "/no-such-page", heading: "We couldn't find that page." },
];
const GATED_ROUTES = [
  { path: "/poses/tree-pose", heading: "Tree Pose" },
  { path: "/study", heading: "Study" },
];
const GATE = "Before you practice";

const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });

async function acknowledge(page: Page) {
  await page.getByRole("button", { name: "I understand — continue" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations).toEqual([]);
}

async function expectNoSidewaysScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

for (const { path, heading: name } of OPEN_ROUTES) {
  test(`${path} opens and reloads without the disclaimer`, async ({ page }) => {
    await page.goto(path);
    await expect(heading(page, name)).toBeVisible();
    await page.reload();
    await expect(heading(page, name)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Read safety notes ›" })).toHaveAttribute("href", "/safety");
  });
}

for (const { path, heading: name } of GATED_ROUTES) {
  test(`${path} shows the disclaimer once, also after a reload`, async ({ page }) => {
    await page.goto(path);
    const dialog = page.getByRole("dialog", { name: GATE });
    for (const paragraph of DISCLAIMER) await expect(dialog.getByText(paragraph, { exact: true })).toBeVisible();
    await expect(heading(page, name)).toHaveCount(0);

    // Esc does not get past it, however often it is pressed.
    for (let i = 0; i < 3; i++) await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await expect(heading(page, name)).toHaveCount(0);

    await acknowledge(page);
    await expect(heading(page, name)).toBeFocused();
    await page.reload();
    await expect(heading(page, name)).toBeVisible();
    for (const other of GATED_ROUTES) {
      await page.goto(other.path);
      await expect(heading(page, other.heading)).toBeVisible();
    }
  });
}

test("Not now returns Home and does not count as acknowledging", async ({ page }) => {
  await page.goto("/study");
  await page.getByRole("link", { name: "Not now" }).click();
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Start with 5 poses" }).click();
  await expect(page.getByRole("dialog", { name: GATE })).toBeVisible();
});

test("the acknowledgement survives a reload without IndexedDB", async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new Error("blocked");
    };
  });
  await page.goto("/study");
  await acknowledge(page);
  await page.reload();
  await expect(heading(page, "Study")).toBeVisible();
});

test("an older disclaimer version asks again", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ypt.fallback", JSON.stringify({ meta: { disclaimerVersion: 0 } }));
  });
  await page.goto("/study");
  await expect(page.getByRole("dialog", { name: GATE })).toBeVisible();
});

test("full disclaimer links: the page from a pose, a dialog during study", async ({ page }) => {
  await page.goto("/poses/tree-pose");
  await acknowledge(page);
  await page.getByRole("link", { name: "Read safety notes ›" }).first().click();
  await expect(page).toHaveURL("/safety");
  for (const paragraph of DISCLAIMER) await expect(page.getByText(paragraph, { exact: true })).toBeVisible();

  await page.goto("/study");
  const opener = page.getByRole("button", { name: "Read safety notes ›" });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Safety notes" });
  for (const paragraph of DISCLAIMER) await expect(dialog.getByText(paragraph, { exact: true })).toBeVisible();
  await expectAccessible(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(page).toHaveURL("/study");
  await opener.click();
  await dialog.getByRole("link", { name: "Open the safety page" }).click();
  await expect(page).toHaveURL("/safety");
});

test("navigation is bottom tabs on phones and a header from 768px", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  const top = async () => (await nav.boundingBox())!.y;
  await expect(nav.getByRole("link")).toHaveText(["Home", "Poses", "Study", "Progress"]);

  await page.setViewportSize({ width: 767, height: 800 });
  expect(await top()).toBeGreaterThan(700);
  await page.setViewportSize({ width: 768, height: 800 });
  expect(await top()).toBeLessThan(100);

  await nav.getByRole("link", { name: "Progress" }).click();
  await expect(heading(page, "Progress")).toBeFocused();
  await expect(page).toHaveTitle("Progress · Yoga Pose Trainer");
  await expect(nav.getByRole("link", { name: "Progress" })).toHaveAttribute("aria-current", "page");
});

test("the gear opens Settings, which leads to the licenses", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(heading(page, "Settings")).toBeVisible();
  await page.getByRole("link", { name: "Credits & licenses" }).click();
  await expect(page).toHaveURL("/licenses");
  await expect(page.getByText("Copyright (c) 2026 Mustafa Cihat Aykaş")).toBeVisible();
  for (const name of ["three.js", "React", "Lucide icons", "Fraunces font", "Nunito Sans font"]) {
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
});

test("the not-found page links Home, and v1 has no flows", async ({ page }) => {
  await page.goto("/flows");
  await expect(heading(page, "We couldn't find that page.")).toBeVisible();
  await page.getByRole("link", { name: "Go to Home" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByText(/flow/i)).toHaveCount(0);
});

test("the skip link is first and shows keyboard focus", async ({ page }) => {
  await page.goto("/");
  await expect(heading(page, OPEN_ROUTES[0]!.heading)).toBeVisible();
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await expect(skip).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Start with 5 poses" })).toBeFocused();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`screens meet WCAG AA and fit narrow and zoomed windows, ${colorScheme}`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme });
    const checkSizes = async () => {
      await expectAccessible(page);
      const size = page.viewportSize()!;
      // 320px wide, and what 200% zoom leaves of a 1280 × 800 window.
      for (const [width, height] of [[320, 640], [640, 400]] as const) {
        await page.setViewportSize({ width, height });
        await expectNoSidewaysScroll(page);
      }
      await page.setViewportSize(size);
    };
    for (const { path, heading: name } of OPEN_ROUTES) {
      await page.goto(path);
      await expect(heading(page, name)).toBeVisible();
      await checkSizes();
    }
    await page.goto("/study");
    await expect(page.getByRole("dialog", { name: GATE })).toBeVisible();
    await checkSizes();
    await acknowledge(page);
    for (const { path, heading: name } of GATED_ROUTES) {
      await page.goto(path);
      await expect(heading(page, name)).toBeVisible();
      await checkSizes();
    }
  });
}

test("fonts come from this site, and nothing installs a service worker", async ({ page, baseURL }) => {
  const elsewhere: string[] = [];
  page.on("request", (request) => {
    if (!request.url().startsWith(baseURL!)) elsewhere.push(request.url());
  });
  await page.goto("/");
  await expect(heading(page, OPEN_ROUTES[0]!.heading)).toBeVisible();
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((font) => font.status === "loaded").map((font) => font.family.replaceAll('"', ""));
  });
  expect(loaded).toEqual(expect.arrayContaining(["Fraunces Variable", "Nunito Sans Variable"]));
  expect(elsewhere).toEqual([]);
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0);
});

test("health.json stays available", async ({ request }) => {
  expect(await (await request.get("/health.json")).json()).toEqual({ status: "ok" });
});
