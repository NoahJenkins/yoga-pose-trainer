import { existsSync, readFileSync } from "node:fs";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, type Locator, type Page } from "@playwright/test";
import { withFixtures } from "../src/content/plugin";
import { clipRecords, type Pose } from "../src/content/schema";
import { buildContent, type MediaFile } from "../src/content/source";
import { markdown, test } from "./test";

/**
 * The site under test is the production build. These tests add the test clips of fixtures/ on the
 * way to the browser, with the same rules for approvals as the build.
 */
const media = withFixtures(
  JSON.parse(readFileSync("content/media.json", "utf8")),
  JSON.parse(readFileSync("fixtures/media.json", "utf8")),
);
const WARNING = "Don't do this — wrong form";
const HEAD = "Face the ceiling and keep your head still whenever your hips are lifted.";
const KNEES = "Keep your knees in line with your hips and above your ankles.";
const LABELS: Record<string, string> = { [HEAD]: "Head turned slightly", [KNEES]: "Knees slightly apart" };

// The browser draws WebGL without a graphics card here, which is slow, so draw no more pixels than needed.
test.use({ deviceScaleFactor: 1 });
test.slow();

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
const timeline = (page: Page) => page.getByRole("slider", { name: "Animation timeline" });
const viewer = (page: Page) => page.getByRole("region", { name: "Pose viewer" });
const legend = (page: Page) => viewer(page).locator(".legend");
const frame = async (page: Page) => Number(await timeline(page).inputValue());

/** Opens the test pose and returns the data files that it asked for. */
async function open(page: Page, change: (media: MediaFile) => void = () => {}, path = "/poses/bridge-pose") {
  const requests: string[] = [];
  const changed = structuredClone(media);
  change(changed);
  const { poses } = buildContent(markdown, changed);
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/data/")) requests.push(pathname);
  });
  await page.route("**/content/poses.json", (route) => route.fulfill({ json: poses }));
  await page.route(/\/(data\/clips|poses\/(bridge-pose|savasana))\//, (route) => {
    const path = `fixtures${new URL(route.request().url()).pathname}`;
    return existsSync(path) ? route.fulfill({ path }) : route.fulfill({ status: 404 });
  });
  await page.goto(path);
  await button(page, "I understand — continue").click();
  return requests;
}
async function openPaused(page: Page) {
  await open(page);
  await button(page, "Pause animation").click();
  await timeline(page).fill("150");
}

/** The 3D picture without the texts and buttons on top of it. */
const picture = (page: Page) =>
  viewer(page).locator("canvas").screenshot({ style: ".stage-top, .stage-bottom { visibility: hidden }" });

