import { SaxesParser } from "saxes";
import sharp from "sharp";
import { once, type Findings, type Read } from "./clips.ts";
import { PLACEHOLDER_STILL, clipRecords, type Pose } from "./schema.ts";

/** The end of the address decides how the web server names a picture to the browser, so it must fit the format. */
const EXTENSIONS = { webp: ".webp", jpeg: ".jpg", svg: ".svg" };

/** What a picture must be in one of its places. Emma's spec §13.7 sets the side of the square for two of them. */
interface Role {
  name: string;
  format: keyof typeof EXTENSIONS;
  size?: number;
}

/**
 * Finds the pictures that a browser could not show, or not at the right size: every still, the skin of every body with
 * an approved clip, and the placeholder. One picture can have many roles and must fit them all. The placeholder is a
 * drawing that fits any size, so it may stand in for every still.
 */
export async function checkPictures(poses: Pose[], read: Read, findings: Findings = new Map()): Promise<string[]> {
  const roles = new Map([[PLACEHOLDER_STILL, new Map<string, Role>([["placeholder", { name: "placeholder", format: "svg" }]])]]);
  const add = (url: string, role: Role) => {
    if (url !== PLACEHOLDER_STILL) roles.set(url, (roles.get(url) ?? new Map()).set(role.name, role));
  };
  for (const pose of poses) {
    for (const { body, record } of clipRecords(pose)) {
      if (record.stillUrl) add(record.stillUrl, { name: "still", format: "webp" });
      if (record.animationUrl) add(`/data/skins/${body}.jpg`, { name: "skin", format: "jpeg" });
    }
    for (const media of [pose.media, pose.media.female]) {
      add(media.posterUrl, { name: "poster", format: "webp", size: 1024 });
      add(media.thumbnailUrl, { name: "thumbnail", format: "webp", size: 512 });
      for (const url of media.keyframeStillUrls ?? []) add(url, { name: "keyframe still", format: "webp" });
    }
  }

  const problems = await Promise.all(
    [...roles].map(async ([url, uses]) => {
      const file = read(url);
      // checkAssets and checkClips report a missing file.
      if (!file) return [];
      return checkRoles(url, await once(findings, `picture ${file.hash}`, () => decode(file.bytes)), [...uses.values()]);
    }),
  );
  return problems.flat();
}

interface Picture {
  format: string;
  width: number;
  height: number;
  pages: number;
}

/** What a picture is, or why it cannot be decoded. */
async function decode(bytes: Uint8Array): Promise<Picture | Error> {
  try {
    const picture = sharp(bytes, { animated: true, failOn: "warning" });
    const { format, width, height, pages = 1 } = await picture.metadata();
    // The header alone does not show whether the rest of the file is there.
    await picture.raw().toBuffer();
    if (format === "svg") checkSvg(bytes);
    return { format, width, height, pages };
  } catch (error) {
    return error as Error;
  }
}

function checkRoles(url: string, picture: Picture | Error, roles: Role[]): string[] {
  if (picture instanceof Error) return [`${url} cannot be decoded: ${picture.message}`];
  const { format, width, height, pages } = picture;
  if (pages > 1) return [`${url} is animated`];
  return roles.flatMap(({ name, format: wanted, size }) => {
    if (format !== wanted) return [`${url} is ${format}, but a ${name} must be ${wanted}`];
    if (!url.endsWith(EXTENSIONS[wanted])) return [`${url} is ${format}, so its address must end in ${EXTENSIONS[wanted]}`];
    if (!size || (width === size && height === size)) return [];
    return [`${url} is ${width} × ${height} pixels, but a ${name} must be ${size} × ${size}`];
  });
}

/** sharp also draws an SVG with a wrong namespace or other mistakes that a browser refuses, so this reads it as strictly. */
function checkSvg(bytes: Uint8Array) {
  const parser = new SaxesParser({ xmlns: true });
  let root: { local: string; uri: string } | undefined;
  parser.on("opentag", (tag) => (root ??= tag));
  parser.on("error", (error) => {
    throw error;
  });
  parser.write(new TextDecoder("utf-8", { fatal: true }).decode(bytes)).close();
  if (root?.local !== "svg" || root.uri !== "http://www.w3.org/2000/svg") throw new Error("the root is no svg element of the SVG namespace");
}
