import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

/** The size budgets of docs/ARCHITECTURE.md. The names say what is counted; `gzip` is what the host sends of a text file. */

const KB = 1024;
export const BUDGET = {
  /** One pose and body: the correct form with all its mistakes, gzip. */
  clips: 750 * KB,
  clipsTarget: 300 * KB,
  still: 100 * KB,
  /** One body with its skin, as it is stored. The files hardly compress. */
  body: 2.2 * KB * KB,
  triangles: 45_000,
  /** TalktoFit's own skins, in bytes. An optimized one may not be larger. */
  skins: { male: 740_690, female: 661_676 } as Record<string, number>,
  /** Scripts of the first load, and of everything that loads later, gzip. */
  initial: 200 * KB,
  lazy: 250 * KB,
};

export const kb = (bytes: number) => `${Math.round(bytes / KB)} KB`;
export const gzipped = (path: string) => gzipSync(readFileSync(path)).length;

const files = (folder: string, ending: string) =>
  existsSync(folder) ? readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(ending)).sort() : [];

/** Measures what ships in the folder of a build. */
export function checkBuild(dist: string): { sizes: string[]; problems: string[] } {
  const sizes: string[] = [];
  const problems: string[] = [];
  const measure = (what: string, size: number, limit: number) => {
    sizes.push(`${what}: ${kb(size)} of ${kb(limit)}`);
    if (size > limit) problems.push(`${what}: ${kb(size)} is over the limit of ${kb(limit)}`);
  };

  // The scripts that index.html names, and everything that they import at once.
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const initial = new Set<string>();
  const visit = (name: string) => {
    if (initial.has(name)) return;
    initial.add(name);
    const code = readFileSync(join(dist, "assets", name), "utf8");
    for (const [, next] of code.matchAll(/(?:\bfrom|\bimport)\s*["'`]\.\/([^"'`]+\.js)["'`]/g)) visit(next!);
  };
  for (const [, name] of html.matchAll(/(?:src|href)="\/assets\/([^"]+\.js)"/g)) visit(name!);
  const scripts = files(join(dist, "assets"), ".js");
  const total = (names: string[]) => names.reduce((sum, name) => sum + gzipped(join(dist, "assets", name)), 0);
  if (initial.size === 0) problems.push("index.html names no script");
  measure("Initial JavaScript, gzip", total([...initial]), BUDGET.initial);
  const lazy = scripts.filter((name) => !initial.has(name));
  measure("3D chunk, gzip", total(lazy), BUDGET.lazy);
  const has3d = (name: string) => readFileSync(join(dist, "assets", name), "utf8").includes("WebGLRenderer");
  if ([...initial].some(has3d)) problems.push("the first load has the 3D code, which must load later");
  if (!lazy.some(has3d)) problems.push("no script that loads later has the 3D code");

  const data = join(dist, "data");
  for (const name of files(join(data, "skins"), ".jpg")) {
    measure(`Skin ${name}`, statSync(join(data, "skins", name)).size, BUDGET.skins[name.slice(0, -4)] ?? 0);
  }
  const rigs = files(join(data, "rigs"), ".bin");
  if (rigs.length === 0) problems.push("no body ships");
  for (const name of rigs) {
    const rig = join(data, "rigs", name);
    const about = rig.replace(/\.bin$/, ".json");
    const skin = join(data, "skins", `${name.match(/-(male|female)\.bin$/)?.[1]}.jpg`);
    if (!existsSync(about) || !existsSync(skin)) {
      problems.push(`${name} has no description or no skin`);
      continue;
    }
    measure(`${name} with its skin`, [rig, about, skin].reduce((sum, path) => sum + statSync(path).size, 0), BUDGET.body);
    // Three corners of two bytes.
    const triangles = JSON.parse(readFileSync(about, "utf8")).layout.indices[1] / 6;
    if (triangles > BUDGET.triangles) problems.push(`${name} has ${triangles} triangles, over ${BUDGET.triangles}`);
  }

  const clips = new Map<string, number>();
  for (const name of files(join(data, "clips"), ".bin")) {
    // The other side and a modification load instead of the correct form, so they do not count.
    const [, pose, form = "", body] = name.match(/^(.+?)(__.+)?-(male|female)\.bin$/) ?? [];
    if (!pose) problems.push(`${name} is not the name of a clip`);
    else if (!form || form.startsWith("__wrong__")) clips.set(`${pose}, ${body}`, (clips.get(`${pose}, ${body}`) ?? 0) + gzipped(join(data, "clips", name)));
    else measure(name, gzipped(join(data, "clips", name)), BUDGET.clips);
  }
  for (const [what, size] of clips) measure(`Clips of ${what}, gzip`, size, BUDGET.clips);
  for (const name of files(join(dist, "poses"), ".webp")) {
    const { size } = statSync(join(dist, "poses", name));
    if (size > BUDGET.still) problems.push(`poses/${name}: ${kb(size)} is over the limit of ${kb(BUDGET.still)}`);
  }
  return { sizes, problems };
}
