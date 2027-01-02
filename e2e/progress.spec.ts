import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import { sampleProgress } from "../fixtures/progress";
import { readStore } from "./storage";
import { test } from "./test";

const heading = (page: Page, name: string | RegExp, level = 1) => page.getByRole("heading", { level, name });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
/** The number on a tile, such as Due. */
const stat = (page: Page, label: string) =>
  page.locator(".stats > div").filter({ has: page.getByText(label, { exact: true }) }).locator("dd");
const rows = (page: Page) => page.locator(".mastery-row");
const week = (page: Page) => page.getByRole("list", { name: "This week" }).getByRole("listitem");

const NOW = new Date(2026, 4, 14, 12); // a Thursday

async function open(page: Page, path: string) {
  await page.goto(path);
  await button(page, "I understand — continue").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

async function importSample(page: Page, choice = "Replace my progress") {
  await page.clock.setFixedTime(NOW);
  await page.goto("/settings");
  await page.getByLabel("Progress backup file").setInputFiles({
    name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(sampleProgress(NOW))),
  });
  await button(page, choice).click();
  await expect(page.getByText(/^Your progress was (replaced|merged)\.$/)).toBeVisible();
}

test("nothing to show yet, and viewing a pose does not change that", async ({ page }) => {
  await open(page, "/poses/tree-pose");
  await expect(page.locator(".mastery-strip")).toHaveText("New");
  await page.goto("/progress");
  await expect(page.getByText("Your progress will show up here.")).toBeVisible();
  await expect(page.locator(".stats, .heatmap, .mastery-list")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Export or import progress ›" })).toHaveAttribute("href", "/settings");
  await page.goto("/");
  await expect(heading(page, "Learn yoga poses, one card at a time.")).toBeVisible();
  await page.goto("/progress");
  await page.getByRole("link", { name: "Start your first session" }).click();
  await expect(page).toHaveURL("/study");
});

test("logged practice alone makes a streak on Home and Progress, once a day", async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await open(page, "/poses/tree-pose");
  for (let i = 0; i < 2; i++) {
    await button(page, "Log practice").click();
    await expect(page.getByText("Practice saved.", { exact: true })).toBeVisible();
  }
  await page.goto("/");
  await expect(heading(page, "Welcome back")).toBeVisible();
  await expect(page.getByText("1-day streak")).toBeVisible();
  await expect(heading(page, "Recently viewed", 2)).toBeVisible();

  await page.goto("/progress");
  await expect(heading(page, "1 day streak", 2)).toBeVisible();
  await expect(page.getByText("Longest: 1 day")).toBeVisible();
  await expect(week(page)).toHaveText([
    /Monday: no practice recorded/, /Tuesday: no practice recorded/, /Wednesday: no practice recorded/, /Thursday: practiced/,
    /Friday: still to come/, /Saturday: still to come/, /Sunday: still to come/,
  ]);
  await expect(page.getByText("Practiced on 1 day in the last 12 weeks, and on 1 day in the last 26.")).toBeVisible();
  await expect(page.getByTitle("Thu, May 14: practiced", { exact: true })).toHaveClass("heat-1");
  await expect(stat(page, "New")).toHaveText("36");
  await button(page, "Mastered").click();
  await expect(page.getByText("No poses are mastered right now.")).toBeVisible();

  // Two days later the streak is over. The page only invites, and the longest streak stays.
  await page.clock.setFixedTime(new Date(2026, 4, 16, 9));
  await page.reload();
  await expect(heading(page, "Start a streak today", 2)).toBeVisible();
  await expect(page.getByText("Longest: 1 day")).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/lost|broke|missed|failed/i);
});

