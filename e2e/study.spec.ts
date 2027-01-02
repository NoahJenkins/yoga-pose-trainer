import { readFileSync } from "node:fs";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
import { PLACEHOLDER_STILL, type Pose } from "../src/content/schema";
import { readStore } from "./storage";
import { test } from "./test";

const heading = (page: Page, name: string | RegExp, level = 1) => page.getByRole("heading", { level, name });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const question = (page: Page) => heading(page, "What's this pose?", 2);
const progress = (page: Page) => page.getByRole("progressbar", { name: "Session progress" });
const grades = (page: Page) => page.getByRole("group", { name: "Rate your recall" }).getByRole("button");

async function study(page: Page, path: string) {
  await page.goto(path);
  await button(page, "I understand — continue").click();
  // The dialog goes when the acknowledgement is saved.
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
async function flip(page: Page, name: string) {
  await expect(question(page)).toBeVisible();
  await page.keyboard.press("Space");
  await expect(heading(page, new RegExp(`^${name}`), 2)).toBeFocused();
}
const stores = async (page: Page) => ({
  cards: await readStore(page, "cards"),
  reviewLog: await readStore(page, "reviewLog"),
  practiceLog: await readStore(page, "practiceLog"),
  dailyStats: await readStore(page, "dailyStats"),
});
const EMPTY = { cards: [], reviewLog: [], practiceLog: [], dailyStats: [] };

test("a new visitor starts with 5 poses, studies with the keyboard, and keeps the progress", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".starter li")).toHaveCount(10);
  await page.getByRole("link", { name: "Start with 5 poses" }).click();
  await expect(page.getByRole("dialog", { name: "Before you practice" })).toBeVisible();
  await button(page, "I understand — continue").click();

  await expect(page.getByText("Try to name the pose, then tap the card to reveal.")).toBeVisible();
  await expect(button(page, "Undo last rating")).toBeDisabled();
  // Ratings do nothing on the front.
  await page.keyboard.press("3");
  await expect(progress(page)).toHaveAttribute("aria-valuetext", "0 of 5 cards");

  await flip(page, "Mountain Pose");
  await expect(grades(page)).toHaveText([/Again\s*1 min/, /Hard\s*1 min/, /Good\s*10 min/, /Easy\s*4 d/]);
  await expect(button(page, "Good 10 min, review again in 10 minutes")).toBeVisible();
  // Space on the back rates nothing.
  await page.keyboard.press("Space");
  await expect(progress(page)).toHaveAttribute("aria-valuetext", "0 of 5 cards");
  await page.keyboard.press("1");
  await expect(progress(page)).toHaveAttribute("aria-valuetext", "0 of 5 cards");
  await expect(page.getByText("Rated Again.", { exact: true })).toBeVisible();

  for (const [i, [name, key]] of ([["Tabletop", "2"], ["Cat–Cow", "3"], ["Tree Pose", "4"], ["Warrior II", "3"]] as const).entries()) {
    await flip(page, name);
    await page.keyboard.press(key);
    await expect(progress(page)).toHaveAttribute("aria-valuetext", `${i + 1} of 5 cards`);
    // One message at a time.
    await expect(page.locator(".toast")).toHaveCount(1);
  }
  // The missed card comes back in the same session.
  await flip(page, "Mountain Pose");
  await page.keyboard.press("3");
  await expect(heading(page, "Session complete")).toBeFocused();
  await expect(page.getByText("You reviewed 5 poses.")).toBeVisible();
  await expect(page.getByText("Again 1 · Hard 1 · Good 3 · Easy 1")).toBeVisible();
  await expect(page.getByText("1-day streak")).toBeVisible();
  await expect(page.getByText("Next review: 4 poses in 1 minute")).toBeVisible();
  await expect.poll(() => readStore(page, "reviewLog")).toHaveLength(6);

  const saved = await stores(page);
  expect(saved.cards).toHaveLength(5);
  expect(saved.reviewLog.map(({ grade }) => grade)).toEqual(["again", "hard", "good", "easy", "good", "good"]);
  expect(saved.dailyStats).toMatchObject([{ reviews: 6, newIntroduced: 5, sessionsCompleted: 1, practiced: true }]);
  expect(saved.practiceLog).toHaveLength(6);

  await page.reload();
  await expect(heading(page, "You're all caught up.")).toBeVisible();
  await expect(page.getByText("You've learned today's new poses. Nice work.")).toBeVisible();
  expect(await stores(page)).toEqual(saved);
  await page.goto("/");
  await expect(heading(page, "Welcome back")).toBeVisible();
  await expect(page.getByRole("link", { name: "Start with 5 poses" })).toHaveCount(0);
  await expect(page.getByText("1-day streak")).toBeVisible();
});

