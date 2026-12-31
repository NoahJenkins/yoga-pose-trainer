import "../tokens.css";
import { clipId, type Body } from "../viewer/clips";
import { createStage } from "../viewer/stage";
import type { MuscleView, Share } from "../vendor/talktofit/player";

/** Draws the pictures for the safety review, and the stills. scripts/render-review.mjs calls this page. */

export interface Shot {
  url: string;
  body: Body;
  /** Shown instead of the correct form. */
  wrong?: { id: string; url: string; region: string };
  muscles: Partial<Record<MuscleView, Share[]>>;
  /** The frame of each of Wanda's keyframes. */
  keyframes?: [label: string, frame: number][];
}

const VIEWS = [
  ["Front", 0, 8],
  ["Side", 90, 8],
  ["Three-quarter", 35, 12],
] as const;

/** A mark on the back shows from here only, so the sheets of the wrong forms have this view too. */
const BACK = ["Back", 180, 8] as const;

const [WIDTH, HEIGHT] = [400, 300];

const host = document.getElementById("host")!;
const { player } = createStage(host, () => {});

async function open({ url, body, wrong, muscles }: Shot, width: number, height: number) {
  Object.assign(host.style, { width: `${width}px`, height: `${height}px` });
  // The player follows the new size on the next frame.
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await player.load(clipId(url), body);
  player.pause();
  player.highlight(muscles);
  if (wrong) {
    await player.addForm(wrong.id, clipId(wrong.url), body);
    player.compare({ id: wrong.id, region: wrong.region }, true);
  }
}

async function picture() {
  const image = new Image();
  image.src = player.picture();
  await image.decode();
  return image;
}

async function draw(title: string[], columns: number, cells: { label: string; frame: number; view: readonly [string, number, number] }[]) {
  const [width, height, top, line] = [WIDTH, HEIGHT, 24 * title.length + 24, 24];
  const canvas = document.createElement("canvas");
  canvas.width = columns * width;
  canvas.height = top + Math.ceil(cells.length / columns) * (height + line);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#1f2a26";
  context.font = "600 16px system-ui, sans-serif";
  title.forEach((text, i) => context.fillText(text, 12, 28 + 24 * i));
  for (const [i, { label, frame, view }] of cells.entries()) {
    player.seek(frame);
    player.face(view[1], view[2]);
    const [x, y] = [(i % columns) * width, top + Math.floor(i / columns) * (height + line)];
    context.fillText(`${label} · ${view[0]} · frame ${frame + 1}`, x + 12, y + 16);
    context.drawImage(await picture(), x, y + line, width, height);
  }
  return canvas.toDataURL("image/webp", 0.8);
}

const page = {
  /** The start, every keyframe, and the middle of each segment, from three sides. */
  async sheet(shot: Shot, title: string[]) {
    await open(shot, WIDTH, HEIGHT);
    const { enter, hold, exit } = player.segments;
    const middle = ([from, to]: [number, number]) => Math.round((from + to) / 2);
    const moments: [string, number][] = [
      ["Start", enter[0]],
      ["On the way in", middle(enter)],
      ["Held pose", hold[0]],
      ["Middle of the hold", middle(hold)],
      ...(exit ? ([["On the way out", middle(exit)], ["End", exit[1]]] as [string, number][]) : []),
      // A keyframe is the end of its movement, so the last one of the entrance is the held pose.
      ...(shot.keyframes ?? []).filter(([, frame]) => ![middle(enter), enter[1], hold[0], hold[1], exit?.[1]].includes(frame)),
    ];
    moments.sort(([, a], [, b]) => a - b);
    const views = shot.wrong ? [...VIEWS, BACK] : VIEWS;
    return draw(title, views.length, moments.flatMap(([label, frame]) => views.map((view) => ({ label, frame, view }))));
  },
  /** Frames in the order they play: from the entrance into the hold, then twice over the seam of the hold. */
  async loop(shot: Shot, title: string[]) {
    await open(shot, WIDTH, HEIGHT);
    const { enter, hold } = player.segments;
    const quarter = Math.floor((hold[1] - hold[0]) / 4);
    const round = [quarter, 2 * quarter, 3 * quarter].map((at) => hold[0] + at);
    const seam = [hold[1] - 2, hold[1] - 1, hold[0], hold[0] + 1];
    const frames = [enter[1] - 1, enter[1], hold[0], hold[0] + 1, ...round, ...seam, ...round, ...seam];
    return draw(title, 6, frames.map((frame, i) => ({ label: `${i + 1}`, frame, view: VIEWS[2] })));
  },
  /** One still in the clip's own view, which has room for the whole movement. */
  async still(shot: Shot, frame: number, size: number) {
    await open(shot, size, size);
    player.seek(frame);
    return player.picture("image/webp", 0.85);
  },
  /** A small still, close around the figure. */
  async thumbnail(shot: Shot, frame: number, size: number) {
    await open(shot, 2 * size, 2 * size);
    player.seek(frame);
    const image = await picture();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const width = (canvas.width = canvas.height = image.width);
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, width, width);
    let [left, right, top, bottom] = [width, 0, width, 0];
    for (let i = 0; i < width * width; i++) {
      if (data[4 * i]! > 225) continue; // the background, a wall, or a shadow
      const [x, y] = [i % width, Math.floor(i / width)];
      [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
    }
    const side = Math.min(width, 1.16 * Math.max(right - left, bottom - top));
    const from = (low: number, high: number) => Math.min(width - side, Math.max(0, (low + high - side) / 2));
    const [x, y] = [from(left, right), from(top, bottom)];
    canvas.width = canvas.height = size;
    context.drawImage(image, x, y, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/webp", 0.85);
  },
};
export type ReviewPage = typeof page;
Object.assign(window, { review: page });
