import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Library, type Asset, type Framing, type Header, type MuscleView, type Segment, type Sex } from './asset'
import { paintMuscles, paintSpot } from './paint'
import { Skin, type Weights } from './skin'

export { Library, readClip } from './asset'
export type { ClipHeader, Framing, Header, MuscleView, RigHeader, Segment, Sex } from './asset'
export { Skin } from './skin'
export type { Weights } from './skin'

export interface Mistake {
  /** The form to show, for example "tempo". */
  id: string
  /** The part of the body to look at, for example "elbow". */
  region: string
}

export interface PlayerOptions {
  /** Address of the data folder. */
  data: string
  /** Colour of the working muscles. */
  accent?: THREE.ColorRepresentation
  /** yoga: colour of the stretched muscles. */
  stretched?: THREE.ColorRepresentation
  background?: THREE.ColorRepresentation | null
  /** yoga: after a new frame, and when playing or the form changes by itself. */
  onChange?: () => void
  /** A click on the body: 1 is the first muscle, 0 is none. */
  onMuscle?: (muscle: number) => void
}

const FOV = 6
/** yoga: seconds for a change of form. Upstream takes 0.6. */
const CHANGE = 2.5
/** yoga: how far the colour of a wrong form goes, from SPOTS in upstream's motions/build.py. */
const RADIUS: Record<string, number> = {
  knees: 0.1, elbows: 0.09, wrists: 0.1, shoulders: 0.1, hips: 0.12, feet: 0.1, arms: 0.09, back: 0.12, torso: 0.14, chest: 0.12, neck: 0.09,
  // yoga: the lower ribs and the lower back, with a narrow edge.
  ribs: 0.05,
}
const ease = (t: number) => t * t * (3 - 2 * t)

interface View {
  target: THREE.Vector3
  /** From the target to the camera, one unit long. */
  from: THREE.Vector3
  distance: number
}

interface Loaded {
  skin: Skin
  group: THREE.Group
  body: THREE.BufferGeometry
  props: [joint: number | null, object: THREE.Object3D][]
  parts: THREE.Mesh[]
  /** yoga: the parts that a wrong form can leave out, their places in `parts` of the file, their two ends, and how much of the height is drawn. */
  still: { mesh: THREE.Mesh; part: number; ends: number[]; height: number }[]
  rigid: THREE.Mesh[]
}

/** yoga: a muscle to colour, and how strongly, from 0 to 1. */
export interface Share {
  name: string
  share: number
}

