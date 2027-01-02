// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck yoga: written without noUncheckedIndexedAccess.
import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Asset, ClipHeader, RigHeader } from './asset'

/** Share of each form ("good" or a mistake) in the pose. They add up to 1. */
export type Weights = Record<string, number>

interface Joint {
  name: string
  /** Turning point for blends. Null for joints that blend as plain matrices. */
  pivot: Vector3 | null
  rest: Quaternion
  origin: Vector3
}

/** yoga: one leg whose thigh and calf press on each other when the knee bends far. Centres are places on the body at rest. */
interface Leg {
  thigh: number
  shin: number
  hip: Vector3
  knee: Vector3
  ankle: Vector3
  /** Vertices of the thigh and of the shin, each with its share of the joint. */
  flesh: [vertex: number, side: 1 | -1, share: number][]
}

/** yoga: where the belly lies on one thigh when the body folds forward. */
interface Lap {
  thigh: number
  hip: Vector3
  knee: Vector3
  /** Vertices of the trunk above the hip joint (1) and of the thigh (-1), each with how much it gives way: three numbers each. */
  flesh: Float64Array
}

/** yoga: the grid on which the belly and a thigh meet: metres between its points, and points to the front and across. */
const CELL = 0.02
const DEEP = 18
const WIDE = 12

/** yoga: the base of the neck at rest, from motions/body.py. */
const neckAtRest = (rig: string) => (rig.endsWith('-female') ? new Vector3(0, 1.425, -0.068) : new Vector3(0, 1.525, -0.055))

/** yoga: a body whose thighs turn outward gradually has joints hip0 and hip1 above each thigh. */
const ofThigh = (name: string, side: string) => name === 'thigh' + side || (name.startsWith('hip') && name.endsWith(side))

/** yoga: the joint centres of one leg at rest, from motions/body.py. x points to the side of the leg. */
export const legCentres = (rig: string) =>
  rig.endsWith('-female')
    ? { hip: [0.082, 0.9, -0.022], knee: [0.089, 0.505, -0.038], ankle: [0.105, 0.08, -0.048] }
    : { hip: [0.092, 0.955, -0.015], knee: [0.126, 0.53, -0.045], ankle: [0.145, 0.085, -0.066] }

interface Path {
  samples: Float32Array
  keys: number
  bar: Float32Array | null
  parts: Float32Array | null
  rigid: Float32Array | null
}

const matrix = new Matrix4()
const qa = new Quaternion()
const qb = new Quaternion()
const va = new Vector3()
const vb = new Vector3()
const vc = new Vector3()
const vd = new Vector3()

function rotation(m: ArrayLike<number>, k: number, out: Quaternion) {
  matrix.set(m[k], m[k + 1], m[k + 2], 0, m[k + 4], m[k + 5], m[k + 6], 0, m[k + 8], m[k + 9], m[k + 10], 0, 0, 0, 0, 1)
  return out.setFromRotationMatrix(matrix).normalize()
}

function apply(m: ArrayLike<number>, k: number, p: Vector3, out: Vector3) {
  return out.set(
    m[k] * p.x + m[k + 1] * p.y + m[k + 2] * p.z + m[k + 3],
    m[k + 4] * p.x + m[k + 5] * p.y + m[k + 6] * p.z + m[k + 7],
    m[k + 8] * p.x + m[k + 9] * p.y + m[k + 10] * p.z + m[k + 11],
  )
}

/** Blend around the joint centre. A plain lerp of two rotations would shrink the limb. */
function blend(a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number, t: number, pivot: Vector3, out: Float64Array, k: number) {
  if (t <= 0 || t >= 1) {
    const [from, at] = t <= 0 ? [a, i] : [b, j]
    for (let c = 0; c < 12; c++) out[k + c] = from[at + c]
    return
  }
  rotation(a, i, qa)
  rotation(b, j, qb)
  apply(a, i, pivot, va)
  apply(b, j, pivot, vb)
  qa.slerp(qb, t)
  va.lerp(vb, t).sub(vb.copy(pivot).applyQuaternion(qa))
  const e = matrix.makeRotationFromQuaternion(qa).elements
  for (let r = 0; r < 3; r++) {
    out[k + 4 * r] = e[r]
    out[k + 4 * r + 1] = e[4 + r]
    out[k + 4 * r + 2] = e[8 + r]
    out[k + 4 * r + 3] = va.getComponent(r)
  }
}