test("due cards come back on a later day", async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 4, 10, 12) });
  await study(page, "/study?pose=tree-pose");
  await flip(page, "Tree Pose");
  await page.keyboard.press("4");
  await expect(page.getByText("Next review: 1 pose in 4 days")).toBeVisible();

  await page.clock.setFixedTime(new Date(2026, 4, 14, 8));
  await page.goto("/");
  await expect(heading(page, "1 pose due today", 2)).toBeVisible();
  await page.getByRole("link", { name: "Review 1 pose" }).click();
  await flip(page, "Tree Pose");
  await expect(grades(page)).toHaveText([/10 min/, /5 d/, /10 d/, /13 d/]);
});

test("Undo takes back only the last rating", async ({ page }) => {
  await study(page, "/study?deck=new");
  await flip(page, "Mountain Pose");
  await page.keyboard.press("1");
  await expect(question(page)).toBeVisible();
  await expect.poll(async () => (await stores(page)).reviewLog.length).toBe(1);

  // Z shows the card again on its back, as if nothing had happened.
  await page.keyboard.press("z");
  await expect(heading(page, /^Mountain Pose/, 2)).toBeFocused();
  await expect(progress(page)).toHaveAttribute("aria-valuetext", "0 of 5 cards");
  await expect(button(page, "Undo last rating")).toBeDisabled();
  await expect.poll(() => stores(page)).toEqual(EMPTY);

  await page.keyboard.press("3");
  await flip(page, "Tabletop");
  await expect.poll(async () => (await stores(page)).reviewLog.length).toBe(1);
  const afterFirst = await stores(page);
  await page.keyboard.press("4");
  await expect(progress(page)).toHaveAttribute("aria-valuetext", "2 of 5 cards");
  await button(page, "Undo last rating").click();
  await expect(heading(page, /^Tabletop/, 2)).toBeFocused();
  await page.keyboard.press("Control+z");
  await page.keyboard.press("z");
  await expect(heading(page, /^Tabletop/, 2)).toBeVisible();
  await expect.poll(() => stores(page)).toEqual(afterFirst);
});

test("Undo works after the last card, from the message and the summary", async ({ page }) => {
  await study(page, "/study?pose=tree-pose");
  await flip(page, "Tree Pose");
  for (const undo of [() => page.keyboard.press("z"), () => button(page, "Undo last rating").click()]) {
    await button(page, /^Easy/).click();
    await expect(heading(page, "Session complete")).toBeVisible();
    await expect.poll(async () => (await stores(page)).dailyStats).toMatchObject([{ sessionsCompleted: 1 }]);
    await undo();
    await expect(heading(page, /^Tree Pose/, 2)).toBeFocused();
    await expect.poll(() => stores(page)).toEqual(EMPTY);
  }
  await button(page, /^Good/).click();
  await page.locator(".toast").getByRole("button", { name: "Undo" }).click();
  await expect(heading(page, /^Tree Pose/, 2)).toBeFocused();
  await button(page, /^Good/).click();
  await page.getByRole("link", { name: "Back to pose" }).click();
  await expect(heading(page, "Tree Pose")).toBeVisible();
});