test("studying shows up in Progress, the library, and the pose page", async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await open(page, "/study?pose=tree-pose");
  await expect(heading(page, "What's this pose?", 2)).toBeVisible();
  await page.keyboard.press("Space");
  await expect(heading(page, /^Tree Pose/, 2)).toBeFocused();
  await page.keyboard.press("4");
  await expect(heading(page, "Session complete")).toBeVisible();
  await expect.poll(() => readStore(page, "cards")).toHaveLength(1);

  await page.goto("/progress");
  await expect(heading(page, "1 day streak", 2)).toBeVisible();
  await expect(stat(page, "Due")).toHaveText("0");
  await expect(stat(page, "New")).toHaveText("35");
  await expect(page.getByTitle("Thu, May 14: practiced, 1 review", { exact: true })).toBeVisible();
  await expect(rows(page)).toHaveCount(36);
  await expect(rows(page).first()).toHaveText(/Tree Pose.*Learning.*19%.*in 4 days/);

  await page.goto("/poses");
  await expect(page.locator(".pose-tile", { hasText: "Tree Pose" })).toContainText("Learning");
  await expect(page.locator(".pose-tile", { hasText: "Mountain Pose" })).toContainText("New");
  await page.goto("/poses/tree-pose");
  await expect(page.locator(".mastery-strip")).toHaveText("Learning· next review in 4 days");

  await page.clock.setFixedTime(new Date(2026, 4, 18, 9));
  await page.goto("/progress");
  await expect(stat(page, "Due")).toHaveText("1");
  await expect(rows(page).first()).toContainText("due today");
  await page.goto("/poses/tree-pose");
  await expect(page.locator(".mastery-strip")).toHaveText("Learning· due today");
});

for (const choice of ["Replace my progress", "Merge with my progress"]) {
  test(`an imported backup shows up in Progress and Home: ${choice}`, async ({ page }) => {
    await importSample(page, choice);
    await page.goto("/progress");
    await expect(heading(page, "4 day streak", 2)).toBeVisible();
    for (const [label, value] of [["Due", 5], ["New", 26], ["Learned", 4], ["Mastered", 3]] as const) {
      await expect(stat(page, label)).toHaveText(String(value));
    }
    // Five levels, and the days that are still to come are blank.
    for (const level of [0, 1, 2, 3, 4]) await expect(page.locator(`.heat-week .heat-${level}`).first()).toBeAttached();
    await expect(page.locator(".heat-week i")).toHaveCount(26 * 7);
    await expect(page.locator(".heat-week i:not([title])")).toHaveCount(3);
    await expect(page.getByRole("table", { name: "Practiced days by week" }).getByRole("row")).toHaveCount(27);

    await page.goto("/");
    await expect(heading(page, "5 poses due today", 2)).toBeVisible();
    await expect(page.getByText("4-day streak")).toBeVisible();
    await expect(stat(page, "Learned")).toHaveText("4");
    await expect(stat(page, "Mastered")).toHaveText("3");
    await expect(stat(page, "Due")).toHaveText("5");
  });
}