function makeJoint(name: string, rig: string, torso: boolean): Joint {
  const female = rig.endsWith('-female')
  const open = rig.includes('-palm-')
  const height = female ? 1.71 : 1.82
  const s = name.endsWith('L') ? -1 : 1
  const at = (x: number, y: number, z: number) => new Vector3(s * x, y, z).multiplyScalar(height)
  const joint: Joint = { name, pivot: null, rest: new Quaternion(), origin: new Vector3() }
  if (name.startsWith('upper')) joint.pivot = female ? at(0.081, 0.795, -0.039) : at(0.106, 0.782, -0.029)
  if (name.startsWith('fore')) joint.pivot = female ? at(0.132, 0.646, -0.035) : at(0.162, 0.641, -0.032)
  if (name.startsWith('grip')) {
    // Hands are sculpted in their own axes, so they turn about their own origin.
    const along = new Vector3(s * (open ? 0.38 : female ? 0.43 : 0.35), -1, open ? 0.12 : 0.1).normalize()
    const side = new Vector3().crossVectors(along, new Vector3(0, 0, open ? -1 : 1)).normalize()
    joint.rest.setFromRotationMatrix(new Matrix4().makeBasis(side, along, new Vector3().crossVectors(side, along)))
    joint.origin
      .copy(female ? at(0.184, 0.541, 0) : at(0.212, 0.52, -0.004))
      .add(new Vector3(0, 0.09, open ? 0 : 0.015).applyQuaternion(joint.rest))
    joint.pivot = new Vector3()
  }
  if (torso && (name === 'spine' || name === 'pelvis')) joint.origin.y = 0.6 * height
  return joint
}

/**
 * The body of one clip. `pose` moves the skin and the equipment to a frame.
 * It knows nothing about the scene, so it also runs in tests and workers.
 */
export class Skin {
  readonly frames: number
  /** Vertices of the seamless skin, three numbers each. */
  readonly points: Float32Array
  readonly normals: Float32Array
  /** For every drawn vertex, the vertex of the seamless skin below it. */
  readonly weld: Uint16Array
  /** Drawn triangles, with those of each muscle group together. */
  readonly indices: Uint16Array
  /** The same triangles on the seamless skin. */
  readonly triangles: Uint16Array
  /** Position of the bar, for clips with one bar. */
  readonly bar = new Vector3()
  /** Both ends of every moving part, six numbers each. */
  readonly ends: Float32Array
  /** Position and turn of every moving machine part, seven numbers each. */
  readonly places: Float32Array
  readonly propJoints: number[]

  private readonly depth: Float32Array
  private readonly timings = new Map<string, Float32Array>()
  private readonly paths = new Map<string, Path>()
  private readonly ramps = new Map<string, Float32Array>()
  /** yoga: the forms to which the arms swing, and how many degrees they go out to the sides on the way. */
  private readonly swinging = new Map<string, number>()
  /** yoga: the wrong forms without some props of the correct form, and how many of the first parts. */
  private readonly bare = new Map<string, number>()
  /** yoga: the joints of the arms below the shoulder, from the elbow down, each with the joint that carries it and its turning point. */
  private readonly links: { joint: number; parent: number; pivot: Vector3; at: Vector3; turn: Quaternion }[]
  private readonly joints: Joint[]
  private readonly now: Float64Array
  private readonly spans: Uint8Array
  private readonly bones: Uint8Array
  private readonly bind: Float32Array
  private readonly arm: Uint8Array
  /** yoga: public, so that the hatch pattern can stay in place on the body. */
  readonly rest: Float32Array
  /** yoga: the vertices to mark for each region, from the clips of the wrong forms. */
  readonly spots = new Map<string, Uint16Array>()
  private readonly legs: Leg[]
  private readonly laps: Lap[]
  /** yoga: how far the belly and the thigh come to each point of the grid. */
  private readonly reach = [new Float64Array(DEEP * WIDE), new Float64Array(DEEP * WIDE)]
  /** yoga: how far each vertex gives way. */
  private readonly give: Float32Array
  private readonly neck: Vector3
  private readonly real: Float64Array
  private readonly dual: Float64Array

