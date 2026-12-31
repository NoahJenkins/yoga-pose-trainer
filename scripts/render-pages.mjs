/**
 * Takes a picture of every state of the pose page and the Study card, at desktop and phone size, with the drafts that wait
 * for review:
 *   npm run review:pages                          every clip on both bodies, the Study cards, and the states
 *   npm run review:pages -- <pose id> ...         only these poses
 *   npm run review:pages -- --states              only the states: loading, slow loading, errors, and the site without drafts
 * The pictures go to review/renders/pages/, which Git ignores. The files overview-*.png show all of them, by pose and size. It needs no secret: the drafts are in this repository.
 */
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const root = join(import.meta.dirname, "..");
const folder = join(root, "review/renders/pages");
const only = process.argv.slice(2).filter((option) => !option.startsWith("--"));
const onlyStates = process.argv.includes("--states");
const SIZES = { desktop: { width: 1280, height: 900 }, phone: { width: 390, height: 844 } };
const SLOW = 60_000;

/** A server of the site in one mode: "review" has the drafts, and "production" is what learners get. */
async function serve(mode) {
  const server = await createServer({
    root, mode, logLevel: "error", cacheDir: `node_modules/.vite-pages/${mode}`,
    server: { host: "127.0.0.1", port: 20000 + Math.floor(Math.random() * 20000), hmr: false, watch: null },
  });
  return server.listen();
}
const [server, released] = await Promise.all(["review", "production"].map(serve));
const { buildContent } = await server.ssrLoadModule("/src/content/source.ts");
const { availableClips } = await server.ssrLoadModule("/src/viewer/clips.ts");
const text = (path) => readFileSync(join(root, path), "utf8");
const content = (options) => buildContent(text("content/poses.md"), JSON.parse(text("content/media.json")), options).poses;
const learners = content();
const poses = content({ review: true })
  .filter((pose) => pose.media.animationUrl && (only.length === 0 || only.includes(pose.id)));

const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });
const button = (page, name) => page.getByRole("button", { name, exact: true });
const note = (page, words) => page.getByText(words, { exact: true }).first().waitFor({ timeout: SLOW });
const taken = [];

/** Opens a page as a new visitor. `prepare` changes the browser before the page loads. */
async function visit(size, path, prepare = () => {}, options = {}, from = server) {
  const context = await browser.newContext({ viewport: SIZES[size], ...options });
  const page = await context.newPage();
  page.on("pageerror", (error) => console.error(`${path}, ${size}: ${error}`));
  await prepare(page);
  await page.goto(`${from.resolvedUrls.local[0]}${path}`);
  await button(page, "I understand — continue").click({ timeout: SLOW });
  return page;
}
async function shoot(page, size, name, part = page.getByRole("region", { name: "Pose viewer" })) {
  await part.evaluate((element) => element.scrollIntoView({ block: "start" }));
  await page.screenshot({ path: join(folder, `${name}-${size}.png`) });
  taken.push({ name, size });
}
/** Waits for the clip, stops it, and shows the first frame of the hold. */
async function held(page, record) {
  await page.waitForTimeout(300); // after a click, the old clip goes first
  const timeline = page.getByRole("slider", { name: "Animation timeline" });
  await timeline.waitFor({ timeout: SLOW });
  // A clip that follows a stopped one does not play by itself.
  if (await button(page, "Pause animation").isVisible()) await button(page, "Pause animation").click();
  await timeline.fill(String(record.clips.hold.startFrame));
}

async function forms(size, pose, body) {
  const media = body === "male" ? pose.media : pose.media.female;
  const { mirrored, modifications, mistakes } = availableClips(pose, body, true);
  const name = (form) => `${pose.id}-${body}-${form}`;
  const chooseBody = async (page) => {
    if (body === "female") await button(page, "Female").click({ timeout: SLOW });
  };
  const page = await visit(size, `poses/${pose.id}`);
  await chooseBody(page);
  await held(page, media);
  await shoot(page, size, name("correct"));
  if (pose.targetMuscles.stretched.length) {
    await button(page, "Stretched muscles").click();
    await shoot(page, size, name("stretched"));
    await button(page, "Working muscles").click();
  }
  if (mistakes.length) await button(page, "Wrong form").click();
  for (const mistake of mistakes) {
    await button(page, mistake.label).click();
    await page.locator(".wrong-form").filter({ hasText: mistake.correction }).waitFor({ timeout: SLOW });
    // The body goes slowly into the wrong form, and slower on a busy computer.
    await page.locator(`.stage canvas[data-form="${mistake.id}"]`).waitFor({ timeout: SLOW });
    await shoot(page, size, name(mistake.id.replace(`${pose.id}__`, "wrong-")));
  }
  if (mistakes.length) await button(page, "Back to correct form").click();
  if (mirrored) {
    await button(page, "Left side").click();
    await held(page, media.mirrored);
    await shoot(page, size, name("left"));
    await button(page, "Right side").click();
  }
  for (const record of modifications) {
    // On a phone, the text sections are closed at first.
    await page.locator("details").evaluateAll((sections) => sections.forEach((section) => (section.open = true)));
    await button(page, `View ${record.props?.length ? `with ${record.props.join(", ")}` : "modification"}`).click();
    await held(page, record);
    await shoot(page, size, name(`modification-${record.modificationIndex + 1}`));
  }
  await page.context().close();

  const quiet = await visit(size, `poses/${pose.id}`, undefined, { reducedMotion: "reduce" });
  await chooseBody(quiet);
  await quiet.waitForLoadState("networkidle");
  await shoot(quiet, size, name("reduced-motion"));
  await quiet.context().close();
}