test("the heatmap shows 12 weeks on a phone, scrolls to 26, and shows 26 on a desktop", async ({ page }) => {
  await importSample(page);
  const scroller = page.getByRole("group", { name: "The last 26 weeks" });
  const visibleWeeks = () =>
    scroller.evaluate((element) => {
      const { left, right } = element.getBoundingClientRect();
      const weeks = [...element.querySelectorAll(".heat-week")].map((week) => week.getBoundingClientRect());
      // Also a week of which only a part shows.
      return weeks.flatMap((box, i) => (box.right > left + 1 && box.left < right - 1 ? [i] : []));
    });
  const all = Array.from({ length: 26 }, (_, i) => i);
  for (const width of [320, 375, 639]) {
    await page.setViewportSize({ width, height: 812 });
    await page.goto("/progress");
    await expect.poll(visibleWeeks, `${width}`).toEqual(all.slice(-12));
  }
  await scroller.evaluate((element) => element.scrollTo({ left: 0 }));
  await expect.poll(visibleWeeks).toEqual(all.slice(0, 12));
  for (const width of [640, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/progress");
    await expect.poll(visibleWeeks, `${width}`).toEqual(all);
  }
});

test("a reload keeps its place, and another page does not pass its place on", async ({ page }) => {
  await importSample(page);
  // Slow, so that the page is there before the poses are.
  await page.route("**/content/poses.json", async (route) => {
    await new Promise((done) => setTimeout(done, 300));
    await route.continue();
  });
  const scrollY = () => page.evaluate(() => window.scrollY);
  await page.evaluate(() => window.scrollTo(0, 500));
  expect(await scrollY()).toBe(500);
  await page.goto("/progress");
  await expect(rows(page)).toHaveCount(36);
  expect(await scrollY()).toBe(0);
  for (const place of [300, 3000]) {
    await page.evaluate((y) => window.scrollTo(0, y), place);
    await page.reload();
    await expect(rows(page)).toHaveCount(36);
    expect(await scrollY()).toBe(place);
  }
});

test("the heatmap and the mastery list line up", async ({ page }) => {
  await importSample(page);
  await page.goto("/progress");
  const middle = async (selector: string) => {
    const boxes = await page.locator(selector).evaluateAll((all) => all.map((element) => element.getBoundingClientRect()));
    return boxes.map(({ y, height }) => y + height / 2);
  };
  await expect(page.locator(".heat-weekdays span")).toHaveText(["M", "T", "W", "T", "F", "S", "S"]);
  const cells = await middle(".heat-week:first-child i");
  for (const [i, y] of (await middle(".heat-weekdays span")).entries()) expect(Math.abs(y - cells[i]!)).toBeLessThan(2);

  const left = (selector: string) =>
    rows(page).first().locator(selector).evaluate((element) => element.getBoundingClientRect().left);
  const [image, name, bar, due] = await Promise.all(["img", ".mastery-name", ".mastery-bar", ".mastery-due"].map(left));
  expect(image).toBeLessThan(name!);
  if (page.viewportSize()!.width >= 768) {
    expect(name).toBeLessThan(bar!);
    expect(bar).toBeLessThan(due!);
  } else expect(bar).toBe(name);
});

test("the mastery list sorts, filters, opens a pose, and comes back the same", async ({ page }) => {
  await importSample(page);
  await page.goto("/progress");
  const names = () => page.locator(".mastery-row .strong").allTextContents();
  await expect(rows(page)).toHaveCount(36);
  await expect(rows(page).nth(4)).toContainText("due today");
  await expect(rows(page).nth(5)).toContainText("tomorrow");
  await expect(page.locator(".mastery-row", { hasText: "Cobra Pose" })).toContainText("reviews suspended");

  await page.getByLabel("Sort by").selectOption("Name");
  await expect.poll(names).toEqual([...(await names())].sort((a, b) => a.localeCompare(b)));
  await page.getByLabel("Sort by").selectOption("Mastery");
  await expect.poll(async () => (await names()).slice(0, 4)).toEqual(["Mountain Pose", "Child's Pose", "Cat–Cow", "Tabletop Pose"]);

  await button(page, "Learned").click();
  await expect(page.getByText("4 poses", { exact: true })).toBeVisible();
  await expect(rows(page).getByText("Learned", { exact: true })).toHaveCount(4);
  await expect(page).toHaveURL("/progress?sort=mastery&state=learned");

  await rows(page).first().click();
  await button(page, "I understand — continue").click();
  await expect(heading(page, "Tabletop Pose")).toBeVisible();
  await expect(page.locator(".mastery-strip")).toHaveText("Learned· due today");
  await page.getByRole("link", { name: "Back to progress" }).click();
  await expect(button(page, "Learned")).toHaveAttribute("aria-pressed", "true");
  await expect(rows(page)).toHaveCount(4);
  await button(page, "All").click();
  await expect(rows(page)).toHaveCount(36);
});

test("Home shows the poses that were opened last, or else the starter set", async ({ page }) => {
  await importSample(page);
  await page.goto("/");
  await expect(heading(page, "Start here", 2)).toBeVisible();
  await expect(page.locator(".starter li")).toHaveCount(10);

  await open(page, "/poses/tree-pose");
  for (const id of ["cat-cow", "tree-pose", "surfing"]) {
    await page.goto(`/poses/${id}`);
    await expect(heading(page, /Cat–Cow|Tree Pose|We couldn't find/)).toBeVisible();
  }
  await page.goto("/");
  await expect(page.getByRole("list", { name: "Recently viewed poses" }).getByRole("listitem")).toHaveText(["Tree Pose", "Cat–Cow"]);
  await expect(heading(page, "Start here", 2)).toHaveCount(0);

  // A reset forgets them too.
  await page.goto("/settings");
  await button(page, "Reset all progress").click();
  await button(page, "Reset everything").click();
  await expect(page.getByText("Your progress was reset.")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("ypt.recentPoses"))).toBeNull();
});

test("progress that cannot be read says so and offers another try", async ({ page }) => {
  await importSample(page);
  await page.addInitScript(() => {
    const { getAll } = IDBObjectStore.prototype;
    Object.assign(window, { repair: () => (IDBObjectStore.prototype.getAll = getAll) });
    IDBObjectStore.prototype.getAll = () => {
      throw new Error("damaged");
    };
  });
  await page.goto("/settings");
  let downloads = 0;
  page.on("download", () => downloads++);
  await button(page, "Export progress").click();
  await expect(page.getByRole("alert")).toHaveText("We couldn't read your saved progress.");
  await expect(button(page, "Export progress")).toBeDisabled();
  expect(downloads).toBe(0);
  await page.goto("/progress");
  await expect(page.getByText("We couldn't read your saved progress.")).toBeVisible();
  await expect(page.getByText("Your progress will show up here.")).toHaveCount(0);
  await page.evaluate(() => (window as unknown as { repair: () => void }).repair());
  await button(page, "Try again").click();
  await expect(heading(page, "4 day streak", 2)).toBeVisible();
});

test("practice saved while the database cannot be read shows, and joins the rest later", async ({ page }) => {
  await page.clock.setFixedTime(NOW);
  await open(page, "/poses/tree-pose");
  await button(page, "Log practice").click();
  await expect(page.getByText("Practice saved.", { exact: true })).toBeVisible();
  await page.clock.setFixedTime(new Date(2026, 4, 15, 12));
  await page.addInitScript(() => {
    const { getAll } = IDBObjectStore.prototype;
    Object.assign(window, { repair: () => (IDBObjectStore.prototype.getAll = getAll) });
    IDBObjectStore.prototype.getAll = () => {
      throw new Error("damaged");
    };
  });
  await open(page, "/poses/tree-pose");
  await button(page, "Log practice").click();
  await expect(page.getByText("Practice saved.", { exact: true })).toBeVisible();

  await page.goto("/progress");
  await expect(page.getByRole("alert")).toContainText(
    "We couldn't read your saved progress. This page shows only what was saved since then.",
  );
  await expect(heading(page, "1 day streak", 2)).toBeVisible();
  await expect(page.getByRole("link", { name: "Export or import progress ›" })).toHaveAttribute("href", "/settings");
  await page.evaluate(() => (window as unknown as { repair: () => void }).repair());
  await button(page, "Try again").click();
  await expect(heading(page, "2 day streak", 2)).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("each day of the heatmap has its details by tap, keyboard, and screen reader", async ({ page, hasTouch }) => {
  await importSample(page);
  await page.goto("/progress");
  const cell = (name: string) => page.getByRole("img", { name, exact: true });
  const detail = page.locator(".heat-detail");
  await expect(page.locator(".heatmap").getByRole("img")).toHaveCount(26 * 7 - 3);
  await expect(detail).toHaveText("Choose a day to see its details.");
  const wednesday = cell("Wed, May 13: practiced, 3 reviews");
  await (hasTouch ? wednesday.tap() : wednesday.click());
  await expect(detail).toHaveText("Wed, May 13: practiced, 3 reviews");

  // One stop in the tab order, and the arrow keys for the rest.
  await expect(page.locator(".heatmap [tabindex='0']")).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await expect(cell("Thu, May 14: practiced, 6 reviews")).toBeFocused();
  for (const key of ["ArrowDown", "ArrowRight"]) await page.keyboard.press(key);
  await expect(detail).toHaveText("Thu, May 14: practiced, 6 reviews");
  await page.keyboard.press("ArrowLeft");
  await expect(detail).toHaveText(/^Thu, May 7: /);
  await page.keyboard.press("Home");
  await expect(detail).toHaveText(/^Mon, Nov 17: /);
  await expect(page.locator(".heat-week i").first()).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Sort by")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(detail).toHaveText(/^Mon, Nov 17: /);
});

test("an empty Progress page needs no poses, and the other parts do not wait for them", async ({ page }) => {
  let requests = 0;
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/content/*.json", async (route) => {
    requests++;
    await released;
    await route.fulfill({ status: 500 });
  });
  await page.goto("/progress");
  await expect(heading(page, "Progress")).toBeVisible();
  await expect(page.getByText("Your progress will show up here.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Export or import progress ›" })).toBeVisible();
  expect(requests).toBe(0);

  await importSample(page);
  await page.goto("/progress");
  await expect(heading(page, "4 day streak", 2)).toBeVisible();
  await expect(stat(page, "Due")).toHaveText("–");
  await expect(page.locator(".heat-week .heat-4").first()).toBeAttached();
  release();
  await expect(page.getByRole("alert")).toContainText("We couldn't load the poses.");
  await page.unroute("**/content/*.json");
  await button(page, "Try again").click();
  await expect(rows(page)).toHaveCount(36);
  await expect(stat(page, "Due")).toHaveText("5");
});

test("Settings reads no progress until it is needed, and Progress reads it once", async ({ page }) => {
  await importSample(page);
  await page.addInitScript(() => {
    const { getAll } = IDBObjectStore.prototype;
    Object.assign(window, { reads: 0 });
    IDBObjectStore.prototype.getAll = function (...args) {
      (window as unknown as { reads: number }).reads++;
      return getAll.apply(this, args);
    };
  });
  const reads = () => page.evaluate(() => (window as unknown as { reads: number }).reads);
  await page.goto("/settings");
  await expect(button(page, "Export progress")).toBeEnabled();
  await page.waitForTimeout(500);
  expect(await reads()).toBe(0);
  await page.goto("/progress");
  await expect(rows(page)).toHaveCount(36);
  // One for each of the five stores.
  expect(await reads()).toBe(5);
});

test("moving through the heatmap makes no new date formatters", async ({ page }) => {
  await importSample(page);
  await page.goto("/progress");
  await page.locator(".heat-week i[tabindex='0']").focus();
  await page.evaluate(() => {
    Object.assign(window, { made: 0 });
    const count = () => (window as unknown as { made: number }).made++;
    const { toLocaleDateString } = Date.prototype;
    Date.prototype.toLocaleDateString = function (...args) {
      count();
      return toLocaleDateString.apply(this, args as []);
    };
    Intl.DateTimeFormat = new Proxy(Intl.DateTimeFormat, {
      construct(target, args) {
        count();
        return Reflect.construct(target, args);
      },
    });
  });
  await page.keyboard.press("ArrowUp");
  await expect(page.locator(".heat-detail")).toHaveText("Wed, May 13: practiced, 3 reviews");
  expect(await page.evaluate(() => (window as unknown as { made: number }).made)).toBe(0);
});

test("going back to Progress restores the scroll position", async ({ page }) => {
  await open(page, "/poses/tree-pose");
  await importSample(page);
  await page.goto("/progress");
  await rows(page).nth(30).scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(300);
  await rows(page).nth(30).click();
  await page.getByRole("link", { name: "Back to progress" }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(before, -1);
});

test("a backup from a time zone further ahead shows the same days everywhere", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, timezoneId: "America/Los_Angeles" });
  const page = await context.newPage();
  // Friday in Auckland, still Thursday in Los Angeles.
  await page.clock.setFixedTime(new Date("2026-05-15T00:30:00Z"));
  await page.goto("/settings");
  const backup = {
    app: "yoga-pose-trainer", schemaVersion: 1, exportedAt: "2026-05-15T00:30:00.000Z", cards: [], reviewLog: [],
    practiceLog: [{ id: "nz", date: "2026-05-15", kind: "pose" }], settings: {}, meta: {},
    dailyStats: [{ date: "2026-05-15", reviews: 0, newIntroduced: 0, sessionsCompleted: 0, practiced: true }],
  };
  await page.getByLabel("Progress backup file").setInputFiles({
    name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)),
  });
  await button(page, "Replace my progress").click();
  await expect(page.getByText("Your progress was replaced.")).toBeVisible();
  for (const [time, days, title] of [
    ["2026-05-15T00:30:00Z", 0, "Start a streak today"],
    ["2026-05-15T07:30:00Z", 1, "1 day streak"],
  ] as const) {
    await page.clock.setFixedTime(new Date(time));
    await page.goto("/progress");
    await expect(heading(page, title, 2)).toBeVisible();
    await expect(page.locator(".week .practiced")).toHaveCount(days);
    await expect(page.locator(".heat-week .heat-1")).toHaveCount(days);
    await expect(page.locator("figcaption")).toContainText(`Practiced on ${days} day`);
  }
  await context.close();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`Progress, Home, and the library meet WCAG AA and fit, ${colorScheme}`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    const check = async () => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(violations).toEqual([]);
      const size = page.viewportSize()!;
      for (const [width, height] of [[320, 640], [640, 400], [768, 800], [1024, 800]] as const) {
        await page.setViewportSize({ width, height });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      }
      await page.setViewportSize(size);
    };
    await page.goto("/progress");
    await expect(page.getByText("Your progress will show up here.")).toBeVisible();
    await check();
    await importSample(page);
    for (const [path, ready] of [["/progress", ".mastery-row"], ["/", ".dashboard .pose-tile"], ["/poses", ".mastery-dot"]] as const) {
      await page.goto(path);
      await expect(page.locator(ready).first()).toBeVisible();
      await check();
    }
  });
}