  constructor(
    readonly clip: Asset<ClipHeader>,
    rig: Asset<RigHeader>,
  ) {
    const h = clip.header
    const names = rig.header.joints
    const n = names.length
    this.joints = names.map((name) => makeJoint(name, h.rig, names.includes('spine')))
    this.propJoints = (h.propJoints ?? []).map((name) => {
      const index = names.indexOf(name)
      if (index < 0) throw new Error(`Unknown joint "${name}"`)
      this.joints[index].pivot ??= new Vector3()
      return index
    })
    this.now = new Float64Array(n * 12)
    this.real = new Float64Array(n * 4)
    this.dual = new Float64Array(n * 4)

    this.depth = clip.floats('depth')
    this.frames = this.depth.length
    for (const [mode, key] of Object.entries(h.timings ?? {})) this.timings.set(mode, clip.floats(key))
    const moving = (h.parts ?? []).filter((p) => p.length === 4).length
    this.ends = new Float32Array(moving * 6)
    this.places = new Float32Array((h.rigid ?? []).length * 7)
    for (const [mode, key] of Object.entries(h.paths)) {
      const samples = clip.floats(key)
      const keys = samples.length / (12 * n)
      if (!Number.isInteger(keys) || keys < 2) throw new Error(`Damaged path "${key}"`)
      this.paths.set(mode, {
        samples,
        keys,
        bar: h.prop && !h.propJoints ? clip.floats(key + 'Bar') : null,
        parts: moving ? clip.floats(key + 'Parts') : null,
        rigid: h.rigid ? clip.floats(key + 'Rigid') : null,
      })
    }
    for (const mode of h.offsets ?? []) {
      // From no offset, over the steps in between, to the whole offset.
      const middle = clip.has(mode + 'Ramp') ? clip.floats(mode + 'Ramp') : new Float32Array()
      const end = clip.floats(mode)
      const ramp = new Float32Array(end.length + middle.length + end.length)
      ramp.set(middle, end.length)
      ramp.set(end, end.length + middle.length)
      this.ramps.set(mode, ramp)
    }

    this.spans = rig.array('spans', Uint8Array)
    this.bones = rig.array('bones', Uint8Array)
    this.bind = rig.floats('bind')
    this.weld = rig.array('weld', Uint16Array)
    this.points = new Float32Array(this.spans.length * 3)
    this.normals = new Float32Array(this.spans.length * 3)
    this.arm = new Uint8Array(this.spans.length)
    this.rest = new Float32Array(this.spans.length * 3)
    for (let i = 0, c = 0; i < this.spans.length; i++) {
      va.set(0, 0, 0)
      for (let j = 0; j < this.spans[i]; j++, c++) {
        const joint = this.joints[this.bones[c]]
        const w = this.bind[4 * c + 3]
        va.add(vb.fromArray(this.bind, 4 * c).applyQuaternion(joint.rest)).addScaledVector(joint.origin, w)
        if (this.spans[i] > 1 && w > 0 && /^(upper|fore)/.test(joint.name)) this.arm[i] = 1
      }
      va.toArray(this.rest, 3 * i)
    }

    this.legs = this.findLegs(names, h.rig)
    this.neck = neckAtRest(h.rig)
    const [side, up, front, height] = h.rig.endsWith('-female') ? [0.184, 0.541, 0, 1.71] : [0.212, 0.52, -0.004, 1.82]
    this.links = (['L', 'R'] as const).flatMap((k) =>
      [['fore0', 'upper'], ['fore1', 'fore0'], ['fore2', 'fore1'], ['carp', 'fore2'], ['grip', 'fore2']].map(([name, parent]) => {
        const joint = names.indexOf(name + k)
        const wrist = new Vector3((k === 'L' ? -1 : 1) * side, up, front).multiplyScalar(height)
        return { joint, parent: names.indexOf(parent + k), pivot: this.joints[joint]?.pivot ?? wrist, at: new Vector3(), turn: new Quaternion() }
      }),
    ).filter(({ joint, parent }) => joint >= 0 && parent >= 0)
    this.give = new Float32Array(h.softHips === true ? this.points.length : 0)
    this.laps = h.softHips === true ? this.findLaps(names, h.rig) : []

    const source = rig.array('indices', Uint16Array)
    const faces = clip.array('faces', Uint16Array)
    const used = new Set(faces)
    const order: number[] = []
    for (let f = 0; f < source.length / 3; f++) if (!used.has(f)) order.push(f)
    order.push(...faces)
    this.indices = new Uint16Array(source.length)
    order.forEach((f, i) => this.indices.set(source.subarray(3 * f, 3 * f + 3), 3 * i))
    this.triangles = this.indices.map((i) => this.weld[i])
  }

