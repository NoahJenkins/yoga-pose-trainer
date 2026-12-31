/**
 * Makes the clips and media.json in this folder from three TalktoFit clips:
 *   node fixtures/build.mjs <checkout of talktofit-3d-exercises at the pinned commit>
 * They are for development and tests. Wanda has not reviewed them, and they never ship: every clip says `fixture`.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Matrix4, Quaternion, Vector3 } from "three";
import { createServer } from "vite";

const upstream = process.argv[2];
if (!upstream) throw new Error("Give the folder of the TalktoFit checkout");
const here = import.meta.dirname;
const server = await createServer({ root: join(here, ".."), configFile: false, server: { middlewareMode: true }, appType: "custom" });
const { Asset, readClip } = await server.ssrLoadModule("/src/vendor/talktofit/player/asset.ts");
const { Skin } = await server.ssrLoadModule("/src/vendor/talktofit/player/skin.ts");

const bytes = (path) => new Uint8Array(readFileSync(path)).buffer;
const clip = (id, sex) => readClip(bytes(join(upstream, `data/clips/${id}-${sex}.bin`)));
const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const round = (value) => Math.round(value * 1000) / 1000;
const ease = (t) => t * t * (3 - 2 * t);
const GRAY = 0x999999;
const WALL = 0xe6e6e6;
const [BOX, CYLINDER] = [1, 0];

const segments = { enter: [0, 89], hold: [90, 210], exit: [211, 330] };
const breath = [[0, "exhale"], [30, "inhale"], [90, "exhale"], [150, "inhale"], [211, "exhale"]];
const ranges = Object.fromEntries(Object.entries(segments).map(([name, [startFrame, endFrame]]) => [name, { startFrame, endFrame }]));

/** Where each frame is on the path, whose poses go from 0 (start) to 1. `held` is the held pose. */
function timing(start, held, breathing) {
  return Float32Array.from({ length: 331 }, (_, frame) => {
    if (frame <= 30) return start;
    if (frame < 90) return start + (held - start) * ease((frame - 30) / 59);
    if (frame <= 210) return held + breathing * Math.sin((Math.PI * (frame - 90)) / 120) ** 2;
    return held + (start - held) * ease((frame - 211) / 119);
  });
}

function write(name, header, arrays) {
  const layout = {};
  const chunks = [];
  let size = 0;
  for (const [key, array] of Object.entries(arrays)) {
    layout[key] = [size, array.byteLength];
    const chunk = Buffer.alloc(Math.ceil(array.byteLength / 4) * 4);
    Buffer.from(array.buffer, array.byteOffset, array.byteLength).copy(chunk);
    chunks.push(chunk);
    size += chunk.length;
  }
  const text = Buffer.from(JSON.stringify({ ...header, fixture: true, layout }));
  const start = Math.ceil((8 + text.length) / 16) * 16;
  const head = Buffer.alloc(start, " ");
  head.write("TTF1");
  head.writeUInt32LE(start, 4);
  text.copy(head, 8);
  const file = Buffer.concat([head, ...chunks]);
  writeFileSync(join(here, "data/clips", `${name}.bin`), file);
  return { animationStatus: "approved", animationUrl: `/data/clips/${name}.bin`, reviewedBy: "Fixture, not reviewed", contentHash: sha256(file) };
}