/** How many pixels of the 3D picture are red. */
async function redPixels(page: Page) {
  const image = (await picture(page)).toString("base64");
  return page.evaluate(async (image) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${image}`)).blob());
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i]! > data[i + 1]! + 70 && data[i]! > data[i + 2]! + 70) count++;
    return count;
  }, image);
}

/** Counts how often WebGL draws. */
async function countDraws(page: Page) {
  await page.addInitScript(() => {
    const { drawElements } = WebGL2RenderingContext.prototype;
    Object.assign(window, { draws: 0 });
    WebGL2RenderingContext.prototype.drawElements = function (...values) {
      (window as unknown as { draws: number }).draws++;
      return drawElements.apply(this, values);
    };
  });
  const draws = () => page.evaluate(() => (window as unknown as { draws: number }).draws);
  /** Draws in half a second. */
  return async () => {
    const before = await draws();
    await page.waitForTimeout(500);
    return (await draws()) - before;
  };
}

test.describe("what is published", () => {
  test.use({ published: true });

  test("home, the library, and poses without a clip do not load the 3D code or data", async ({ page, request }) => {
    const published: Pose[] = await (await request.get("/content/poses.json")).json();
    const { id } = published.find(({ media }) => !media.animationUrl && !media.female.animationUrl)!;
    const scripts: string[] = [];
    const data: string[] = [];
    page.on("request", (request) => {
      if (request.url().endsWith(".js")) scripts.push(request.url());
      if (request.url().includes("/data/")) data.push(request.url());
    });
    await page.goto("/");
    await page.goto("/poses");
    await expect(page.locator(".pose-grid a")).toHaveCount(published.length);
    await page.goto(`/poses/${id}`);
    await button(page, "I understand — continue").click();
    await expect(page.getByText("Animation coming later. Showing a still image.")).toBeVisible();
    expect(scripts.filter((url) => url.includes("stage"))).toEqual([]);
    expect(data).toEqual([]);

    // Only approved clips ship. Nothing of a draft does: no clip and no picture.
    const text = JSON.stringify(published);
    const recorded = buildContent(markdown, JSON.parse(readFileSync("content/media.json", "utf8")), { review: true }).poses;
    const isPublished = new Set(published.map(({ id }) => id));
    for (const { record } of recorded.filter(({ id }) => isPublished.has(id)).flatMap(clipRecords)) {
      if (!record.animationUrl) continue;
      const approved = record.animationStatus === "approved";
      expect(text.includes(record.animationUrl), record.animationUrl).toBe(approved);
      if (record.stillUrl) expect(text.includes(record.stillUrl), record.stillUrl).toBe(approved);
      const response = await request.get(record.animationUrl);
      expect((await response.body()).subarray(0, 4).toString() === "TTF1", record.animationUrl).toBe(approved);
    }

    // The same check does see the 3D code when a pose needs it.
    await page.unrouteAll();
    const stage = page.waitForRequest(/\/assets\/stage-.*\.js$/);
    await page.evaluate(() => indexedDB.deleteDatabase("yoga-pose-trainer"));
    await page.context().clearCookies();
    await page.goto("/");
    await open(page).catch(() => {});
    await stage;
  });
});

test("the note of a clip is next to the pose, in 3D and with reduced motion", async ({ page }) => {
  const [note, other] = ["Put the block on its low, wide side.", "Fold the blanket once."];
  const add = ({ poses }: MediaFile) => {
    const { male } = poses["bridge-pose"]!;
    male!.note = note;
    male!.modifications![0]!.note = other;
  };
  await open(page, add);
  await expect(viewer(page).getByText(note)).toBeVisible();
  await page.locator("details").evaluateAll((sections) => sections.forEach((section) => section.setAttribute("open", "")));
  await button(page, /^View with /).first().click();
  await expect(viewer(page).getByText(other)).toBeVisible();
  await expect(viewer(page).getByText(note)).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await viewer(page).getByRole("button", { name: "Back to default pose" }).click();
  await expect(viewer(page).getByText(note)).toBeVisible();
});

test("the note of a clip stays next to the still picture when 3D fails", async ({ page }) => {
  await page.addInitScript(() => (HTMLCanvasElement.prototype.getContext = () => null));
  await open(page, ({ poses }) => void (poses["bridge-pose"]!.male!.note = "Fold the blanket once."));
  await expect(page.getByText("3D view unavailable. Showing a still image.")).toBeVisible();
  await expect(viewer(page).getByText("Fold the blanket once.")).toBeVisible();
});

test("shows the poster until the 3D view is ready, without moving the page", async ({ page }) => {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/data/rigs/*.bin", async (route) => {
    await released;
    await route.continue();
  });
  await open(page);
  await expect(page.getByText("Loading 3D…")).toBeVisible();
  await expect(viewer(page).locator("img")).toHaveAttribute("src", "/poses/bridge-pose/male/poster.webp");
  const before = await viewer(page).locator(".stage").boundingBox();
  release();
  await expect(button(page, "Pause animation")).toBeVisible();
  await expect(viewer(page).locator("img")).toHaveCount(0);
  expect(await viewer(page).locator(".stage").boundingBox()).toEqual(before);
  await expect(viewer(page).getByRole("img")).toHaveAccessibleName(/^A figure lies on its back/);
});

test("plays the entrance once, then repeats only the hold", async ({ page }) => {
  // Notes every frame in the page itself, because this test may look only seconds later on a busy machine.
  await page.addInitScript(() => {
    const frames: number[] = [];
    Object.assign(window, { frames });
    const note = () => {
      const slider = document.querySelector<HTMLInputElement>("[aria-label='Animation timeline']");
      if (slider && Number(slider.value) !== frames.at(-1)) frames.push(Number(slider.value));
      requestAnimationFrame(note);
    };
    requestAnimationFrame(note);
  });
  const noted = () => page.evaluate(() => (window as unknown as { frames: number[] }).frames);
  const forget = () => page.evaluate(() => void (window as unknown as { frames: number[] }).frames.splice(0));
  await open(page);
  await expect.poll(async () => (await noted()).length).toBeGreaterThan(2);
  const [first, second] = await noted();
  expect(first).toBeLessThan(30);
  expect(second).toBeGreaterThan(first!);
  expect(second).toBeLessThan(90);

  // Until the hold has started again.
  await button(page, "Pause animation").click();
  await timeline(page).fill("205");
  await forget();
  await button(page, "Play animation").click();
  await expect.poll(async () => (await noted()).some((value) => value < 150)).toBe(true);
  const hold = await noted();
  expect(Math.min(...hold)).toBeGreaterThanOrEqual(90);
  expect(Math.max(...hold)).toBeLessThanOrEqual(210);

  await forget();
  await button(page, "Replay").click();
  await expect.poll(async () => (await noted()).some((value) => value < 90)).toBe(true);
});

test("playback bar: pause, scrub, count, step, speed, and breath", async ({ page }) => {
  await open(page);
  await button(page, "Pause animation").click();
  const paused = await frame(page);
  await page.waitForTimeout(300);
  expect(await frame(page)).toBe(paused);

  await timeline(page).fill("41");
  await expect(viewer(page).getByText("Frame 42 / 211")).toBeVisible();
  await expect(timeline(page)).toHaveAttribute("aria-valuetext", "Frame 42 of 211");
  await expect(viewer(page).getByText("Inhale", { exact: true })).toBeVisible();
  await timeline(page).fill("100");
  await expect(viewer(page).getByText("Exhale", { exact: true })).toBeVisible();

  await timeline(page).fill("0");
  for (const at of [30, 89, 90]) {
    await button(page, "Next step").click();
    expect(await frame(page)).toBe(at);
  }
  await expect(viewer(page).getByText(/^Step 3 of 4: Pose/)).toBeAttached();
  // The exit is separate from the timeline of the pose.
  await button(page, "Next step").click();
  await expect(viewer(page).getByText("Exit frame 120 / 120")).toBeVisible();
  await button(page, "Previous step").click();
  await expect(viewer(page).getByText("Frame 91 / 211")).toBeVisible();

  await button(page, "0.5×").click();
  await expect(button(page, "0.5×")).toHaveAttribute("aria-pressed", "true");
});

test("half speed plays half as fast", async ({ page }) => {
  await open(page);
  const advance = async () => {
    await button(page, "Pause animation").click();
    await timeline(page).fill("90");
    await button(page, "Play animation").click();
    await page.waitForTimeout(1500);
    await button(page, "Pause animation").click();
    const at = await frame(page);
    await button(page, "Play animation").click();
    return at - 90;
  };
  const full = await advance();
  await button(page, "0.5×").click();
  const half = await advance();
  expect(half).toBeGreaterThan(0);
  expect(half).toBeLessThan(full * 0.8);
});

test("scrubbing pauses, and letting go plays on", async ({ page }) => {
  await open(page);
  await expect(button(page, "Pause animation")).toBeVisible();
  await timeline(page).scrollIntoViewIfNeeded();
  const box = (await timeline(page).boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2);
  await page.mouse.down();
  await expect(button(page, "Play animation")).toBeVisible();
  await page.mouse.up();
  await expect(button(page, "Pause animation")).toBeVisible();
});

test("keyframes in the text move the viewer", async ({ page }) => {
  await open(page);
  await expect(button(page, "Pause animation")).toBeVisible();
  const section = page.locator("details", { hasText: "Keyframes" });
  if (await section.count()) await section.locator("summary").click();
  await page.getByRole("button", { name: /Entry \(inhale\)/ }).click();
  await expect(button(page, "Play animation")).toBeVisible();
  expect(await frame(page)).toBe(89);
});

test("loads only the chosen body, and remembers it", async ({ page }) => {
  const requests = await open(page);
  await expect(button(page, "Pause animation")).toBeVisible();
  expect(new Set(requests)).toEqual(
    new Set(["/data/clips/bridge-pose-male.bin", "/data/rigs/body-palm-male.json", "/data/rigs/body-palm-male.bin", "/data/skins/male.jpg"]),
  );
  await button(page, "Female").click();
  await expect(button(page, "Female")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "Pause animation")).toBeVisible();
  const female = requests.filter((url) => url.includes("female"));
  expect(new Set(female)).toEqual(
    new Set(["/data/clips/bridge-pose-female.bin", "/data/rigs/body-palm-female.json", "/data/rigs/body-palm-female.bin", "/data/skins/female.jpg"]),
  );
  expect(await redPixels(page)).toBeGreaterThan(500);
  await page.reload();
  await expect(button(page, "Female")).toHaveAttribute("aria-pressed", "true");
});

test("working muscles glow by default, and tags highlight one muscle", async ({ page }) => {
  await openPaused(page);
  await expect(legend(page)).toHaveText("Working muscles Glutes, Hamstrings, Core, Lower Back");
  const all = await redPixels(page);
  expect(all).toBeGreaterThan(500);

  const core = button(page, "Core, working muscle");
  const glutes = button(page, "Glutes, working muscle");
  // Hovering lasts as long as the pointer stays.
  await core.hover();
  await expect(legend(page)).toHaveText("Working: Core");
  await page.mouse.move(0, 0);
  await expect(legend(page)).toHaveText(/^Working muscles/);

  // A click keeps it. Hovering another muscle goes back to the kept one.
  await core.click();
  await expect(core).toHaveAttribute("aria-pressed", "true");
  await glutes.hover();
  await expect(legend(page)).toHaveText("Working: Glutes");
  await page.mouse.move(0, 0);
  await expect(legend(page)).toHaveText("Working: Core");
  await expect.poll(() => redPixels(page)).toBeLessThan(all * 0.6);
  await core.click();
  await page.mouse.move(0, 0);
  await expect(legend(page)).toHaveText(/^Working muscles/);
  await expect.poll(() => redPixels(page)).toBeGreaterThan(all * 0.9);

  // The keyboard does the same.
  await button(page, "Stretched muscles").focus();
  await page.keyboard.press("Tab");
  await expect(glutes).toBeFocused();
  await expect(legend(page)).toHaveText("Working: Glutes");
  await page.keyboard.press("Enter");
  await expect(glutes).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Shift+Tab");
  await expect(legend(page)).toHaveText(/^Working muscles/);
});

test("stretched muscles have their own view and pattern", async ({ page }) => {
  await openPaused(page);
  await expect(legend(page).locator(".swatch-stretched")).toHaveCount(0);
  await button(page, "Core, working muscle").click();
  await page.mouse.move(0, 0);
  await expect(legend(page)).toHaveText("Working: Core");
  await picture(page);
  const solid = await redPixels(page);
  await button(page, "Stretched muscles").click();
  await expect(legend(page)).toHaveText("Stretched muscles Hip Flexors, Core");
  await expect(legend(page).locator(".swatch-stretched")).toBeVisible();
  await expect(button(page, "Glutes, working muscle")).toHaveCount(0);
  await button(page, "Core, stretched muscle").click();
  await expect(legend(page)).toHaveText("Stretched: Core");
  // The same muscle, but striped instead of solid.
  await expect.poll(() => redPixels(page)).toBeLessThan(solid * 0.85);
  expect(await redPixels(page)).toBeGreaterThan(solid * 0.1);
});

async function expectWarning(page: Page, correction: string) {
  const warning = viewer(page).locator(".wrong-form");
  await expect(warning).toBeVisible();
  await expect(warning).toHaveText(`${WARNING}Mistake: ${LABELS[correction]}Correction: ${correction}`);
  // The warning and the name of the stressed area never cover the figure.
  // Both are measured at the same moment, because the warning can end between two calls.
  const [end, start] = await viewer(page).evaluate((element) => [
    element.querySelector(".stage-top:has(.wrong-form)")!.getBoundingClientRect().bottom,
    element.querySelector(".stage-canvas, .stage > img")!.getBoundingClientRect().top,
  ]);
  expect(start).toBeGreaterThanOrEqual(end!);
}

test("wrong form always shows the warning and the correction", async ({ page }) => {
  await open(page);
  await expect(button(page, "Correct form")).toHaveAttribute("aria-pressed", "true");
  await expect(viewer(page).locator(".wrong-form")).toHaveCount(0);
  // The warning does not wait for the clip.
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/data/clips/*wrong*", async (route) => {
    await released;
    await route.fallback();
  });
  await button(page, "Wrong form").click();
  await expectWarning(page, HEAD);
  await expect(page.locator("[role=status]", { hasText: `${WARNING}. Mistake: ${LABELS[HEAD]}. Correction: ${HEAD}` })).toBeAttached();
  release();
  await expect(legend(page)).toHaveText("Stressed area: neck");
  await expect(viewer(page).getByRole("img")).toHaveAccessibleName(
    `${WARNING}. ${HEAD} Turning the head while the hips are lifted.`,
  );
  // Muscles must not compete with the stressed area.
  await expect(button(page, "Working muscles")).toHaveCount(0);

  await button(page, "Knees slightly apart").click();
  await expect(button(page, "Knees slightly apart")).toHaveAttribute("aria-pressed", "true");
  await expectWarning(page, KNEES);
  await expect(legend(page)).toHaveText("Stressed area: knees");
  await expect(viewer(page).locator(".wrong-form")).toBeInViewport();
  await button(page, "Pause animation").click();
  await expectWarning(page, KNEES);
  await timeline(page).fill("20");
  await expectWarning(page, KNEES);
  await button(page, "Replay").click();
  await expectWarning(page, KNEES);

  // It stays until the last of the wrong form is gone, which takes 2.5 seconds. The page itself looks at every frame of
  // that time, because on a slow machine the warning can end between two calls from here.
  const leaving = viewer(page).evaluate(
    (element) =>
      new Promise<{ time: number; texts: string[]; gap: number }>((resolve) => {
        const correct = [...element.querySelectorAll("button")].find((each) => each.textContent === "Correct form")!;
        const texts = new Set<string>();
        let [start, last, gap] = [0, 0, Infinity];
        const look = () => {
          const warning = element.querySelector(".wrong-form");
          if (!warning) return resolve({ time: last - start, texts: [...texts], gap });
          if (correct.getAttribute("aria-pressed") === "true") {
            last = performance.now();
            start ||= last;
            texts.add(warning.textContent!);
            const top = element.querySelector(".stage-canvas")!.getBoundingClientRect().top;
            gap = Math.min(gap, top - warning.closest(".stage-top")!.getBoundingClientRect().bottom);
          }
          requestAnimationFrame(look);
        };
        look();
      }),
  );
  await button(page, "Back to correct form").click();
  await expect(button(page, "Correct form")).toHaveAttribute("aria-pressed", "true");
  await viewer(page).locator("canvas").scrollIntoViewIfNeeded();
  const { time, texts, gap } = await leaving;
  expect(time).toBeGreaterThan(1000);
  expect(texts).toEqual([`${WARNING}Mistake: ${LABELS[KNEES]}Correction: ${KNEES}`]);
  expect(gap).toBeGreaterThanOrEqual(0);
  await expect(viewer(page).locator(".wrong-form")).toHaveCount(0);
  await expect(legend(page)).toHaveText(/^Working muscles/);
});

test("wrong form changes the pose slowly and marks only its place", async ({ page }) => {
  await openPaused(page);
  const working = await redPixels(page);
  await button(page, "Wrong form").click();
  await button(page, "Knees slightly apart").click();
  // Still paused, so only the change of form moves the picture.
  await expect(legend(page)).toHaveText("Stressed area: knees");
  const early = await picture(page);
  await expect.poll(async () => (await picture(page)).equals(early)).toBe(false);
  await page.waitForTimeout(3000);
  // The knees are a smaller place than the working muscles.
  const spot = await redPixels(page);
  expect(spot).toBeGreaterThan(100);
  expect(spot).toBeLessThan(working * 0.8);
  expect(await frame(page)).toBe(150);
});

test("the text sections open wrong forms and modifications", async ({ page }) => {
  await open(page);
  await expect(button(page, "Pause animation")).toBeVisible();
  const show = async (title: string, target: Locator) => {
    const section = page.locator("details", { hasText: title }).filter({ has: page.getByRole("heading", { name: title }) });
    if ((await section.count()) && (await section.getAttribute("open")) === null) await section.locator("summary").click();
    await target.click();
  };
  await show("Common mistakes", button(page, "Show wrong form").nth(1));
  await expectWarning(page, KNEES);

  await show("Modifications", button(page, /^View with/));
  await expect(viewer(page).locator(".wrong-form")).toHaveCount(0);
  await expect(viewer(page).getByText("Props: Block, Bolster, Strap, Chair, Wall")).toBeVisible();
  await expect(page.getByText(/Use a supported bridge with a block/)).toBeVisible();
  await expect(button(page, "Wrong form")).toHaveCount(0);
  await expect(button(page, "Pause animation")).toBeVisible();
  await viewer(page).getByRole("button", { name: "Back to default pose" }).click();
  await expect(viewer(page).getByText(/^Props:/)).toHaveCount(0);
  await button(page, "Left side").click();
  await expect(button(page, "Left side")).toHaveAttribute("aria-pressed", "true");
  await expect(button(page, "Pause animation")).toBeVisible();
});

test("a rest pose plays without muscles to color, and has its stills", async ({ page }) => {
  const requests = await open(page, undefined, "/poses/savasana");
  await button(page, "Pause animation").click();
  await expect(viewer(page).locator("canvas")).toBeVisible();
  await expect(legend(page)).toHaveText("Resting pose");
  await expect(button(page, /muscle$/)).toHaveCount(0);
  await timeline(page).fill("150");
  expect(await redPixels(page)).toBe(0);
  await button(page, "Stretched muscles").click();
  await expect(legend(page)).toHaveText("Resting pose");
  expect(await redPixels(page)).toBe(0);
  expect(requests).toContain("/data/clips/savasana-male.bin");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(viewer(page).getByText("Keyframe 3 of 4")).toBeVisible();
  await expect(viewer(page).getByRole("img")).toHaveAttribute("src", "/poses/savasana/male/poster.webp");
});

test("a pose without approved mistakes has no wrong form", async ({ page }) => {
  const requests = await open(page, ({ mistakeVariants }) => {
    for (const id of ["bridge-pose__head-turned-slightly", "bridge-pose__knees-slightly-apart"]) {
      mistakeVariants[id]!.male!.animationStatus = "pending-review";
    }
  });
  await expect(button(page, "Pause animation")).toBeVisible();
  await expect(button(page, "Wrong form")).toHaveCount(0);
  await expect(button(page, "Show wrong form")).toHaveCount(0);
  await expect(page.getByText("Turning the head while the hips are lifted.")).toBeAttached();
  expect(requests.filter((url) => url.includes("wrong"))).toEqual([]);
});

test("a body without an approved clip shows the still image, and the other body plays", async ({ page }) => {
  const requests = await open(page, ({ poses }) => (poses["bridge-pose"]!.male!.animationStatus = "pending-review"));
  await expect(page.getByText("Animation coming later. Showing a still image.")).toBeVisible();
  await expect(viewer(page).locator("canvas")).toHaveCount(0);
  await expect(timeline(page)).toHaveCount(0);
  await expect(button(page, "Wrong form")).toHaveCount(0);
  expect(requests).toEqual([]);
  await button(page, "Female").click();
  await expect(button(page, "Pause animation")).toBeVisible();
});

/** Counts the animation frames that the page has asked for and not yet got. `delay` makes every frame that much slower. */
async function countPendingFrames(page: Page, delay = 0) {
  await page.addInitScript((delay) => {
    const [request, cancel] = [window.requestAnimationFrame.bind(window), window.cancelAnimationFrame.bind(window)];
    const pending = new Set<number>();
    Object.assign(window, { pendingFrames: pending });
    window.requestAnimationFrame = (callback) => {
      const id = request((time) => {
        const run = (time: number) => {
          // A frame that was cancelled during the delay does not run.
          if (pending.delete(id)) callback(time);
        };
        if (delay) setTimeout(() => run(performance.now()), delay);
        else run(time);
      });
      pending.add(id);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      pending.delete(id);
      cancel(id);
    };
  }, delay);
}

/**
 * The 3D picture when the camera has come to rest. The player asks for a next frame until then. After a drag that takes
 * some 50 frames, so on a slow machine wait for the frames, and take no pictures that slow them down.
 */
async function still(page: Page) {
  await page.waitForFunction(
    () => (window as unknown as { pendingFrames: Set<number> }).pendingFrames.size === 0,
    undefined,
    { polling: 100, timeout: 300_000 },
  );
  return picture(page);
}

async function drag(page: Page, button: "left" | "right") {
  const box = (await viewer(page).locator("canvas").boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down({ button });
  await page.mouse.move(x + 60, y + 20, { steps: 4 });
  await page.mouse.up({ button });
}

test("a picture of the camera at rest waits for the last frame, also when frames are slow", async ({ page }) => {
  await countPendingFrames(page, 400);
  await openPaused(page);
  await viewer(page).locator("canvas").scrollIntoViewIfNeeded();
  await drag(page, "left");
  const rest = await still(page);
  await page.waitForTimeout(2000);
  expect((await picture(page)).equals(rest)).toBe(true);
});

test("the camera turns by pointer, never pans or turns by itself, and resets", async ({ page }) => {
  await countPendingFrames(page);
  await openPaused(page);
  const canvas = viewer(page).locator("canvas");
  await canvas.scrollIntoViewIfNeeded();
  const settled = () => still(page);
  const home = await settled();
  // Nothing turns by itself.
  await page.waitForTimeout(300);
  expect((await picture(page)).equals(home)).toBe(true);

  await drag(page, "right");
  expect((await settled()).equals(home)).toBe(true);
  await drag(page, "left");
  expect((await settled()).equals(home)).toBe(false);
  await button(page, "Reset view").click();
  expect((await settled()).equals(home)).toBe(true);
});

test("the camera turns, zooms within limits, and resets by keyboard", async ({ page }) => {
  await countPendingFrames(page);
  await openPaused(page);
  const settled = () => still(page);
  const home = await settled();
  await viewer(page).getByRole("group", { name: /^3D view/ }).focus();
  for (const keys of [["ArrowRight"], ["ArrowUp"], ["+", "+"], ["-", "-"]]) {
    for (const key of keys) await page.keyboard.press(key);
    expect((await settled()).equals(home), keys[0]).toBe(false);
    await page.keyboard.press("r");
    expect((await settled()).equals(home)).toBe(true);
  }
  // The zoom has an end.
  for (let i = 0; i < 12; i++) await page.keyboard.press("+");
  const near = await settled();
  for (let i = 0; i < 5; i++) await page.keyboard.press("+");
  expect((await settled()).equals(near)).toBe(true);
});

test("playback keys work in the viewer, and buttons keep their own keys", async ({ page }) => {
  await openPaused(page);
  const view = viewer(page).getByRole("group", { name: /^3D view/ });
  await view.focus();
  await page.keyboard.press("k");
  await expect(button(page, "Pause animation")).toBeVisible();
  await page.keyboard.press(" ");
  await expect(button(page, "Play animation")).toBeVisible();
  await page.keyboard.press(",");
  await expect.poll(() => frame(page)).toBeLessThanOrEqual(90);
  await page.keyboard.press("[");
  await expect(button(page, "0.5×")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("]");
  await expect(button(page, "1×")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Play animation").focus();
  await page.keyboard.press(" ");
  await expect(button(page, "Pause animation")).toBeVisible();
  await button(page, "Pause animation").click();
  await timeline(page).fill("100");
  await timeline(page).press("ArrowRight");
  expect(await frame(page)).toBe(101);
  await timeline(page).press("Home");
  expect(await frame(page)).toBe(0);
});

test("draws only while it can be seen, and not after leaving the page", async ({ page }) => {
  const draws = await countDraws(page);
  await open(page);
  await expect(button(page, "Pause animation")).toBeVisible();
  await expect.poll(draws).toBeGreaterThan(0);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.locator(".viewer").evaluate((element) => (element.style.marginTop = "-5000px"));
  await expect.poll(draws).toBe(0);
  await page.locator(".viewer").evaluate((element) => (element.style.marginTop = ""));
  await viewer(page).scrollIntoViewIfNeeded();
  await expect.poll(draws).toBeGreaterThan(0);

  const show = (state: string) =>
    page.evaluate((state) => {
      Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  await show("hidden");
  await expect.poll(draws).toBe(0);
  await show("visible");
  await expect.poll(draws).toBeGreaterThan(0);

  await page.getByRole("link", { name: "Back to poses" }).click();
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(await draws()).toBe(0);
});

test("reduced motion shows still frames with steps", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requests = await open(page);
  const still = viewer(page).getByRole("img");
  await expect(page.getByText("Reduced motion: showing still frames.")).toBeVisible();
  await expect(viewer(page).getByText("Keyframe 3 of 4")).toBeVisible();
  await expect(still).toHaveAttribute("src", "/poses/bridge-pose/male/keyframe-3.webp");
  await button(page, "Previous step").click();
  await expect(still).toHaveAttribute("src", "/poses/bridge-pose/male/keyframe-2.webp");
  await expect(viewer(page).getByText(/^Step 2 of 4: Entry/)).toBeVisible();
  await button(page, "Previous step").press(".");
  await expect(viewer(page).getByText("Keyframe 3 of 4")).toBeVisible();

  await button(page, "Hip Flexors, stretched muscle").or(button(page, "Stretched muscles")).click();
  await button(page, "Hip Flexors, stretched muscle").click();
  await expect(legend(page)).toHaveText("Stretched: Hip Flexors");

  await button(page, "Wrong form").click();
  await expectWarning(page, HEAD);
  await expect(still).toHaveAttribute("src", "/poses/bridge-pose/male/head-turned-slightly.webp");
  await expect(still).toHaveAccessibleName(new RegExp(`^${WARNING}. ${HEAD}`));
  await button(page, "Correct form").click();
  await expect(viewer(page).locator(".wrong-form")).toHaveCount(0);

  await button(page, "Female").click();
  await expect(still).toHaveAttribute("src", "/poses/bridge-pose/female/keyframe-3.webp");
  await expect(viewer(page).locator("canvas")).toHaveCount(0);
  await expect(button(page, "Play animation")).toHaveCount(0);
  expect(requests).toEqual([]);
});

for (const [cause, breakIt] of [
  [
    "WebGL is missing",
    (page: Page) =>
      page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null;
      }),
  ],
  ["the body does not load", (page: Page) => page.route("**/data/rigs/**", (route) => route.abort())],
] as const) {
  test(`shows a still image when ${cause}`, async ({ page }) => {
    await breakIt(page);
    await open(page);
    await expect(page.getByText("3D view unavailable. Showing a still image.")).toBeVisible();
    await expect(viewer(page).getByRole("img")).toHaveAttribute("src", "/poses/bridge-pose/male/poster.webp");
    await expect(viewer(page).getByRole("button")).toHaveCount(0);
    await expect(viewer(page).getByText("Hip Flexors, Core")).toBeVisible();
    await page.getByRole("button", { name: "Log practice" }).click();
    await expect(page.getByText("Practice saved.", { exact: true })).toBeVisible();
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`the viewer is white, meets WCAG AA, and fits, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openPaused(page);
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
    await expect(viewer(page)).toHaveCSS("background-color", "rgb(255, 255, 255)");
    await check();
    for (const control of await viewer(page).getByRole("button").all()) {
      const box = (await control.boundingBox())!;
      expect(Math.min(box.width, box.height), await control.innerText()).toBeGreaterThanOrEqual(44);
    }
    await button(page, "Wrong form").click();
    await expectWarning(page, HEAD);
    await check();
  });
}