  /** yoga: adds a wrong form from its own file, which has the form as its only path. */
  addForm(mode: string, clip: Asset<ClipHeader>) {
    const { paths, rigHash } = clip.header
    const key = paths.wrong
    const n = this.joints.length
    if (!key || rigHash !== this.clip.header.rigHash) throw new Error('Not a wrong form of this clip')
    const samples = clip.floats(key)
    const keys = samples.length / (12 * n)
    const depth = clip.floats('depth')
    if (!Number.isInteger(keys) || keys < 2 || depth.length !== this.frames) throw new Error(`Damaged path "${key}"`)
    const parts = this.ends.length ? clip.floats(key + 'Parts') : null
    this.paths.set(mode, { samples, keys, bar: null, parts, rigid: null })
    this.timings.set(mode, depth)
    this.swinging.delete(mode)
    if (clip.header.armsSwing) this.swinging.set(mode, Number(clip.header.armsSwing === true ? 0 : clip.header.armsSwing))
    this.bare.set(mode, clip.header.bare ?? 0)
    for (const name of Object.keys(clip.header.layout)) {
      if (/[a-z][LR]$/.test(name)) this.spots.set(name, clip.array(name, Uint16Array))
    }
  }

  /** Forms this clip can show besides "good". */
  get modes() {
    const { paths, offsets, timings } = this.clip.header
    return [...new Set([...Object.keys(paths), ...(offsets ?? []), ...Object.keys(timings ?? {})])].filter((m) => m !== 'good')
  }

  /** A "tempo" mistake without its own timing is the good form at double speed. */
  get rushes() {
    return this.paths.has('tempo') && !this.timings.has('tempo')
  }

  /** yoga: how much of the height of a part is there, from 1 to 0 in a wrong form without it. */
  standing(part: number, weights: Weights) {
    let height = 1
    for (const mode in weights) if (part < (this.bare.get(mode) ?? 0)) height -= weights[mode]!
    return height
  }

  pose(frame: number, weights: Weights = { good: 1 }) {
    const { joints, now, ends, places } = this
    const n = joints.length
    now.fill(0)
    ends.fill(0)
    places.fill(0)
    this.bar.set(0, 0, 0)
    let total = 0
    for (const [mode, weight] of Object.entries(weights)) {
      if (!(weight > 0)) continue
      const path = this.paths.get(mode) ?? this.paths.get('good')!
      const x = this.depthAt(mode, frame, weights) * (path.keys - 1)
      const key = Math.min(Math.floor(x), path.keys - 2)
      const t = x - key
      for (let i = 0; i < n; i++) {
        const a = 12 * (n * key + i)
        const b = a + 12 * n
        const k = 12 * i
        const pivot = joints[i].pivot
        if (pivot && total === 0) {
          blend(path.samples, a, path.samples, b, t, pivot, now, k)
        } else if (pivot) {
          blend(path.samples, a, path.samples, b, t, pivot, scratch, 0)
          blend(now, k, scratch, 0, weight / (total + weight), pivot, now, k)
        } else {
          for (let c = 0; c < 12; c++) {
            now[k + c] += weight * (path.samples[a + c] + t * (path.samples[b + c] - path.samples[a + c]))
          }
        }
      }
      total += weight
      if (path.bar) {
        va.fromArray(path.bar, 3 * key).lerp(vb.fromArray(path.bar, 3 * key + 3), t)
        this.bar.addScaledVector(va, weight)
      }
      if (path.parts) {
        const start = ends.length * key
        for (let c = 0; c < ends.length; c++) {
          const a = path.parts[start + c]
          ends[c] += weight * (a + t * (path.parts[start + ends.length + c] - a))
        }
      }
      if (path.rigid) {
        const start = places.length * key
        for (let c = 0; c < places.length; c++) {
          const a = path.rigid[start + c]
          places[c] += weight * (a + t * (path.rigid[start + places.length + c] - a))
        }
      }
      const ramp = this.ramps.get(mode)
      if (ramp) {
        const size = 12 * n
        const progress = weight * (ramp.length / size - 1)
        const step = Math.min(Math.floor(progress), ramp.length / size - 2)
        for (let c = 0; c < size; c++) {
          const a = ramp[step * size + c]
          now[c] += a + (progress - step) * (ramp[(step + 1) * size + c] - a)
        }
      }
    }
    if (Object.entries(weights).some(([mode, weight]) => weight > 0 && weight < 1 && this.swinging.has(mode))) this.swing(frame, weights)
    this.bend()
    this.press()
    this.fold()
    this.shade()
  }

