/** Reads the files described in docs/FORMAT.md. */

export type Sex = 'male' | 'female'
export type Vec3 = [number, number, number]

export interface Framing {
  center: Vec3
  from: Vec3
  height: number
  width: number
  radius?: number
}

export interface Header {
  layout: Record<string, [offset: number, bytes: number]>
  counts: number[]
  colors: number[]
}

/** yoga: what a muscle does in the pose. */
export type MuscleView = 'working' | 'stretched'
/** yoga: first and last frame, both included. */
export type Segment = [number, number]

export interface ClipHeader extends Header {
  /** yoga: the entrance plays once, the hold repeats, and the exit only plays on request. */
  segments?: { enter: Segment; hold: Segment; exit?: Segment }
  /** yoga: the frames where the figure starts to breathe in or out. */
  breath?: [frame: number, phase: 'inhale' | 'exhale'][]
  /** yoga: the muscle of each group after the first, and the views that show it. */
  muscles?: { name: string; views: MuscleView[] }[]
  /** yoga: what touches which surface in which frames. The axis is "y" for the floor or the top of a prop, "wall", and "leg" for a foot on the other leg. */
  contacts?: [part: string, axis: 'y' | 'wall' | 'leg', height: number, frames: Segment[]][]
  /**
   * yoga: what the solver measured on its joints. `reach`: how far a hand or foot stays from its target at most, in metres.
   * During the hold, the least and the most of `chest`: degrees that the line from the hips to the neck rises above the floor;
   * and `neck`: degrees that the head is turned from the chest.
   */
  measured?: { reach: number; chest: [number, number]; neck: [number, number] }
  /** yoga: the belly and the thighs flatten where they meet in a deep fold. See `fold()` in skin.ts. */
  softHips?: boolean
  /** yoga: in a wrong form, the arms are somewhere else than in the correct form, and swing there from the shoulder. See `swing()` in skin.ts.
   * A number is how many degrees they go out to the sides on the way, around a leg. */
  armsSwing?: boolean | number
  /** yoga: a wrong form without this many of the first `parts` of the correct form. They get flatter until they are gone when the page changes the form. */
  bare?: number
  /** yoga: names of the visible props, for example "block". */
  props?: string[]
  /** yoga: a clip for development and tests, which must never ship. */
  fixture?: boolean
  rig: string
  rigHash: string
  fps: number
  steps: number[][]
  paths: Record<string, string>
  offsets?: string[]
  timings?: Record<string, string>
  overheadSwitch?: string
  prop?: string
  propJoints?: string[]
  stationary?: string
  /** Machines that stand still: name, position, and turn as a quaternion. */
  pieces?: [string, number, number, number, number, number, number, number][]
  /** Machine parts that move as they are. Their places are in the section `<path>Rigid`. */
  rigid?: string[]
  parts?: number[][]
  /** Height of a water surface. */
  water?: number
  shadows?: [number, number, number, number][]
  bounds?: [Vec3, Vec3]
  camera: Framing
  guides?: Record<string, Framing>
}

export interface RigHeader extends Header {
  joints: string[]
}

type Numbers = Float32Array | Uint16Array | Uint8Array
type Maker<T extends Numbers> = {
  new (buffer: ArrayBuffer, offset: number, length: number): T
  BYTES_PER_ELEMENT: number
}

export class Asset<H extends Header = Header> {
  constructor(
    readonly header: H,
    private readonly bytes: ArrayBuffer,
    private readonly start = 0,
  ) {}

  has(key: string) {
    return key in this.header.layout
  }

  array<T extends Numbers>(key: string, Type: Maker<T>): T {
    const span = this.header.layout[key]
    if (!span) throw new Error(`Missing section "${key}"`)
    const [offset, size] = span
    const from = this.start + offset
    if (offset < 0 || from + size > this.bytes.byteLength || size % Type.BYTES_PER_ELEMENT) {
      throw new Error(`Damaged section "${key}"`)
    }
    return new Type(this.bytes, from, size / Type.BYTES_PER_ELEMENT)
  }

  floats(key: string) {
    return this.array(key, Float32Array)
  }
}

/** A clip is one file: "TTF1", the payload offset, a JSON header, the payload. */
export function readClip(bytes: ArrayBuffer): Asset<ClipHeader> {
  const view = new DataView(bytes)
  if (bytes.byteLength < 16 || view.getUint32(0) !== 0x54544631) throw new Error('Not a TTF1 clip')
  const start = view.getUint32(4, true)
  if (start < 16 || start % 16 || start >= bytes.byteLength) throw new Error('Damaged TTF1 clip')
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, start - 8))) as ClipHeader
  return new Asset(header, bytes, start)
}

async function get(url: string, signal?: AbortSignal) {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`${response.status} for ${url}`)
  return response
}

/** Fetches clips, and keeps the rigs and equipment that many clips share. */
export class Library {
  private readonly shared = new Map<string, Promise<Asset>>()

  constructor(readonly base: string) {}

  async clip(id: string, sex: Sex, signal?: AbortSignal) {
    return readClip(await (await get(`${this.base}/clips/${id}-${sex}.bin`, signal)).arrayBuffer())
  }

  rig(name: string) {
    return this.pair('rigs', name) as Promise<Asset<RigHeader>>
  }

  equipment(name: string) {
    return this.pair('equipment', name)
  }

  skin(sex: Sex) {
    return `${this.base}/skins/${sex}.jpg`
  }

  private pair(folder: string, name: string) {
    const path = `${this.base}/${folder}/${name}`
    let asset = this.shared.get(path)
    if (!asset) {
      asset = Promise.all([
        get(`${path}.json`).then((r) => r.json() as Promise<Header>),
        get(`${path}.bin`).then((r) => r.arrayBuffer()),
      ]).then(([header, bytes]) => new Asset(header, bytes))
      // A failed download may be tried again.
      asset.catch(() => this.shared.delete(path))
      this.shared.set(path, asset)
    }
    return asset
  }
}