test("the full pose page and back keeps the card, and Undo keeps practice logged there", async ({ page }) => {
  await study(page, "/study");
  await flip(page, "Mountain Pose");
  await page.keyboard.press("3");
  await flip(page, "Tabletop");
  await page.getByRole("link", { name: "See full pose ›" }).click();
  await expect(heading(page, "Tabletop")).toBeVisible();
  await button(page, "Log practice").click();
  await expect(page.getByText("Practice saved.", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Back to study" }).click();
  await expect(heading(page, /^Tabletop/, 2)).toBeFocused();
  await expect(progress(page)).toHaveAttribute("aria-valuetext", "1 of 5 cards");

  await page.keyboard.press("z");
  await expect(heading(page, /^Mountain Pose/, 2)).toBeFocused();
  await expect.poll(async () => (await stores(page)).practiceLog).toMatchObject([{ kind: "pose" }]);
  expect(await stores(page)).toMatchObject({
    cards: [], reviewLog: [], dailyStats: [{ reviews: 0, newIntroduced: 0, practiced: true }],
  });

  await page.keyboard.press("p");
  await expect(heading(page, "Mountain Pose")).toBeVisible();
  // Leaving in another way ends the session.
  await page.goto("/study");
  await expect(question(page)).toBeVisible();
  await expect(button(page, "Undo last rating")).toBeDisabled();
});

test("ending a session asks first, and stopping for safety counts as practice", async ({ page }) => {
  await study(page, "/study");
  await expect(question(page)).toBeVisible();
  await page.keyboard.press("Escape");
  const dialog = page.getByRole("dialog", { name: "End this session?" });
  await expect(dialog).toBeVisible();
  // Keys belong to the dialog now.
  await page.keyboard.press("z");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(question(page)).toBeVisible();

  await button(page, "End session").click();
  await button(page, "Stop for safety").click();
  await expect(page.getByText("Practice saved. Take your time and rest.")).toBeVisible();
  await expect(page.getByText("1-day streak")).toBeVisible();
  expect((await stores(page)).practiceLog).toMatchObject([{ kind: "study", endedForSafety: true }]);

  await page.goto("/study");
  await flip(page, "Mountain Pose");
  await page.keyboard.press("3");
  await button(page, "End session").click();
  await dialog.getByRole("button", { name: "End session" }).click();
  await expect(heading(page, "Session ended")).toBeVisible();
  await expect(page.getByText("You reviewed 1 pose.")).toBeVisible();
  await expect(button(page, "Undo last rating")).toHaveCount(0);
});

test.describe("what is published", () => {
  test.use({ published: true });

  // In parts, so that they can run at the same time.
  for (const part of [0, 1, 2]) test(`every pose is a flash card, part ${part + 1}`, async ({ page, request }) => {
    const all: Pose[] = await (await request.get("/content/poses.json")).json();
    const poses = all.filter((_, i) => i % 3 === part);
    await study(page, "/study");
    for (const pose of poses) {
      await page.goto(`/study?pose=${pose.id}`);
      const card = page.locator(".flash-card");
      const note = card.getByText("Animation coming later. Showing a still image.");
      const safety = button(page, "Read safety notes ›");
      await expect(question(page)).toBeVisible();
      // The learner starts with the male body.
      const { animationUrl, posterUrl } = pose.media;
      if (animationUrl) await expect(note).toHaveCount(0);
      else await expect(note).toBeVisible();
      await expect(safety).toBeVisible();
      // Nothing on the front has the name: not the text, the picture, or the tab.
      const front = await page.locator("main").innerHTML();
      for (const name of [pose.name, pose.sanskritName, pose.sanskritSimple]) {
        expect(front, pose.id).not.toContain(name);
        expect(await page.title()).not.toContain(name);
      }
      if (animationUrl || posterUrl !== PLACEHOLDER_STILL) await expect(card.getByRole("img", { name: pose.altText })).toBeVisible();
      else await expect(card).toContainText(pose.altText);

      await button(page, "Show answer for this card").click();
      if (animationUrl) await expect(note).toHaveCount(0);
      else await expect(note).toBeVisible();
      await expect(safety).toBeVisible();
      await expect(card.getByRole("heading", { level: 2 })).toHaveText(pose.flashcardKeyInfo.front);
      const back = (await card.textContent())!;
      const texts = [...pose.flashcardKeyInfo.back, ...pose.modifications.map(({ text }) => text), ...pose.cautions];
      for (const text of texts) expect(back, pose.id).toContain(text);
      await expect(card.getByRole("list", { name: "Cautions" }).getByRole("listitem")).toHaveCount(pose.cautionFlags.length);
    }
  });
});

test.describe("what is published", () => {
  test.use({ published: true, reducedMotion: "reduce" });

  test("approved pictures show in the library, on the pose page, and on both sides of the card, for both bodies", async ({ page, request }) => {
    const all: Pose[] = await (await request.get("/content/poses.json")).json();
    const loaded = (image: Locator) => expect.poll(() => image.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth)).toBeGreaterThan(0);
    await study(page, "/study");
    for (const body of ["male", "female"] as const) {
      await page.evaluate((body) => localStorage.setItem("ypt.settings", JSON.stringify({ body })), body);
      await page.goto("/poses");
      for (const pose of all) {
        const { thumbnailUrl } = body === "male" ? pose.media : pose.media.female;
        await expect(page.locator(`.pose-grid a[href="/poses/${pose.id}"] img`), pose.id).toHaveAttribute("src", thumbnailUrl);
      }
      for (const { id, altText, media, name, sanskritName, sanskritSimple } of all) {
        const { posterUrl, keyframeStillUrls } = body === "male" ? media : media.female;
        if (posterUrl === PLACEHOLDER_STILL) continue;
        await page.goto(`/poses/${id}`);
        const still = page.locator(".viewer img");
        await expect(still).toHaveAttribute("alt", altText);
        expect([posterUrl, ...(keyframeStillUrls ?? [])]).toContain(await still.getAttribute("src"));
        await loaded(still);

        await page.goto(`/study?pose=${id}`);
        const picture = page.locator(".flash-card img");
        for (const side of ["front", "back"]) {
          await expect(picture, side).toHaveAttribute("src", posterUrl);
          await expect(picture).toHaveAttribute("alt", altText);
          await loaded(picture);
          if (side === "back") break;
          // The address of a picture has the id of the pose, which is the simple name of Savasana. No learner sees or hears it.
          const front = (await page.locator("main").innerHTML()).replace(/ src="[^"]*"/g, "");
          for (const word of [name, sanskritName, sanskritSimple]) expect(front.toLowerCase()).not.toContain(word.toLowerCase());
          await button(page, "Show answer for this card").click();
          // The brackets in "Low Lunge (Knee Down)" are part of the name, not of the pattern.
          await expect(heading(page, new RegExp(`^${name.replace(/[()]/g, "\\$&")}`), 2)).toBeVisible();
        }
      }
    }
  });
});

test("the safety notes open over a card without turning it", async ({ page }) => {
  await study(page, "/study?pose=tree-pose");
  await button(page, "Read safety notes ›").focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("dialog", { name: "Safety notes" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(question(page)).toBeVisible();
  // A tap on the picture, or on the 3D figure that takes its place, turns the card.
  await page.locator(".flash-card .card-tap").click();
  await expect(heading(page, /^Tree Pose/, 2)).toBeVisible();
});

test("an unknown pose says so", async ({ page }) => {
  await study(page, "/study?pose=surfing");
  await expect(heading(page, "We couldn't find that pose.")).toBeVisible();
});

test("a suspended pose stays out of sessions until it is resumed", async ({ page }) => {
  await study(page, "/poses/mountain-pose");
  await expect(page.getByRole("link", { name: "Study this pose" })).toHaveAttribute("href", "/study?pose=mountain-pose");
  await button(page, "Suspend from reviews").click();
  await expect(button(page, "Resume reviews")).toBeVisible();
  await page.goto("/study");
  await flip(page, "Tabletop");
  await page.goto("/poses/mountain-pose");
  await button(page, "Resume reviews").click();
  await expect(button(page, "Suspend from reviews")).toBeVisible();
  await page.goto("/study");
  await flip(page, "Mountain Pose");
});

test("data from before this version stays: the acknowledgement and logged practice", async ({ page }) => {
  await page.goto("/health.json");
  const practice = { id: "old", date: "2026-05-01", kind: "pose" };
  await page.evaluate(
    (practice) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("yoga-pose-trainer", 1);
        open.onupgradeneeded = () => {
          const db = open.result;
          db.createObjectStore("cards", { keyPath: "poseId" });
          const log = db.createObjectStore("reviewLog", { keyPath: "id", autoIncrement: true });
          log.createIndex("reviewedAt", "reviewedAt");
          log.createIndex("poseId", "poseId");
          db.createObjectStore("dailyStats", { keyPath: "date" }).put({
            date: practice.date, reviews: 0, newIntroduced: 0, sessionsCompleted: 0, practiced: true,
          });
          db.createObjectStore("practiceLog", { keyPath: "id" }).put(practice);
          const meta = db.createObjectStore("meta", { keyPath: "key" });
          meta.put({ key: "disclaimerVersion", value: 1 });
          meta.put({ key: "disclaimerAcceptedAt", value: "2026-05-01T10:00:00.000Z" });
        };
        open.onsuccess = () => {
          open.result.close();
          resolve();
        };
        open.onerror = () => reject(open.error);
      }),
    practice,
  );
  await page.goto("/study");
  await flip(page, "Mountain Pose");
  await page.keyboard.press("3");
  await expect.poll(() => readStore(page, "practiceLog")).toHaveLength(2);
  await page.keyboard.press("z");
  await expect.poll(() => readStore(page, "practiceLog")).toEqual([practice]);
  expect(await readStore(page, "meta")).toContainEqual({ key: "disclaimerAcceptedAt", value: "2026-05-01T10:00:00.000Z" });
});

test("without IndexedDB, progress is in localStorage and moves back later", async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("unblocked")) return;
    IDBFactory.prototype.open = () => {
      throw new Error("blocked");
    };
  });
  await study(page, "/study?pose=tree-pose");
  await flip(page, "Tree Pose");
  await page.keyboard.press("4");
  await expect(page.getByText("1-day streak")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("1-day streak")).toBeVisible();

  await page.evaluate(() => sessionStorage.setItem("unblocked", "yes"));
  await page.reload();
  await expect(page.getByText("1-day streak")).toBeVisible();
  expect(await stores(page)).toMatchObject({
    cards: [{ poseId: "tree-pose", intervalDays: 4 }], reviewLog: [{ grade: "easy" }],
    practiceLog: [{ kind: "study" }], dailyStats: [{ reviews: 1, newIntroduced: 1 }],
  });
  expect(await page.evaluate(() => localStorage.getItem("ypt.fallback"))).toBeNull();
});