  /**
   * yoga: halfway to a form with the arms somewhere else. Every joint blends on its own, so an elbow would take the straight way, and the arm
   * would get shorter. Here the elbow and the wrist stay on the arm that carries them, and bend and turn from one form to the other.
   */
  private swing(frame: number, weights: Weights) {
    const n = this.joints.length
    let total = 0
    for (const [mode, weight] of Object.entries(weights)) {
      if (!(weight > 0)) continue
      const { samples, keys } = this.paths.get(mode) ?? this.paths.get('good')!
      const x = this.depthAt(mode, frame, weights) * (keys - 1)
      const key = Math.min(Math.floor(x), keys - 2)
      const own = (joint: number, pivot: Vector3, out: Float64Array) =>
        blend(samples, 12 * (n * key + joint), samples, 12 * (n * (key + 1) + joint), x - key, pivot, out, 0)
      for (const link of this.links) {
        own(link.parent, this.joints[link.parent].pivot!, carrier)
        own(link.joint, link.pivot, scratch)
        rotation(carrier, 0, qa).conjugate()
        apply(scratch, 0, link.pivot, va).sub(vb.set(carrier[3], carrier[7], carrier[11])).applyQuaternion(qa)
        qa.multiply(rotation(scratch, 0, qb))
        if (total === 0) {
          link.at.copy(va)
          link.turn.copy(qa)
        } else {
          link.at.lerp(va, weight / (total + weight))
          link.turn.slerp(qa, weight / (total + weight))
        }
      }
      total += weight
    }
    const out = Object.entries(weights).reduce((sum, [mode, weight]) => sum + (this.swinging.get(mode) ?? 0) * Math.sin(Math.PI * Math.min(1, Math.max(0, weight))), 0)
    if (out > 0) this.spread((out * Math.PI) / 180)
    for (const { joint, parent, pivot, at, turn } of this.links) {
      apply(this.now, 12 * parent, at, va)
      rotation(this.now, 12 * parent, qa).multiply(turn)
      va.sub(vb.copy(pivot).applyQuaternion(qa))
      const e = matrix.makeRotationFromQuaternion(qa).elements
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) this.now[12 * joint + 4 * r + c] = e[4 * c + r]
        this.now[12 * joint + 4 * r + 3] = va.getComponent(r)
      }
    }
  }

  /** yoga: turns the upper arms out to the sides, and a little up to the head, so that the hands come down onto the new place. */
  private spread(angle: number) {
    const { joints, now } = this
    const chest = 12 * joints.findIndex(({ name }) => name === 'chest')
    for (const [side, name] of [[-1, 'upperL'], [1, 'upperR']] as const) {
      vc.set(...([2, 6, 10].map((i) => side * now[chest + i] - 0.5 * now[chest + i - 2]) as Vec3)).normalize()
      const joint = joints.findIndex((other) => other.name === name)
      const k = 12 * joint
      const { pivot } = joints[joint]
      apply(now, k, pivot!, va)
      qa.setFromAxisAngle(vc, angle).multiply(rotation(now, k, qb))
      va.sub(vb.copy(pivot!).applyQuaternion(qa))
      const e = matrix.makeRotationFromQuaternion(qa).elements
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) now[k + 4 * r + c] = e[4 * c + r]
        now[k + 4 * r + 3] = va.getComponent(r)
      }
    }
  }

  /** Where a hand holds its dumbbell. */
  hold(joint: number, position: Vector3, turn: Quaternion) {
    const k = 12 * joint
    position.set(this.now[k + 3], this.now[k + 7], this.now[k + 11])
    rotation(this.now, k, turn)
  }

  private depthAt(mode: string, frame: number, weights: Weights) {
    const value = (this.timings.get(mode) ?? this.depth)[frame]
    // Lift the bar clear of the head before it changes sides.
    const amount = weights[this.clip.header.overheadSwitch ?? ''] ?? 0
    if (amount <= 0 || amount >= 1) return value
    const t = Math.min(1, Math.min(amount, 1 - amount) / 0.29)
    return value * (1 - t * t * (3 - 2 * t))
  }

  private bend() {
    const { joints, now, real, dual, spans, bones, bind, arm, rest, points } = this
    for (let i = 0; i < joints.length; i++) {
      const k = 12 * i
      rotation(now, k, qa).multiply(qb.copy(joints[i].rest).conjugate())
      va.set(now[k + 3], now[k + 7], now[k + 11]).sub(vb.copy(joints[i].origin).applyQuaternion(qa))
      qa.toArray(real, 4 * i)
      qb.set(va.x / 2, va.y / 2, va.z / 2, 0).multiply(qa).toArray(dual, 4 * i)
    }
    for (let i = 0, c = 0; i < spans.length; i++) {
      const end = c + spans[i]
      let x = 0
      let y = 0
      let z = 0
      if (arm[i]) {
        // Dual quaternions keep the shoulder and elbow round.
        let rx = 0, ry = 0, rz = 0, rw = 0, dx = 0, dy = 0, dz = 0, dw = 0
        for (; c < end; c++) {
          const b = 4 * bones[c]
          let w = bind[4 * c + 3]
          if (rx * real[b] + ry * real[b + 1] + rz * real[b + 2] + rw * real[b + 3] < 0) w = -w
          rx += w * real[b]
          ry += w * real[b + 1]
          rz += w * real[b + 2]
          rw += w * real[b + 3]
          dx += w * dual[b]
          dy += w * dual[b + 1]
          dz += w * dual[b + 2]
          dw += w * dual[b + 3]
        }
        const length = Math.hypot(rx, ry, rz, rw) || 1
        qa.set(rx / length, ry / length, rz / length, rw / length)
        va.fromArray(rest, 3 * i).applyQuaternion(qa)
        qb.set(dx / length, dy / length, dz / length, dw / length).multiply(qa.conjugate())
        x = va.x + 2 * qb.x
        y = va.y + 2 * qb.y
        z = va.z + 2 * qb.z
      } else {
        for (; c < end; c++) {
          const k = 12 * bones[c]
          const bx = bind[4 * c]
          const by = bind[4 * c + 1]
          const bz = bind[4 * c + 2]
          const w = bind[4 * c + 3]
          x += now[k] * bx + now[k + 1] * by + now[k + 2] * bz + now[k + 3] * w
          y += now[k + 4] * bx + now[k + 5] * by + now[k + 6] * bz + now[k + 7] * w
          z += now[k + 8] * bx + now[k + 9] * by + now[k + 10] * bz + now[k + 11] * w
        }
      }
      points[3 * i] = x
      points[3 * i + 1] = y
      points[3 * i + 2] = z
    }
  }

  private findLegs(names: string[], rig: string): Leg[] {
    const { hip, knee, ankle } = legCentres(rig)
    return ([[-1, 'L'], [1, 'R']] as const).flatMap(([s, side]) => {
      const [thigh, shin] = [names.indexOf('thigh' + side), names.indexOf('shin' + side)]
      if (thigh < 0 || shin < 0) return []
      const upper = names.map((name) => ofThigh(name, side))
      const flesh: Leg['flesh'] = []
      for (let i = 0, c = 0; i < this.spans.length; i++) {
        let [above, below] = [0, 0]
        for (let j = 0; j < this.spans[i]; j++, c++) {
          if (upper[this.bones[c]]) above += this.bind[4 * c + 3]
          if (this.bones[c] === shin) below += this.bind[4 * c + 3]
        }
        if (above + below > 0) flesh.push(above >= below ? [i, 1, above] : [i, -1, below])
      }
      const at = ([x, y, z]: number[]) => new Vector3(s * x, y, z)
      return [{ thigh, shin, hip: at(hip), knee: at(knee), ankle: at(ankle), flesh }]
    })
  }

  /**
   * yoga: behind a knee that bends far, the thigh and the calf flatten where they meet, as soft flesh does. Without this
   * the two would go into each other. They meet on the plane through the knee that halves its angle.
   */
  private press() {
    const { now, points } = this
    for (const { thigh, shin, hip, knee, ankle, flesh } of this.legs) {
      apply(now, 12 * thigh, knee, va)
      const up = apply(now, 12 * thigh, hip, vb).sub(va).normalize()
      const down = apply(now, 12 * shin, ankle, vc).sub(va).normalize()
      // From 0 at 120 degrees to 1 at 95 degrees, so that nothing jumps.
      const strength = Math.min(1, Math.max(0, (120 - (up.angleTo(down) * 180) / Math.PI) / 25))
      if (strength === 0) continue
      const back = vd.copy(up).add(down).normalize()
      const normal = up.sub(down).normalize()
      for (const [vertex, side, share] of flesh) {
        const [x, y, z] = [points[3 * vertex] - va.x, points[3 * vertex + 1] - va.y, points[3 * vertex + 2] - va.z]
        const above = side * (x * normal.x + y * normal.y + z * normal.z)
        if (above > 0.03) continue
        // Up to the plane, with a round edge.
        const over = (Math.sqrt(above * above + 0.01 ** 2) - above) / 2
        // Only behind the knee, with a soft start.
        const behind = Math.min(1, Math.max(0, (x * back.x + y * back.y + z * back.z) / 0.02))
        const by = side * over * strength * behind * Math.min(1, 2 * share)
        points[3 * vertex] += by * normal.x
        points[3 * vertex + 1] += by * normal.y
        points[3 * vertex + 2] += by * normal.z
      }
    }
  }

  private findLaps(names: string[], rig: string): Lap[] {
    const { hip, knee } = legCentres(rig)
    const trunk = names.map((name) => /^(pelvis|spine|chest)/.test(name))
    return ([[-1, 'L'], [1, 'R']] as const).map(([s, side]) => {
      const thigh = names.indexOf('thigh' + side)
      const upper = names.map((name) => ofThigh(name, side))
      const flesh: number[] = []
      for (let i = 0, c = 0; i < this.spans.length; i++) {
        let [above, below] = [0, 0]
        for (let j = 0; j < this.spans[i]; j++, c++) {
          if (trunk[this.bones[c]]) above += this.bind[4 * c + 3]
          if (upper[this.bones[c]]) below += this.bind[4 * c + 3]
        }
        // The skin of the groin is beside the thighs, not on them.
        const rise = Math.min(1, (this.rest[3 * i + 1] - hip[1]) / 0.03)
        if (below > above) flesh.push(i, -1, Math.min(1, 2 * below))
        else if (above > 0.01 && rise > 0) flesh.push(i, 1, Math.min(rise, 2 * above))
      }
      return { thigh, hip: new Vector3(s * hip[0], hip[1], hip[2]), knee: new Vector3(s * knee[0], knee[1], knee[2]), flesh: new Float64Array(flesh) }
    })
  }

  /**
   * yoga: in a deep fold the belly lies on the thighs, and both give way where they meet, as soft flesh does. Without this they
   * would go into each other. Seen along the plane through the hip that halves its angle, each place has a lowest point of the
   * belly and a highest point of the thigh. Where these overlap, both go to the middle. Nothing else moves.
   */
  private fold() {
    if (!this.laps.length) return
    const { now, points, reach, give } = this
    const pelvis = 12 * this.joints.findIndex(({ name }) => name === 'pelvis')
    const chest = 12 * this.joints.findIndex(({ name }) => name === 'chest')
    give.fill(0)
    for (const { thigh, hip, knee, flesh } of this.laps) {
      const middle = apply(now, pelvis, va.set(0, hip.y, hip.z), vb)
      const up = apply(now, chest, this.neck, vc).sub(middle).normalize()
      apply(now, pelvis, hip, va)
      const down = apply(now, 12 * thigh, knee, vb).sub(va).normalize()
      // From 0 at 110 degrees to 1 at 80 degrees, so that nothing jumps.
      const strength = Math.min(1, Math.max(0, (110 - (up.angleTo(down) * 180) / Math.PI) / 30))
      if (strength === 0) continue
      const front = vd.copy(up).add(down).normalize()
      const normal = up.sub(down).normalize()
      const across = down.crossVectors(normal, front)
      const place = (vertex: number, axis: Vector3) =>
        (points[3 * vertex] - va.x) * axis.x + (points[3 * vertex + 1] - va.y) * axis.y + (points[3 * vertex + 2] - va.z) * axis.z
      reach[0].fill(-0.2)
      reach[1].fill(-0.2)
      for (let n = 0; n < flesh.length; n += 3) {
        const vertex = flesh[n]
        const side = flesh[n + 1]
        const a = place(vertex, front) / CELL
        const b = place(vertex, across) / CELL + (WIDE - 1) / 2
        if (a <= -2 || a >= DEEP + 1 || b <= -2 || b >= WIDE + 1) continue
        const grid = reach[side === 1 ? 0 : 1]
        const far = -side * place(vertex, normal)
        for (let i = Math.max(0, Math.floor(a) - 1); i <= Math.min(DEEP - 1, Math.floor(a) + 2); i++) {
          for (let j = Math.max(0, Math.floor(b) - 1); j <= Math.min(WIDE - 1, Math.floor(b) + 2); j++) {
            const here = far - 0.7 * CELL * Math.sqrt((a - i) * (a - i) + (b - j) * (b - j))
            if (here > grid[i * WIDE + j]) grid[i * WIDE + j] = here
          }
        }
      }
      const [belly, top] = reach
      const meet = (k: number) => (top[k] - belly[k]) / 2
      for (let n = 0; n < flesh.length; n += 3) {
        const vertex = flesh[n]
        const side = flesh[n + 1]
        const share = flesh[n + 2]
        const a = place(vertex, front) / CELL
        const b = place(vertex, across) / CELL + (WIDE - 1) / 2
        if (a <= 0 || a >= DEEP - 1 || b <= 0 || b >= WIDE - 1) continue
        const i = Math.floor(a)
        const j = Math.floor(b)
        const u = a - i
        const t = b - j
        const k = i * WIDE + j
        const at = (1 - u) * ((1 - t) * meet(k) + t * meet(k + 1)) + u * ((1 - t) * meet(k + WIDE) + t * meet(k + WIDE + 1))
        const above = side * (place(vertex, normal) - at)
        if (above > 0.02) continue
        // Up to the middle, with a round edge and a soft start at the hip.
        const over = (Math.sqrt(above * above + 0.006 ** 2) - above) / 2
        const by = side * over * strength * Math.min(1, a) * share
        // The middle of the belly may lie on both thighs. The one that presses more counts, so that left and right are the same.
        const k3 = 3 * vertex
        if (by * by <= give[k3] * give[k3] + give[k3 + 1] * give[k3 + 1] + give[k3 + 2] * give[k3 + 2]) continue
        give[k3] = by * normal.x
        give[k3 + 1] = by * normal.y
        give[k3 + 2] = by * normal.z
      }
    }
    for (let i = 0; i < give.length; i++) points[i] += give[i]
  }

  private shade() {
    const { points: p, normals: n, triangles } = this
    n.fill(0)
    for (let i = 0; i < triangles.length; i += 3) {
      const a = 3 * triangles[i]
      const b = 3 * triangles[i + 1]
      const c = 3 * triangles[i + 2]
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
      const x = uy * vz - uz * vy
      const y = uz * vx - ux * vz
      const z = ux * vy - uy * vx
      for (const k of [a, b, c]) {
        n[k] += x
        n[k + 1] += y
        n[k + 2] += z
      }
    }
    for (let i = 0; i < n.length; i += 3) {
      const length = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
      n[i] /= length
      n[i + 1] /= length
      n[i + 2] /= length
    }
  }
}

const scratch = new Float64Array(12)
const carrier = new Float64Array(12)