test("a flash card shows the breathing hold on both sides, without controls or the name", async ({ page }) => {
  await open(page, undefined, "/study?pose=bridge-pose");
  const card = page.locator(".flash-card");
  const canvas = card.locator("canvas");
  await expect(card.getByText("Loading 3D…")).toHaveCount(0);
  await expect(canvas).toBeVisible();
  await expect(card).not.toContainText("Bridge");
  await expect(card).toContainText("Working muscles");
  await expect(card.getByText(/^(Inhale|Exhale)$/)).toBeVisible();
  // The body choice and the names of the muscles never cover the figure.
  const uncovered = async () => {
    const top = (await card.locator(".stage-top").boundingBox())!;
    const picture = (await card.locator(".stage-canvas").boundingBox())!;
    expect(picture.y).toBeGreaterThanOrEqual(top.y + top.height);
    expect(picture.height).toBeGreaterThan(100);
  };
  await uncovered();
  await expect(card.getByText("Animation coming later")).toHaveCount(0);
  await expect(card.getByRole("slider")).toHaveCount(0);
  await expect(card.getByRole("button")).toHaveText(["Male", "Female"]);

  // Turning the figure or choosing a body does not turn the card.
  const box = (await canvas.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y, { steps: 3 });
  await page.mouse.up();
  await button(page, "Female").click();
  await expect(button(page, "Female")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "What's this pose?" })).toBeVisible();
  await expect(card.getByText("Loading 3D…")).toHaveCount(0);

  await canvas.click({ position: { x: box.width / 2, y: box.height / 2 } });
  await expect(page.getByRole("heading", { name: /^Bridge Pose/ })).toBeVisible();
  await expect(canvas).toBeVisible();
  await expect(card.getByText(/^(Inhale|Exhale)$/)).toBeVisible();
  await expect(uncovered).toPass();
});

test("a flash card without 3D shows the still, and loads no clip", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("ypt.settings", JSON.stringify({ show3dOnCards: false })));
  const requests = await open(page, undefined, "/study?pose=bridge-pose");
  const still = page.locator(".flash-card img");
  await expect(still).toHaveAttribute("src", /poster\.webp$/);
  await expect(still).toHaveAttribute("alt", /^A figure lies on its back/);
  await still.click();
  await expect(page.getByRole("heading", { name: /^Bridge Pose/ })).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(requests).toEqual([]);
});