test("an answer that cannot be saved says so, and the session goes on", async ({ page }) => {
  await study(page, "/study");
  await flip(page, "Mountain Pose");
  await page.evaluate(() => {
    const { put } = IDBObjectStore.prototype;
    Object.assign(window, { repair: () => (IDBObjectStore.prototype.put = put) });
    IDBObjectStore.prototype.put = () => {
      throw new Error("full");
    };
  });
  await page.keyboard.press("3");
  await expect(page.getByText("Couldn't save that answer on this device.")).toBeVisible();
  expect((await stores(page)).cards).toEqual([]);
  await page.evaluate(() => (window as unknown as { repair: () => void }).repair());
  await flip(page, "Tabletop");
  await page.keyboard.press("3");
  await expect.poll(async () => (await stores(page)).cards.length).toBe(2);
});

test("export, reset, and import", async ({ page }) => {
  await study(page, "/study");
  await flip(page, "Mountain Pose");
  await page.keyboard.press("4");
  await expect.poll(() => readStore(page, "reviewLog")).toHaveLength(1);
  await page.goto("/poses/tree-pose");
  await button(page, "Log practice").click();
  await expect(page.getByText("Practice saved.", { exact: true })).toBeVisible();
  const saved = await stores(page);

  await page.goto("/settings");
  await button(page, "More").first().click();
  const downloading = page.waitForEvent("download");
  await button(page, "Export progress").click();
  const download = await downloading;
  const today = await page.evaluate(() => new Date().toLocaleDateString("en-CA"));
  expect(download.suggestedFilename()).toBe(`yoga-progress-${today}.json`);
  const text = readFileSync(await download.path(), "utf8");
  const backup = JSON.parse(text);
  expect(backup).toMatchObject({ app: "yoga-pose-trainer", schemaVersion: 1, ...saved, settings: { newPerDay: 6 } });

  const file = page.getByLabel("Progress backup file");
  const upload = (content: string) =>
    file.setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(content) });
  for (const bad of ["not json", "{}", JSON.stringify({ ...backup, app: "x" }), JSON.stringify({ ...backup, cards: [{}] })]) {
    await upload(bad);
    await expect(page.getByText("That file isn't a progress backup from this app.")).toBeVisible();
    await expect(page.getByRole("group", { name: "Backup" })).toHaveCount(0);
  }
  expect(await stores(page)).toEqual(saved);

  await button(page, "Reset all progress").click();
  await button(page, "Cancel").click();
  expect(await stores(page)).toEqual(saved);
  await button(page, "Reset all progress").click();
  await button(page, "Reset everything").click();
  await expect(page.getByText("Your progress was reset.")).toBeVisible();
  expect(await stores(page)).toEqual(EMPTY);

  // Merge keeps the settings of this browser. Replace takes those of the backup.
  await button(page, "Fewer").first().click();
  await upload(text);
  await expect(page.getByText(/^Backup from .+: 1 pose studied, 1-day longest streak\.$/)).toBeVisible();
  expect(await stores(page)).toEqual(EMPTY);
  await button(page, "Merge with my progress").click();
  await expect(page.getByText("Your progress was merged.")).toBeVisible();
  expect(await stores(page)).toEqual(saved);
  await expect(page.getByRole("group", { name: "New poses per day" }).getByRole("status")).toHaveText("5");
  await upload(text);
  await button(page, "Replace my progress").click();
  await expect(page.getByText("Your progress was replaced.")).toBeVisible();
  await expect(page.getByRole("group", { name: "New poses per day" }).getByRole("status")).toHaveText("6");
  expect(await stores(page)).toEqual(saved);

  // The acknowledgement survives all of it.
  await page.goto("/study");
  await expect(question(page)).toBeVisible();
});