/** Both sides of the Study card. */
async function card(size, pose, body, from = server, name = `${pose.id}-${body}-study-card`) {
  const page = await visit(size, `study?pose=${pose.id}`, undefined, undefined, from);
  const flashCard = page.locator(".flash-card");
  const ready = async () => {
    if (from === released) return;
    await flashCard.locator("canvas").waitFor({ timeout: SLOW });
    await flashCard.getByText("Loading 3D…").waitFor({ state: "detached", timeout: SLOW });
  };
  await ready();
  if (body === "female") await button(page, "Female").click({ timeout: SLOW });
  await page.waitForLoadState("networkidle");
  await ready();
  await shoot(page, size, `${name}-front`, flashCard);
  await button(page, "Show answer for this card").click();
  await page.getByRole("group", { name: "Rate your recall" }).waitFor({ timeout: SLOW });
  await ready();
  await page.waitForTimeout(600); // the card turns
  await shoot(page, size, `${name}-back`, flashCard);
  await page.context().close();
}

/** What learners get: a pose without an approved clip, on its page and on a Study card. */
async function withoutClip(size) {
  const pose = learners.find(({ media }) => !media.animationUrl);
  if (!pose) return;
  const page = await visit(size, `poses/${pose.id}`, undefined, undefined, released);
  await note(page, "Animation coming later. Showing a still image.");
  await shoot(page, size, "state-released-site-no-clip");
  await page.context().close();
  await card(size, pose, "male", released, "state-released-site-no-clip-study-card");
}

/** One picture of many, so that a few files show every combination. */
async function overview(name, pictures, size) {
  const width = size === "phone" ? 260 : 620;
  const columns = size === "phone" ? 7 : 3;
  const page = await browser.newPage({ viewport: { width: columns * width, height: 800 } });
  const cells = pictures.map((picture) => {
    const data = readFileSync(join(folder, `${picture}-${size}.png`)).toString("base64");
    return `<figure><figcaption>${picture}</figcaption><img src="data:image/png;base64,${data}"></figure>`;
  });
  await page.setContent(`<style>body{margin:0;display:grid;grid-template-columns:repeat(${columns},1fr);font:12px sans-serif}
    figure{margin:0;padding:4px}img{width:100%}</style>${cells.join("")}`);
  await page.screenshot({ path: join(folder, `overview-${name}-${size}.png`), fullPage: true });
  await page.close();
}

const UNAVAILABLE = "3D view unavailable. Showing a still image.";
/** [name, what goes wrong before the page loads, the words that show it, what goes wrong later] */
const STATES = [
  ["loading", (page) => page.route("**/data/rigs/**", () => {}), "Loading 3D…"],
  ["loading-slow", (page) => page.route("**/data/rigs/**", () => {}), "Taking a while. You can keep reading."],
  ["no-webgl", (page) => page.addInitScript(() => (HTMLCanvasElement.prototype.getContext = () => null)), UNAVAILABLE],
  ["body-does-not-load", (page) => page.route("**/data/rigs/**", (route) => route.abort()), UNAVAILABLE],
  ["clip-does-not-load", (page) => page.route("**/data/clips/**", (route) => route.fulfill({ status: 404 })), UNAVAILABLE],
  ["webgl-stops", undefined, UNAVAILABLE, async (page) => {
    await button(page, "Pause animation").waitFor({ timeout: SLOW });
    await page.locator(".stage canvas").evaluate((canvas) => canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
  }],
];

const jobs = [];
for (const size of Object.keys(SIZES)) {
  if (!onlyStates) for (const pose of poses) for (const body of ["male", "female"]) {
    jobs.push(() => forms(size, pose, body), () => card(size, pose, body));
  }
  if (only.length === 0) {
    jobs.push(() => withoutClip(size));
    for (const [name, before, words, after] of STATES) {
      jobs.push(async () => {
        const page = await visit(size, `poses/${poses[0].id}`, before);
        await after?.(page);
        await note(page, words);
        await shoot(page, size, `state-${name}`);
        await page.context().close();
      });
    }
  }
}
if (jobs.length === 0) throw new Error(`No draft or approved clip for ${only.join(", ")}`);
if (only.length === 0 && !onlyStates) rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });
try {
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) await job();
  }));
  for (const size of Object.keys(SIZES)) {
    for (const group of [...poses.map(({ id }) => id), "state"]) {
      const names = taken.filter((picture) => picture.size === size && picture.name.startsWith(`${group}-`)).map(({ name }) => name).sort();
      if (names.length) await overview(group, names, size);
    }
  }
} finally {
  await browser.close();
  await Promise.all([server.close(), released.close()]);
}
console.log(`${taken.length} pictures in review/renders/pages/`);