/** Plays one exercise at a time in a canvas. */
export class ExercisePlayer {
  readonly library: Library
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200)
  private readonly controls: OrbitControls
  private readonly size: ResizeObserver
  private readonly paint = {
    tint: { value: new THREE.Color() },
    stretched: { value: new THREE.Color() },
  }
  private readonly skins = new Map<Sex, Promise<THREE.Texture>>()
  private loaded: Loaded | null = null
  private request: AbortController | null = null
  private raf = 0
  private last = 0
  private clock = 0
  private running = true
  private weights: Weights = { good: 1 }
  private change: { from: Weights; to: string; time: number } | null = null
  private move: { from: View; to: View; time: number } | null = null
  private home: View | null = null
  private shares: Record<MuscleView, Share[]> = { working: [], stretched: [] }
  private mistake: Mistake | null = null
  private active = true
  speed = 1

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly options: PlayerOptions,
  ) {
    this.library = new Library(options.data.replace(/\/$/, ''))
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    this.paint.tint.value.set(options.accent ?? 0xff5a4e)
    this.paint.stretched.value.set(options.stretched ?? 0xff8a4e)
    if (options.background != null) this.scene.background = new THREE.Color(options.background)
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c3cf, 1.5))
    for (const [strength, ...at] of [[2.1, -2.5, 5, 3.5], [0.9, 2, 2, -3], [0.5, 1, 0, 2]] as const) {
      const light = new THREE.DirectionalLight(0xffffff, strength)
      light.position.set(at[0], at[1], at[2])
      this.scene.add(light)
    }
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enablePan = false
    this.controls.dampingFactor = 0.08
    this.controls.enableDamping = true
    this.controls.minPolarAngle = THREE.MathUtils.degToRad(30)
    this.controls.maxPolarAngle = THREE.MathUtils.degToRad(100)
    this.controls.addEventListener('start', () => (this.move = null))
    // yoga: at the zoom limit, rounding makes the controls report a change in every frame, although nothing moves.
    const seen = new THREE.Vector3()
    this.controls.addEventListener('change', () => {
      if (this.camera.position.distanceToSquared(seen) < 1e-12) return
      seen.copy(this.camera.position)
      this.wake()
    })
    this.size = new ResizeObserver(() => this.resize())
    this.size.observe(canvas)
    let down: [number, number] = [0, 0]
    canvas.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]))
    canvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) this.pick(e)
    })
  }

  get playing() {
    return this.running
  }

  get frame() {
    return Math.floor(this.clock)
  }

  get frames() {
    return this.loaded?.skin.frames ?? 0
  }

  get fps() {
    return this.loaded?.skin.clip.header.fps ?? 30
  }

  /** yoga: a clip without segments is one hold. */
  get segments(): { enter: Segment; hold: Segment; exit?: Segment } {
    return this.loaded?.skin.clip.header.segments ?? { enter: [0, 0], hold: [0, Math.max(0, this.frames - 1)] }
  }

  /** yoga: whether the clip is in its exit, which only `seek` starts. */
  get leaving() {
    const { exit } = this.segments
    return Boolean(exit && this.clock >= exit[0])
  }

  get breath() {
    return this.loaded?.skin.clip.header.breath?.filter(([frame]) => frame <= this.clock).at(-1)?.[1] ?? null
  }

  /** yoga: the wrong form that still shows, also partly during a change. */
  get wrong() {
    return this.mistake
  }

  /** yoga: `from` is the segment to start in. */
  async load(id: string, sex: Sex, from: 'enter' | 'hold' = 'enter') {
    this.request?.abort()
    const request = (this.request = new AbortController())
    const clip = await this.library.clip(id, sex, request.signal)
    const { rig, prop, stationary, pieces = [], rigid = [] } = clip.header
    const [bones, moving, fixed, texture, ...machine] = await Promise.all([
      this.library.rig(rig),
      prop ? this.library.equipment(prop) : null,
      stationary ? this.library.equipment(stationary) : null,
      this.texture(sex),
      ...[...pieces.map(([name]) => name), ...rigid].map((name) => this.library.equipment(name)),
    ])
    if (request.signal.aborted) return false
    const skin = new Skin(clip, bones)
    this.clear()

    const group = new THREE.Group()
    const body = new THREE.BufferGeometry()
    const count = skin.weld.length
    for (const [name, size] of [['position', 3], ['normal', 3], ['paint', 2], ['rest', 3]] as const) {
      body.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size))
    }
    body.setAttribute('uv', new THREE.BufferAttribute(bones.array('uv', Uint16Array), 2, true))
    const rest = body.getAttribute('rest')
    skin.weld.forEach((id, i) => rest.setXYZ(i, skin.rest[3 * id]!, skin.rest[3 * id + 1]!, skin.rest[3 * id + 2]!))
    body.setIndex(new THREE.BufferAttribute(skin.indices, 1))
    const figure = new THREE.Mesh(body, this.skinMaterial(texture))
    figure.frustumCulled = false
    group.add(figure)

    if (fixed) group.add(equipment(fixed))
    const props: Loaded['props'] = []
    if (moving) {
      const mesh = equipment(moving)
      const joints = skin.propJoints.length ? skin.propJoints : [null]
      joints.forEach((joint, i) => props.push([joint, i ? mesh.clone() : mesh]))
      group.add(...props.map(([, object]) => object))
    }
    const parts: THREE.Mesh[] = []
    const still: Loaded['still'] = []
    for (const [i, part] of (clip.header.parts ?? []).entries()) {
      const mesh = primitive(part)
      group.add(mesh)
      if (part.length === 4) parts.push(mesh)
      else {
        stretch(mesh, part, 4)
        still.push({ mesh, part: i, ends: part.slice(4) as number[], height: 1 })
      }
    }
    machine.forEach((asset, i) => {
      const mesh = equipment(asset)
      if (i < pieces.length) place(mesh, pieces[i]!.slice(1) as number[], 0)
      group.add(mesh)
    })
    const turning = rigid.length ? (group.children.slice(-rigid.length) as THREE.Mesh[]) : []
    if (clip.header.water) group.add(surface(clip.header.water))
    if (clip.header.shadows && !clip.header.water) group.add(floor(clip.header.shadows))
    this.scene.add(group)
    this.loaded = { skin, group, body, props, parts, still, rigid: turning }

    this.clock = this.segments[from][0]
    this.last = 0
    this.weights = { good: 1 }
    this.change = this.move = this.mistake = null
    this.look(this.frameUp(clip.header.camera))
    this.draw()
    this.repaint()
    this.wake()
    return true
  }

  /** After the exit, playing starts at the entrance again. */
  play() {
    this.running = true
    if (this.clock === this.segments.exit?.[1]) this.seek(this.segments.enter[0])
    this.options.onChange?.()
    this.wake()
  }

  pause() {
    this.running = false
    this.options.onChange?.()
    this.wake()
  }

  /** yoga: plays the entrance again. */
  replay() {
    this.clock = this.segments.enter[0]
    this.play()
    this.draw()
  }

  seek(frame: number) {
    if (!this.frames) return
    this.clock = Math.min(this.frames - 1, Math.max(0, Math.round(frame)))
    this.draw()
    this.wake()
  }

  /** yoga: colours these muscles, solid when they work and hatched when they stretch. */
  highlight(shares: Partial<Record<MuscleView, Share[]>>) {
    this.shares = { working: [], stretched: [], ...shares }
    this.repaint()
    this.wake()
  }

  /** yoga: nothing is drawn while the canvas cannot be seen. */
  setActive(active: boolean) {
    this.active = active
    if (active) return this.wake()
    cancelAnimationFrame(this.raf)
    this.raf = this.last = 0
  }

  /** yoga: loads a wrong form from its own file, for `compare`. */
  async addForm(mode: string, id: string, sex: Sex) {
    const skin = this.loaded?.skin
    if (!skin || skin.modes.includes(mode)) return
    skin.addForm(mode, await this.library.clip(id, sex))
  }

  /** yoga: turns the camera by degrees. */
  orbit(right: number, up: number) {
    const at = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target))
    const { minPolarAngle, maxPolarAngle } = this.controls
    at.theta += THREE.MathUtils.degToRad(right)
    at.phi = THREE.MathUtils.clamp(at.phi - THREE.MathUtils.degToRad(up), minPolarAngle, maxPolarAngle)
    this.stand(at)
  }

  /** yoga: multiplies the distance of the camera. */
  zoom(factor: number) {
    const at = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target))
    at.radius = THREE.MathUtils.clamp(at.radius * factor, this.controls.minDistance, this.controls.maxDistance)
    this.stand(at)
  }

  /** yoga: stands at an angle in degrees. 0, 0 is the front. */
  face(azimuth: number, elevation: number) {
    const phi = THREE.MathUtils.degToRad(90 - elevation)
    this.stand(new THREE.Spherical(this.home?.distance ?? 1, phi, THREE.MathUtils.degToRad(azimuth)))
  }

  /** yoga: the picture as it is now, for review sheets and stills. */
  picture(type = 'image/png', quality?: number) {
    this.renderer.render(this.scene, this.camera)
    return this.canvas.toDataURL(type, quality)
  }

  resetView() {
    // yoga: without this, what is left of a drag would turn the camera away again.
    this.controls.enableDamping = false
    this.controls.update()
    this.controls.enableDamping = true
    if (this.home) this.go(this.home)
    this.wake()
  }

  private stand(at: THREE.Spherical) {
    this.move = null
    const from = new THREE.Vector3().setFromSpherical(at).normalize()
    this.look({ target: this.controls.target.clone(), from, distance: at.radius })
    this.wake()
  }

  /** yoga: changes slowly from the held pose to a wrong form and marks its place, or back to the good form with null. */
  compare(mistake: Mistake | null, immediately = false) {
    if (!this.loaded) return
    const { hold } = this.segments
    if (mistake && (this.clock < hold[0] || this.leaving)) this.clock = hold[0]
    const to = mistake?.id ?? 'good'
    // The mark stays until the last of the wrong form is gone.
    if (mistake) this.mistake = mistake
    this.change = this.weights[to] === 1 ? null : { from: { ...this.weights }, to, time: 0 }
    if (immediately) {
      this.change = null
      this.weights = { [to]: 1 }
    }
    if (!mistake && !this.change) this.mistake = null
    this.draw()
    this.repaint()
    this.wake()
  }

  dispose() {
    this.request?.abort()
    cancelAnimationFrame(this.raf)
    this.size.disconnect()
    this.controls.dispose()
    this.clear()
    for (const skin of this.skins.values()) void skin.then((t) => t.dispose())
    this.renderer.dispose()
    // yoga: browsers allow few contexts at a time, and every pose page opens one.
    this.renderer.forceContextLoss()
  }

  private clear() {
    if (!this.loaded) return
    this.scene.remove(this.loaded.group)
    this.loaded.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      object.geometry.dispose()
      for (const material of [object.material].flat() as THREE.Material[]) {
        if (material instanceof THREE.MeshBasicMaterial) material.map?.dispose()
        material.dispose()
      }
    })
    this.loaded = null
  }

  private texture(sex: Sex) {
    let skin = this.skins.get(sex)
    if (!skin) {
      skin = new THREE.TextureLoader().loadAsync(this.library.skin(sex)).then((texture) => {
        texture.colorSpace = THREE.SRGBColorSpace
        // The rigs count v from the top of the picture.
        texture.flipY = false
        texture.needsUpdate = true
        texture.anisotropy = 4
        return texture
      })
      skin.catch(() => this.skins.delete(sex))
      this.skins.set(sex, skin)
    }
    return skin
  }

  private skinMaterial(map: THREE.Texture) {
    // yoga: a neutral light gray. Upstream's tint is slightly blue.
    const material = new THREE.MeshStandardMaterial({ map, color: 0xdcdcdc, roughness: 0.6, side: THREE.DoubleSide })
    material.onBeforeCompile = (shader) => {
      for (const [name, uniform] of Object.entries(this.paint)) shader.uniforms['paint_' + name] = uniform
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 paint;\nattribute vec3 rest;\nvarying vec2 vPaint;\nvarying vec3 vRest;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = paint;\nvRest = rest;')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec2 vPaint;\nvarying vec3 vRest;\nuniform vec3 paint_tint, paint_stretched;',
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec2 mark = smoothstep(0.0, 1.0, clamp(vPaint, 0.0, 1.0));
          float along = (vRest.x + vRest.y + vRest.z) * 45.0;
          float edge = fwidth(along);
          mark.y *= smoothstep(0.5 - edge, 0.5 + edge, abs(fract(along) - 0.5) * 2.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, 0.75 * paint_stretched, mark.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, 0.65 * paint_tint, 0.95 * mark.x);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance += 0.2 * mark.x * paint_tint;`,
        )
    }
    return material
  }

  private repaint() {
    if (!this.loaded) return
    const { skin, body } = this.loaded
    const paint = body.getAttribute('paint') as THREE.BufferAttribute
    const none = new Float32Array(skin.points.length / 3)
    const muscles = (view: MuscleView) => {
      const groups = skin.clip.header.muscles ?? []
      const shares = groups.map(({ name, views }) => (views.includes(view) && this.shares[view].find((m) => m.name === name)?.share) || 0)
      return shares.some(Boolean) ? paintMuscles(skin, shares.map((share) => 0.8 * share)) : none
    }
    // A wrong form marks only its own place.
    const spot = this.mistake && paintSpot(skin, this.mistake.region, RADIUS[this.mistake.region] ?? 0.1)
    const working = this.mistake ? (spot?.map((w) => 1.2 * w) ?? none) : muscles('working')
    const stretched = this.mistake ? none : muscles('stretched')
    skin.weld.forEach((id, i) => paint.setXY(i, working[id]!, stretched[id]!))
    paint.needsUpdate = true
  }

  private draw() {
    if (!this.loaded) return
    const { skin, body, props, parts, still, rigid } = this.loaded
    skin.pose(this.frame, this.weights)
    const position = body.getAttribute('position').array as Float32Array
    const normal = body.getAttribute('normal').array as Float32Array
    for (let i = 0; i < skin.weld.length; i++) {
      const k = 3 * skin.weld[i]!
      for (let c = 0; c < 3; c++) {
        position[3 * i + c] = skin.points[k + c]!
        normal[3 * i + c] = skin.normals[k + c]!
      }
    }
    body.getAttribute('position').needsUpdate = true
    body.getAttribute('normal').needsUpdate = true
    for (const [joint, object] of props) {
      if (joint === null) object.position.copy(skin.bar)
      else skin.hold(joint, object.position, object.quaternion)
    }
    parts.forEach((part, i) => stretch(part, skin.ends, 6 * i))
    for (const prop of still) {
      const height = skin.standing(prop.part, this.weights)
      if (height === prop.height) continue
      prop.height = height
      const [x, y, z, x2, y2, z2] = prop.ends as [number, number, number, number, number, number]
      stretch(prop.mesh, [x, y, z, x + (x2 - x) * height, y + (y2 - y) * height, z + (z2 - z) * height], 0)
    }
    rigid.forEach((part, i) => place(part, skin.places, 7 * i))
    // yoga: the form that is shown, or "changing", so that a picture can wait for it.
    this.canvas.dataset.form = this.change ? 'changing' : Object.keys(this.weights)[0]
    this.options.onChange?.()
  }

  private wake() {
    if (this.active) this.raf ||= requestAnimationFrame((time) => this.tick(time))
  }

  private tick(time: number) {
    this.raf = 0
    // A tab in the background must not jump ahead when it comes back.
    const dt = Math.min(1 / 12, this.last ? (time - this.last) / 1000 : 0)
    this.last = time
    let stale = false
    if (this.loaded) {
      if (this.change) {
        const change = this.change
        change.time += dt
        const t = Math.min(1, change.time / CHANGE)
        this.weights = Object.fromEntries(Object.entries(change.from).map(([k, w]) => [k, w * (1 - ease(t))]))
        this.weights[change.to] = (this.weights[change.to] ?? 0) + ease(t)
        if (t === 1) {
          this.weights = { [change.to]: 1 }
          this.change = null
          if (change.to === 'good') {
            this.mistake = null
            this.repaint()
          }
        }
        stale = true
      }
      if (this.move) {
        const move = this.move
        move.time += dt
        const t = ease(Math.min(1, move.time / 0.44))
        this.look({
          target: move.from.target.clone().lerp(move.to.target, t),
          from: move.from.from.clone().lerp(move.to.from, t).normalize(),
          distance: move.from.distance + (move.to.distance - move.from.distance) * t,
        })
        if (t === 1) {
          this.look(move.to)
          this.move = null
        }
      }
      if (this.running) {
        const before = this.frame
        this.advance(dt * this.fps * this.speed)
        stale ||= before !== this.frame
      }
      if (stale) this.draw()
      if (!this.move) this.controls.update(dt)
    }
    this.renderer.render(this.scene, this.camera)
    if (this.loaded && (this.running || this.change || this.move)) this.wake()
    else this.last = 0
  }

  /** yoga: upstream repeats the whole clip. Here the hold repeats, and the exit stops at its end. */
  private advance(frames: number) {
    const { hold: [start, end], exit } = this.segments
    const leaving = this.leaving
    this.clock += frames
    if (leaving && exit) {
      if (this.clock < exit[1]) return
      this.clock = exit[1]
      this.running = false
    } else if (this.clock >= end) {
      // The last frame of the hold equals the first, so it is not shown twice.
      this.clock = end > start ? start + ((this.clock - end) % (end - start)) : end
    }
  }

  private view({ center, from, height, width }: Framing): View {
    const tall = Math.max(height, width / this.camera.aspect)
    return {
      target: new THREE.Vector3(...center),
      from: new THREE.Vector3(...from).normalize(),
      distance: tall / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))),
    }
  }

  /** yoga: the default view of a clip, and how near and far the camera may go from there. */
  private frameUp(camera: Framing) {
    this.home = this.view(camera)
    this.controls.minDistance = 0.6 * this.home.distance
    this.controls.maxDistance = 1.8 * this.home.distance
    return this.home
  }

  private look({ target, from, distance }: View) {
    this.controls.target.copy(target)
    this.camera.position.copy(target).addScaledVector(from, distance)
    this.camera.lookAt(target)
  }

  private go(to: View) {
    const from = this.camera.position.clone().sub(this.controls.target)
    const distance = from.length()
    this.move = { from: { target: this.controls.target.clone(), from: from.normalize(), distance }, to, time: 0 }
  }

  private resize() {
    const { clientWidth, clientHeight } = this.canvas
    if (!clientWidth || !clientHeight) return
    this.renderer.setSize(clientWidth, clientHeight, false)
    this.camera.aspect = clientWidth / clientHeight
    this.camera.updateProjectionMatrix()
    const header = this.loaded?.skin.clip.header
    if (header && this.home) {
      // yoga: the angle and zoom the learner chose stay.
      const from = this.camera.position.clone().sub(this.controls.target)
      const zoom = from.length() / this.home.distance
      const target = this.controls.target.clone()
      this.move = null
      this.look({ target, from: from.normalize(), distance: zoom * this.frameUp(header.camera).distance })
    }
    this.wake()
  }

  private pick(event: PointerEvent) {
    if (!this.loaded || !this.options.onMuscle) return
    const box = this.canvas.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera(
      new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2),
      this.camera,
    )
    const { points, triangles, clip } = this.loaded.skin
    const [a, b, c, hit] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    let nearest = Infinity
    let muscle = 0
    let start = 0
    clip.header.counts.forEach((size, group) => {
      for (let i = start; i < start + size; i += 3) {
        a.fromArray(points, 3 * triangles[i]!)
        b.fromArray(points, 3 * triangles[i + 1]!)
        c.fromArray(points, 3 * triangles[i + 2]!)
        if (!ray.ray.intersectTriangle(a, b, c, false, hit)) continue
        const distance = hit.distanceTo(ray.ray.origin)
        if (distance < nearest) {
          nearest = distance
          muscle = group
        }
      }
      start += size
    })
    this.options.onMuscle(muscle)
  }
}

/** yoga: props are neutral gray, #8C8C8C to #A6A6A6. Walls and mats are a lighter gray. */
function matte(color: number) {
  const level = color & 0xff
  const gray = color === level * 0x010101
  return gray && ((level >= 0x8c && level <= 0xa6) || level >= 0xe0) ? color : 0x999999
}

function equipment(asset: Asset<Header>) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(asset.floats('positions'), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(asset.floats('normals'), 3))
  geometry.setIndex(new THREE.BufferAttribute(asset.array('indices', Uint16Array), 1))
  let start = 0
  const materials = asset.header.colors.map((color, i) => {
    geometry.addGroup(start, asset.header.counts[i]!, i)
    start += asset.header.counts[i]!
    return new THREE.MeshStandardMaterial({ color: matte(color), roughness: 0.9, side: THREE.DoubleSide })
  })
  return new THREE.Mesh(geometry, materials)
}

/** Benches, bands and machines are made of cylinders, boxes and balls. */
function primitive([shape, width = 1, depth = 1, color = 0]: number[]) {
  const geometry =
    shape === 0 ? new THREE.CylinderGeometry(0.5, 0.5, 1, 24) : shape === 1 ? new THREE.BoxGeometry() : new THREE.SphereGeometry(0.5, 24, 16)
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: matte(color), roughness: 0.9 }))
  mesh.scale.set(width, 1, depth)
  return mesh
}

const up = new THREE.Vector3(0, 1, 0)
const head = new THREE.Vector3()
const tail = new THREE.Vector3()

function stretch(mesh: THREE.Mesh, ends: ArrayLike<number>, at: number) {
  tail.set(ends[at]!, ends[at + 1]!, ends[at + 2]!)
  head.set(ends[at + 3]!, ends[at + 4]!, ends[at + 5]!)
  const length = tail.distanceTo(head)
  mesh.visible = length > 0.0001
  if (!mesh.visible) return
  mesh.position.lerpVectors(tail, head, 0.5)
  mesh.scale.y = length
  mesh.quaternion.setFromUnitVectors(up, head.sub(tail).divideScalar(length))
}

function place(mesh: THREE.Mesh, at: ArrayLike<number>, i: number) {
  mesh.position.set(at[i]!, at[i + 1]!, at[i + 2]!)
  mesh.quaternion.set(at[i + 3]!, at[i + 4]!, at[i + 5]!, at[i + 6]!).normalize()
}

/** The surface of a pool: see-through, so the body stays visible above and below it. */
function surface(height: number) {
  const water = new THREE.MeshStandardMaterial({ color: 0x4aa3d8, roughness: 0.15, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.3), water)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = height
  mesh.renderOrder = 5
  return mesh
}

function floor(spots: [number, number, number, number][]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  for (const [x, z, radius, opacity] of spots) {
    const [cx, cy, r] = [(x + 1.25) * 204.8, (z + 1.25) * 204.8, radius * 204.8]
    const fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    fade.addColorStop(0, `rgba(0, 0, 0, ${opacity})`)
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, 512, 512)
  }
  const map = new THREE.CanvasTexture(canvas)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  return mesh
}