test("a backup on another device does not skip the disclaimer there", async ({ page }) => {
  await page.goto("/settings");
  const backup = {
    app: "yoga-pose-trainer", schemaVersion: 1, exportedAt: "2026-05-01T10:00:00.000Z", cards: [], reviewLog: [],
    dailyStats: [], settings: {}, meta: { disclaimerVersion: 1, disclaimerAcceptedAt: "2026-05-01T10:00:00.000Z" },
  };
  await page.getByLabel("Progress backup file").setInputFiles({
    name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)),
  });
  await button(page, "Replace my progress").click();
  await expect(page.getByText("Your progress was replaced.")).toBeVisible();
  await page.goto("/study");
  await expect(page.getByRole("dialog", { name: "Before you practice" })).toBeVisible();
});

test("study and motion settings persist and take effect", async ({ page }) => {
  await page.goto("/settings");
  for (let i = 0; i < 3; i++) await button(page, "Fewer").first().click();
  await page.getByLabel("Always reduce motion").check();
  await page.reload();
  await expect(page.getByLabel("Always reduce motion")).toBeChecked();
  await expect(page.getByRole("link", { name: "Safety notes", exact: true })).toHaveAttribute("href", "/safety");
  await expect(page.getByRole("link", { name: "Credits & licenses" })).toHaveAttribute("href", "/licenses");

  await study(page, "/study");
  await expect(progress(page)).toHaveAttribute("aria-valuetext", "0 of 2 cards");
  await flip(page, "Mountain Pose");
  await expect(page.locator(".flash-card")).toHaveCSS("animation-name", "crossfade");
});