mkdirSync(join(here, "data/clips"), { recursive: true });
const media = { mistakeVariants: {}, poses: { "bridge-pose": {}, savasana: {} } };
for (const sex of ["male", "female"]) {
  const source = clip("glute-bridge", sex);
  const rigName = `body-palm-${sex}`;
  const rigBytes = bytes(join(here, `../public/data/rigs/${rigName}.bin`));
  const rig = new Asset(JSON.parse(readFileSync(join(here, `../public/data/rigs/${rigName}.json`), "utf8")), rigBytes);
  const joints = rig.header.joints;
  const size = 12 * joints.length;

  // The first half of the exercise lifts the hips. A low bridge needs only its first part.
  const all = source.floats("good");
  const height = (key) => all[size * key + 7];
  const top = Array.from({ length: all.length / size }, (_, key) => key).find((key) => height(key) - height(0) > 0.16);
  const good = all.slice(0, size * (top + 1));
  const lift = (metres) => {
    const key = Array.from({ length: top + 1 }, (_, i) => i).find((i) => height(i) - height(0) >= metres);
    return key / top;
  };

  // Joint centres in the rest pose: the skin that two neighbouring joints share.
  const body = new Skin(source, rig);
  const spans = rig.array("spans", Uint8Array);
  const bones = rig.array("bones", Uint8Array);
  const centre = (a, b) => {
    const sum = new Vector3();
    let count = 0;
    for (let i = 0, c = 0; i < spans.length; c += spans[i++]) {
      const names = Array.from(bones.subarray(c, c + spans[i]), (bone) => joints[bone]);
      if (!names.includes(a) || !names.includes(b)) continue;
      sum.add(new Vector3().fromArray(body.rest, 3 * i));
      count++;
    }
    return sum.divideScalar(count);
  };
  const near = (point, radius, side) =>
    Uint16Array.from(
      Array.from(spans.keys()).filter((i) => {
        const at = new Vector3().fromArray(body.rest, 3 * i);
        return at.distanceTo(point) < radius && at.x * side >= -0.002;
      }),
    );
  /** Turns some joints about an axis in the room, in every pose. */
  const turned = (names, axisOf, angleOf) => {
    const path = good.slice();
    for (let key = 0; key <= top; key++) {
      const matrix = (name) => {
        const k = size * key + 12 * joints.indexOf(name);
        return [k, new Matrix4().set(...good.subarray(k, k + 12), 0, 0, 0, 1)];
      };
      const [from, to] = axisOf((name, point) => point.clone().applyMatrix4(matrix(name)[1]));
      const axis = to.clone().sub(from).normalize();
      const turn = new Matrix4()
        .makeTranslation(from)
        .multiply(new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromAxisAngle(axis, angleOf)))
        .multiply(new Matrix4().makeTranslation(from.clone().negate()));
      for (const name of names) {
        const [k, old] = matrix(name);
        const e = turn.clone().multiply(old).elements;
        for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) path[k + 4 * r + c] = e[4 * c + r];
      }
    }
    return path;
  };

  const taken = new Set();
  const groups = [];
  const take = (from, group, name, views) => {
    const { counts } = from.header;
    const start = counts.slice(1, group).reduce((sum, count) => sum + count / 3, 0);
    const faces = [...from.array("faces", Uint16Array).subarray(start, start + counts[group] / 3)].filter((face) => !taken.has(face));
    faces.forEach((face) => taken.add(face));
    groups.push({ name, views, faces });
  };
  take(source, 1, "Glutes", ["working"]);
  take(source, 2, "Hamstrings", ["working"]);
  take(source, 4, "Core", ["working", "stretched"]);
  take(clip("cat-camel", sex), 2, "Lower Back", ["working"]);
  take(clip("90-90-hip-switches", sex), 4, "Hip Flexors", ["stretched"]);
  const total = rig.array("indices", Uint16Array).length;

  function make(name, { depth, props = [], parts = [], muscles = groups }) {
    const faces = Uint16Array.from(muscles.flatMap((group) => group.faces));
    const header = {
      rig: rigName,
      rigHash: sha256(new Uint8Array(rigBytes)),
      fps: 30,
      steps: [[0]],
      paths: { good: "good" },
      counts: [total - 3 * faces.length, ...muscles.map((group) => 3 * group.faces.length)],
      colors: [12437191, ...muscles.map(() => 0xd7262f)],
      segments,
      breath,
      muscles: muscles.map(({ name, views }) => ({ name, views })),
      props,
      parts,
    };
    const arrays = { depth, good, faces };
    const offsets = {};
    for (const [key, array] of Object.entries(arrays)) offsets[key] = [0, array.byteLength];
    // Bounds and shadows, as in upstream's motions/build.py.
    const probe = new Skin(
      { header: { ...header, layout: offsets }, has: (key) => key in arrays, floats: (key) => arrays[key], array: (key) => arrays[key] },
      rig,
    );
    const low = new Vector3(Infinity, Infinity, Infinity);
    const high = new Vector3(-Infinity, -Infinity, -Infinity);
    const cells = new Map();
    const at = new Vector3();
    for (let frame = 0; frame <= 210; frame += 15) {
      probe.pose(frame);
      for (let i = 0; i < probe.points.length; i += 3) {
        at.fromArray(probe.points, i);
        low.min(at);
        high.max(at);
        if (at.y > 0.12) continue;
        const cell = `${Math.round(at.x / 0.12)},${Math.round(at.z / 0.12)}`;
        cells.set(cell, (cells.get(cell) ?? 0) + 1);
      }
    }
    for (const part of parts) {
      for (const i of [4, 7]) {
        const [x, y, z] = part.slice(i);
        low.min(at.set(x - part[1] / 2, y, z - part[2] / 2));
        high.max(at.set(x + part[1] / 2, y, z + part[2] / 2));
      }
    }
    const spots = [...cells].sort((a, b) => b[1] - a[1]).slice(0, 70);
    header.shadows = spots
      .filter(([, count]) => count > spots[0][1] * 0.03)
      .map(([cell]) => [...cell.split(",").map((value) => round(value * 0.12)), 0.16, 0.05]);
    header.bounds = [low.toArray().map(round), high.toArray().map(round)];
    const [azimuth, elevation] = [(60 * Math.PI) / 180, (12 * Math.PI) / 180];
    const from = new Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));
    const right = new Vector3(0, 1, 0).cross(from).normalize();
    const up = from.clone().cross(right);
    const span = (axis) => high.clone().sub(low).dot(new Vector3(...axis.toArray().map(Math.abs)));
    header.camera = {
      center: low.clone().add(high).divideScalar(2).toArray().map(round),
      from: from.toArray().map(round),
      height: round(1.12 * span(up)),
      width: round(1.12 * span(right)),
    };
    return { ...write(`${name}-${sex}`, header, arrays), clips: ranges };
  }

  const held = lift(0.12);
  const depth = timing(0, held, 0.04);
  const pose = make("bridge-pose", { depth });

  // The block fits under the body in the held pose of the modification.
  const supported = timing(lift(0.13), held, 0.01);
  const probe = clip("glute-bridge", sex);
  const skin = new Skin(probe, rig);
  skin.pose(Math.round(((held * top) / (all.length / size - 1)) * skin.frames));
  let [sacrum, sacrumZ] = [Infinity, skinCentre(skin, "pelvis")];
  function skinCentre(skin, name) {
    return new Vector3(0, 0.55 * (sex === "male" ? 1.82 : 1.71), 0).applyMatrix4(
      new Matrix4().set(...good.subarray(size * Math.round(held * top) + 12 * joints.indexOf(name)).subarray(0, 12), 0, 0, 0, 1),
    ).z;
  }
  for (let i = 0; i < skin.points.length; i += 3) {
    const [x, y, z] = skin.points.subarray(i, i + 3);
    if (Math.abs(x) < 0.1 && Math.abs(z - sacrumZ) < 0.06) sacrum = Math.min(sacrum, y);
  }
  const box = (x, z, width, depth, bottom, height, color = GRAY) => [BOX, width, depth, color, x, bottom, z, x, bottom + height, z];
  const parts = [
    box(0, sacrumZ, 0.23, 0.12, 0, round(sacrum - 0.003)),
    // Bolster and strap beside the body, a chair, and a wall behind the head.
    [CYLINDER, 0.2, 0.2, 0xa6a6a6, 0.75, 0.1, -0.25, 0.75, 0.1, 0.35],
    [BOX, 0.04, 0.004, 0x8c8c8c, -0.6, 0.003, -0.4, -0.6, 0.003, 0.5],
    box(0.75, -0.65, 0.4, 0.4, 0.42, 0.04),
    box(0.75, -0.83, 0.4, 0.04, 0.46, 0.4),
    ...[[0.57, -0.83], [0.93, -0.83], [0.57, -0.47], [0.93, -0.47]].map(([x, z]) => box(x, z, 0.04, 0.04, 0, 0.42)),
    box(0, -1.05, 2.2, 0.03, 0, 1.1, WALL),
  ];
  const props = ["block", "bolster", "strap", "chair", "wall"];

  const stills = `/poses/bridge-pose/${sex}`;
  media.poses["bridge-pose"][sex] = {
    ...pose,
    posterUrl: `${stills}/poster.webp`,
    thumbnailUrl: `${stills}/thumbnail.webp`,
    stillsReviewedBy: "Fixture, not reviewed",
    keyframeStillUrls: [1, 2, 3, 4].map((step) => `${stills}/keyframe-${step}.webp`),
    mirrored: make("bridge-pose__left", { depth }),
    modifications: [
      { modificationIndex: 1, ...make("bridge-pose__modified", { depth: supported, props, parts }), props, stillUrl: `${stills}/modification-2.webp` },
    ],
  };

  // The body only lies and breathes, and no muscle has a color. All its pictures look the same.
  const lying = `/poses/savasana/${sex}`;
  media.poses.savasana[sex] = {
    ...make("savasana", { depth: timing(0, 0, 0.04), muscles: [] }),
    posterUrl: `${lying}/poster.webp`,
    thumbnailUrl: `${lying}/thumbnail.webp`,
    stillsReviewedBy: "Fixture, not reviewed",
    keyframeStillUrls: [1, 2, 3, 4].map(() => `${lying}/poster.webp`),
  };

  const wrong = (label, path, spots) => {
    const record = write(
      `bridge-pose__wrong__${label}-${sex}`,
      { rig: rigName, rigHash: sha256(new Uint8Array(rigBytes)), fps: 30, paths: { wrong: "wrong" }, counts: [], colors: [] },
      { depth, wrong: path, ...spots },
    );
    const entry = (media.mistakeVariants[`bridge-pose__${label}`] ??= {});
    entry[sex] = { ...record, stillUrl: `${stills}/${label}.webp` };
  };
  const neck = centre("chest", "head");
  wrong(
    "head-turned-slightly",
    turned(["head"], (at) => [at("head", neck), at("head", neck.clone().add(new Vector3(0, 0.2, 0)))], (15 * Math.PI) / 180),
    { neckL: near(neck, 0.085, -1), neckR: near(neck, 0.085, 1) },
  );
  let knees = good;
  const spots = {};
  for (const side of ["L", "R"]) {
    const [hip, knee, ankle] = [centre("pelvis", `thigh${side}`), centre(`thigh${side}`, `shin${side}`), centre(`shin${side}`, `foot${side}`)];
    // Turning the leg about the line from hip to ankle moves only the knee, by 3.5 cm.
    const bend = knee.distanceTo(hip) * Math.sin(((180 - 95) / 2) * (Math.PI / 180));
    const angle = 0.035 / bend;
    const path = turned([`thigh${side}`, `shin${side}`], (at) => [at(`thigh${side}`, hip), at(`shin${side}`, ankle)], side === "L" ? -angle : angle);
    const joint = [`thigh${side}`, `shin${side}`].map((name) => 12 * joints.indexOf(name));
    knees = knees.map((value, i) => (joint.some((k) => i % size >= k && i % size < k + 12) ? path[i] : value));
    spots[`knees${side}`] = near(knee, 0.075, side === "L" ? -1 : 1);
  }
  wrong("knees-slightly-apart", knees, spots);
}
writeFileSync(join(here, "media.json"), `${JSON.stringify(media, null, 2)}\n`);
await server.close();
