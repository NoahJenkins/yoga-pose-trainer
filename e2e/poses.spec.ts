import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import type { Pose, SafetyContent } from "../src/content/schema";
import { readStore } from "./storage";
import { test } from "./test";

const tiles = (page: Page) => page.locator(".pose-grid").getByRole("link");
const search = (page: Page) => page.getByRole("searchbox", { name: "Search poses" });
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });

async function openPose(page: Page, id: string) {
  await page.goto(`/poses/${id}`);
  await page.getByRole("button", { name: "I understand — continue" }).click();
  // The dialog goes when the acknowledgement is saved.
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

/** Opens every collapsed section of the phone layout. */
async function openSections(page: Page) {
  await expect(page.locator(".pose-text")).toBeVisible();
  for (const section of await page.locator("details").all()) {
    if ((await section.getAttribute("open")) === null) await section.locator("summary").click();
  }
  await expect(page.locator("details:not([open])")).toHaveCount(0);
}

test.describe("what is published", () => {
  test.use({ published: true });

  test("the library lists every published pose with its names and level", async ({ page, request }) => {
    const poses: Pose[] = await (await request.get("/content/poses.json")).json();
    const levels = { 1: "1 · Foundational", 2: "2 · Beginner", 3: "3 · Optional progression — learn the easier pose first" };
    await page.goto("/poses");
    await expect(tiles(page)).toHaveCount(poses.length);
    await expect(page.getByText(`${poses.length} poses`, { exact: true })).toBeVisible();
    for (const [i, pose] of poses.entries()) {
      const tile = tiles(page).nth(i);
      await expect(tile).toHaveAttribute("href", `/poses/${pose.id}`);
      await expect(tile).toContainText(pose.name);
      await expect(tile).toContainText(pose.sanskritName);
      await expect(tile).toContainText(levels[pose.difficulty]);
      await expect(tile.locator("img")).toHaveCount(1);
    }
    await expect(
      page.getByText("All levels are optional. Use modifications or skip any pose. Difficulty does not indicate medical clearance."),
    ).toBeVisible();
  });
});

test("search and filters stay in the URL, after opening a pose and going back", async ({ page }) => {
  await page.goto("/poses");
  await search(page).pressSequentially("vīrabhadrāsana");
  await expect(tiles(page)).toHaveText([/Warrior I/, /Warrior II/]);
  await search(page).fill("virabhadrasana");
  await expect(tiles(page)).toHaveCount(2);
  await search(page).fill("bidalasana");
  await expect(tiles(page)).toHaveText([/Cat–Cow/]);

  await search(page).fill("warrior");
  await page.getByRole("button", { name: "2 · Beginner" }).click();
  await page.getByRole("button", { name: "Standing" }).click();
  await expect(tiles(page)).toHaveText([/Warrior I/]);
  await expect(page).toHaveURL("/poses?q=warrior&difficulty=2&category=standing");
  const expectFiltered = async () => {
    await expect(page).toHaveURL("/poses?q=warrior&difficulty=2&category=standing");
    await expect(search(page)).toHaveValue("warrior");
    await expect(page.getByRole("button", { name: "2 · Beginner" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Standing" })).toHaveAttribute("aria-pressed", "true");
    await expect(tiles(page)).toHaveText([/Warrior I/]);
  };
  await page.reload();
  await expectFiltered();

  await tiles(page).click();
  await page.getByRole("button", { name: "I understand — continue" }).click();
  await expect(heading(page, "Warrior I")).toBeFocused();
  await page.goBack();
  await expectFiltered();

  // The page's own link also comes back here, from a related pose too.
  await tiles(page).click();
  await page.locator(".related").getByRole("link", { name: "Chair Pose" }).click();
  await expect(heading(page, "Chair Pose")).toBeVisible();
  await page.getByRole("link", { name: "Back to poses" }).click();
  await expectFiltered();

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Poses" }).click();
  await expect(page).toHaveURL("/poses");
  await expect(search(page)).toHaveValue("");
  await expect(tiles(page)).toHaveCount(36);
});

test("going back restores the scroll position", async ({ page }) => {
  await openPose(page, "tree-pose");
  await page.goto("/poses");
  await tiles(page).last().scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => window.scrollY);
  expect(before).toBeGreaterThan(300);
  await tiles(page).last().click();
  await expect(heading(page, "Reclined Figure-Four Pose")).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole("link", { name: "Back to poses" }).click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(before, -1);
});

test("a search without results names the query and can be cleared", async ({ page }) => {
  await page.goto("/poses?q=surfing&difficulty=1");
  await expect(page.getByText('No poses match "surfing".')).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(tiles(page)).toHaveCount(36);
  await expect(page).toHaveURL("/poses");
  await expect(search(page)).toHaveValue("");
});

for (const path of ["/poses", "/poses/tree-pose"]) {
  test(`${path} offers another try when the content does not load`, async ({ page }) => {
    await page.route("**/content/poses.json", (route) => route.fulfill({ status: 500 }));
    if (path === "/poses") await page.goto(path);
    else await openPose(page, "tree-pose");
    await expect(heading(page, "We couldn't load the poses.")).toBeVisible();
    await page.unroute("**/content/poses.json");
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(heading(page, path === "/poses" ? "Poses" : "Tree Pose")).toBeVisible();
  });
}

test("a slow load shows a skeleton", async ({ page }) => {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/content/poses.json", async (route) => {
    await released;
    await route.fallback();
  });
  await page.goto("/poses");
  await expect(page.locator(".skeleton-tile").first()).toBeVisible();
  release();
  await expect(tiles(page)).toHaveCount(36);
  await expect(page.locator(".skeleton")).toHaveCount(0);
});

test("an unknown pose shows the not-found state", async ({ page }) => {
  await openPose(page, "surfing");
  await expect(heading(page, "We couldn't find that pose.")).toBeVisible();
  await page.getByRole("link", { name: "Back to poses" }).click();
  await expect(page).toHaveURL("/poses");
});

test.describe("what is published", () => {
  test.use({ published: true });

  // In parts, so that they can run at the same time.
  for (const part of [0, 1, 2, 3]) test(`every pose page shows all of Wanda's text, part ${part + 1}`, async ({ page, request }) => {
    const all: Pose[] = await (await request.get("/content/poses.json")).json();
    const poses = all.filter((_, i) => i % 4 === part);
    const safety: SafetyContent = await (await request.get("/content/safety.json")).json();
    await openPose(page, poses[0]!.id);
    for (const pose of poses) {
      await page.goto(`/poses/${pose.id}`);
      await expect(heading(page, pose.name)).toBeVisible();
      await openSections(page);
      const main = page.locator("main");
      const texts = [
        pose.sanskritName, pose.summary, ...pose.cues, ...pose.commonMistakes, ...pose.modifications.map(({ text }) => text),
        ...pose.cautions, ...pose.steps, ...pose.benefits, ...pose.mistakeVariants.map(({ correction }) => correction),
        ...pose.cautionFlags.map((flag) => safety.cautionFlags[flag]!),
        ...pose.media.keyframes.map(({ durationSec }) => `${durationSec} second`),
      ];
      const shown = (await main.innerText()).replace(/\s+/g, " ");
      for (const text of texts) expect(shown, pose.id).toContain(text);

      // Easier poses first, then harder ones, in Wanda's order.
      const links = await page.locator(".related a").evaluateAll((all) => all.map((link) => link.getAttribute("href")));
      expect(links).toEqual([...pose.easier, ...pose.harder].map((id) => `/poses/${id}`));

      const badges = page.getByRole("list", { name: "Cautions" });
      await expect(badges.getByRole("listitem")).toHaveCount(pose.cautionFlags.length);
      for (const [flag, badge] of [
        ["head-below-heart", "Heart and blood pressure: head below heart"],
        ["arms-overhead", "Heart and blood pressure: arms overhead"],
        ["mild-inversion", "Heart and blood pressure: mild inversion"],
        ["prone-pregnancy", "Pregnancy: lying on the stomach"],
        ["supine-pregnancy", "Pregnancy: lying on the back"],
        ["pregnancy-modify", "Pregnancy: modify"],
      ] as const) {
        await expect(badges.getByText(badge)).toHaveCount(pose.cautionFlags.includes(flag) ? 1 : 0);
      }
      await expect(page.getByRole("link", { name: "Read safety notes ›" }).first()).toHaveAttribute("href", "/safety");
    }
  });
});

test("a pose without a clip shows a still image, its note, and no player controls", async ({ page }) => {
  await openPose(page, "savasana");
  const still = page.locator(".viewer img");
  await expect(still).toBeVisible();
  expect(await still.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText("Animation coming later. Showing a still image.")).toBeVisible();
  await expect(page.locator(".pose-visual").getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("slider")).toHaveCount(0);
  // Resting works no muscles, so there is no empty label.
  await expect(page.getByText("Working muscles")).toHaveCount(0);

  await page.goto("/poses/chair-pose");
  await expect(page.getByText("Quads, Glutes, Core, Calves")).toBeVisible();
  await expect(page.getByText("Stretched muscles")).toHaveCount(0);
  await page.goto("/poses/staff-pose");
  await expect(page.getByRole("heading", { name: "Contraindications" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Caution flags" })).toHaveCount(0);
});

for (const [query, id, name, badge] of [
  ["legs up", "legs-up-the-wall", "Legs Up the Wall", "Heart and blood pressure: mild inversion"],
  ["garland", "garland-pose", "Supported Garland Pose", "Knee load"],
] as const) {
  test(`${id} is in the library with its cautions`, async ({ page }) => {
    await page.goto(`/poses?q=${query}`);
    await tiles(page).click();
    await page.getByRole("button", { name: "I understand — continue" }).click();
    await expect(heading(page, name)).toBeVisible();
    await expect(page.getByRole("list", { name: "Cautions" }).getByText(badge)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Contraindications" })).toBeVisible();
  });
}

test("Log practice needs the acknowledgement, survives a reload, and changes no review data", async ({ page }) => {
  await page.goto("/poses/tree-pose");
  await expect(page.getByRole("dialog", { name: "Before you practice" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Log practice" })).toHaveCount(0);
  await page.getByRole("button", { name: "I understand — continue" }).click();
  await expect(page.getByRole("link", { name: "Study this pose" })).toHaveAttribute("href", "/study?pose=tree-pose");

  // Review data that logging must leave alone.
  const card = { poseId: "tree-pose", state: "review", ease: 2.5, intervalDays: 6, dueAt: "2030-01-01T00:00:00.000Z" };
  const today = await page.evaluate(() => new Date().toLocaleDateString("en-CA"));
  await page.evaluate(
    ([card, day]) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("yoga-pose-trainer");
        open.onsuccess = () => {
          const tx = open.result.transaction(["cards", "reviewLog", "dailyStats"], "readwrite");
          tx.objectStore("cards").put(card);
          tx.objectStore("reviewLog").put({ poseId: "tree-pose", grade: "good" });
          tx.objectStore("dailyStats").put(day);
          tx.oncomplete = () => {
            open.result.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    [card, { date: today, reviews: 3, newIntroduced: 1, sessionsCompleted: 1 }] as const,
  );
  const reviewLog = await readStore(page, "reviewLog");

  await page.getByRole("button", { name: "Log practice" }).click();
  await expect(page.getByText("Practice saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(heading(page, "Tree Pose")).toBeVisible();
  expect(await readStore(page, "practiceLog")).toEqual([{ id: expect.any(String), date: today, kind: "pose" }]);
  expect(await readStore(page, "cards")).toEqual([card]);
  expect(await readStore(page, "reviewLog")).toEqual(reviewLog);
  expect(await readStore(page, "dailyStats")).toEqual([
    { date: today, reviews: 3, newIntroduced: 1, sessionsCompleted: 1, practiced: true },
  ]);
});

test("practice logged without IndexedDB is kept, and moves to IndexedDB when it works again", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("unblocked")) return;
    IDBFactory.prototype.open = () => {
      throw new Error("blocked");
    };
  });
  await openPose(page, "tree-pose");
  await page.getByRole("button", { name: "Log practice" }).click();
  await expect(page.getByText("Practice saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(heading(page, "Tree Pose")).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("ypt.fallback")!));
  expect(saved.practiceLog).toHaveLength(1);

  await page.evaluate(() => sessionStorage.setItem("unblocked", "yes"));
  await page.reload();
  await expect(heading(page, "Tree Pose")).toBeVisible();
  expect(await readStore(page, "practiceLog")).toEqual(saved.practiceLog);
  expect(await readStore(page, "dailyStats")).toMatchObject([{ practiced: true }]);
  expect(await page.evaluate(() => localStorage.getItem("ypt.fallback"))).toBeNull();
});

test("it says so when practice cannot be saved", async ({ page }) => {
  await page.addInitScript(() => {
    const blocked = () => {
      throw new Error("blocked");
    };
    IDBFactory.prototype.open = blocked;
    Storage.prototype.setItem = blocked;
  });
  await openPose(page, "tree-pose");
  await page.getByRole("button", { name: "Log practice" }).click();
  await expect(page.getByText("Couldn't save that on this device.")).toBeVisible();
  const banner = page.getByText("Your progress can't be saved in this browser mode. You can still study.");
  await expect(banner).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();
  await expect(banner).toHaveCount(0);
  await expect(page.getByText("Practice saved.", { exact: true })).toHaveCount(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`open sections, no results, and errors meet WCAG AA and fit, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    const check = async () => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(violations).toEqual([]);
      const size = page.viewportSize()!;
      await page.setViewportSize({ width: 320, height: 640 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
      await page.setViewportSize(size);
    };
    await openPose(page, "thread-the-needle");
    await openSections(page);
    await check();
    await page.goto("/poses?q=surfing&difficulty=3");
    await expect(page.getByText('No poses match "surfing".')).toBeVisible();
    await check();
    await page.route("**/content/poses.json", (route) => route.abort());
    await page.reload();
    await expect(heading(page, "We couldn't load the poses.")).toBeVisible();
    await check();
  });
}

test("the grid has 2, 3, 4, and 5 columns", async ({ page }) => {
  await page.goto("/poses");
  await expect(tiles(page)).toHaveCount(36);
  for (const [width, columns] of [[375, 2], [640, 3], [1024, 4], [1280, 5]] as const) {
    await page.setViewportSize({ width, height: 800 });
    const template = await page.locator(".pose-grid").evaluate((grid) => getComputedStyle(grid).gridTemplateColumns);
    expect(template.split(" ")).toHaveLength(columns);
  }
});