test("the tab bar is hidden during a session", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const tabs = page.locator(".tab-bar");
  await expect(tabs).toBeVisible();
  await study(page, "/study?pose=tree-pose");
  await expect(question(page)).toBeVisible();
  await expect(tabs).toBeHidden();
  await expect(button(page, "Show answer for this card")).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Space");
  for (const grade of await grades(page).all()) await expect(grade).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("3");
  await expect(heading(page, "Session complete")).toBeVisible();
  await expect(tabs).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`study, summary, settings, and Home meet WCAG AA and fit, ${colorScheme}`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    const check = async () => {
      // The crossfade is not what people read.
      await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)));
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(violations).toEqual([]);
      const size = page.viewportSize()!;
      for (const [width, height] of [[320, 640], [640, 400]] as const) {
        await page.setViewportSize({ width, height });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      }
      await page.setViewportSize(size);
    };
    await study(page, "/study?pose=thread-the-needle");
    await expect(question(page)).toBeVisible();
    await check();
    await flip(page, "Thread the Needle");
    await check();
    await button(page, "End session").click();
    await check();
    await page.keyboard.press("Escape");
    await page.keyboard.press("1");
    await expect(page.locator(".toast")).toBeVisible();
    await check();
    await page.keyboard.press("Space");
    await page.keyboard.press("4");
    await expect(heading(page, "Session complete")).toBeVisible();
    await check();
    await page.goto("/settings");
    await button(page, "Reset all progress").click();
    await check();
    await page.keyboard.press("Escape");
    await page.goto("/");
    await expect(heading(page, "Welcome back")).toBeVisible();
    await check();
  });
}
