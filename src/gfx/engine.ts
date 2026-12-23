import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { below, blocks, homeOf, note, roomy, settle, shift, spread, tie, type Box, type Label, type Spot } from './labels.ts'

/** One place of the game: a scene with its own camera and life. */
export interface Place {
  scene: THREE.Scene
  camera: THREE.Camera
  update(dt: number, t: number): void
  resize(w: number, h: number): void
  dispose(): void
  /** Strength, radius and threshold of the glow. */
  bloom?: [number, number, number]
}
export type Quality = 'auto' | 'vysoka' | 'usporna'

// Film grain, a soft vignette, a colour wash for hits and a slight split of colours at the edges.
const finish = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    time: { value: 0 },
    pulse: { value: 0 },
    tint: { value: new THREE.Color('#ff3b30') },
    still: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time; uniform float pulse; uniform vec3 tint; uniform float still;
    varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5;
      float r = dot(c, c);
      float shift = 0.0014 * r * 4.0 + pulse * 0.004;
      vec3 col = vec3(
        texture2D(tDiffuse, vUv + c * shift).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - c * shift).b);
      col *= 1.0 - smoothstep(0.18, 0.62, r) * 0.62;
      col += tint * pulse * smoothstep(0.08, 0.5, r) * 0.55;
      float g = hash(gl_FragCoord.xy + fract(time * (1.0 - still)) * 917.0) - 0.5;
      col += g * 0.022;
      gl_FragColor = vec4(col, 1.0);
    }`,
}

export class Engine {
  readonly renderer: THREE.WebGLRenderer
  private composer: EffectComposer
  private pass: RenderPass
  private glow: UnrealBloomPass
  private last: ShaderPass
  private place?: Place
  private frame = 0
  private clock = 0
  private before = 0
  private slow = 0
  private seen = 0
  private rung = 0
  private w = 1
  private h = 1
  /** The graphics card has taken the picture away and does not give it back. */
  onGone?: () => void
  private patience?: ReturnType<typeof setTimeout>
  quality: Quality
  still = false
  readonly canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, quality: Quality) {
    this.canvas = canvas
    this.quality = quality
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.12
    this.renderer.setClearColor('#04070a')
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })
    this.composer = new EffectComposer(this.renderer, target)
    this.pass = new RenderPass(new THREE.Scene(), new THREE.Camera())
    this.glow = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.7, 0.6, 0.2)
    this.last = new ShaderPass(finish)
    this.composer.addPass(this.pass)
    this.composer.addPass(this.glow)
    this.composer.addPass(new OutputPass())
    this.composer.addPass(this.last)
    this.resize()
    document.addEventListener('visibilitychange', this.wake)
    canvas.addEventListener('webglcontextlost', this.lost)
    canvas.addEventListener('webglcontextrestored', this.back)
  }
  /** Happens after the computer wakes up or in a long hidden tab. Mostly it comes back at once and three.js fills it again. */
  private lost = () => {
    clearTimeout(this.patience)
    this.patience = setTimeout(() => (document.hidden ? this.lost() : this.onGone?.()), 5000)
  }
  private back = () => {
    clearTimeout(this.patience)
    this.patience = undefined
  }
  /** Red wash over the whole picture. */
  hit(power: number, color = '#ff3b30') {
    const u = this.last.uniforms
    ;(u.tint.value as THREE.Color).set(color)
    u.pulse.value = Math.min(1, Math.max(u.pulse.value as number, power))
  }
  show(place: Place) {
    this.place?.dispose()
    this.place = place
    this.pass.scene = place.scene
    this.pass.camera = place.camera
    const [strength, radius, threshold] = place.bloom ?? [0.6, 0.6, 0.25]
    this.glow.strength = strength
    this.glow.radius = radius
    this.glow.threshold = threshold
    this.slow = this.seen = 0
    this.resize()
    this.wake()
  }
  clear(place: Place) {
    if (this.place !== place) return
    place.dispose()
    this.place = undefined
    cancelAnimationFrame(this.frame)
    this.frame = 0
  }
  private wake = () => {
    if (this.patience) this.lost()
    if (document.hidden || !this.place) {
      cancelAnimationFrame(this.frame)
      this.frame = 0
      return
    }
    if (this.frame) return
    this.before = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }
  private ratio() {
    const top = this.quality === 'usporna' ? 1 : Math.min(devicePixelRatio, this.quality === 'vysoka' ? 2 : 1.6)
    return Math.max(0.6, top * [1, 0.8, 0.62][this.rung])
  }
  resize = () => {
    const w = (this.w = Math.max(2, this.canvas.clientWidth))
    const h = (this.h = Math.max(2, this.canvas.clientHeight))
    const ratio = this.ratio()
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    this.composer.setPixelRatio(ratio)
    this.composer.setSize(w, h)
    // The glow is soft anyway, half of the resolution is enough for it.
    this.glow.setSize((w * ratio) / 2, (h * ratio) / 2)
    this.glow.enabled = this.quality !== 'usporna' && this.rung < 2
    this.place?.resize(w, h)
  }
  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    if (this.canvas.clientWidth !== this.w || this.canvas.clientHeight !== this.h) this.resize()
    const gap = now - this.before
    const dt = Math.min(0.05, gap / 1000)
    this.before = now
    this.clock += dt
    this.measure(gap)
    const u = this.last.uniforms
    u.time.value = this.clock
    u.still.value = this.still ? 1 : 0
    u.pulse.value = Math.max(0, (u.pulse.value as number) - dt * 1.9)
    this.place!.update(dt, this.clock)
    this.composer.render(dt)
  }
  /** Steps down once the machine clearly cannot keep up. */
  private measure(gap: number) {
    if (this.quality === 'vysoka' || gap > 400) return
    this.seen++
    if (gap > 31) this.slow++
    if (this.seen < 90) return
    if (this.slow > 50 && this.rung < 2) {
      this.rung++
      this.resize()
    }
    this.seen = this.slow = 0
  }
  setQuality(q: Quality) {
    if (q === this.quality) return
    this.quality = q
    this.rung = 0
    this.resize()
  }
  dispose() {
    cancelAnimationFrame(this.frame)
    this.back()
    document.removeEventListener('visibilitychange', this.wake)
    this.canvas.removeEventListener('webglcontextlost', this.lost)
    this.canvas.removeEventListener('webglcontextrestored', this.back)
    this.place?.dispose()
    this.composer.dispose()
    this.renderer.dispose()
  }
}

type Where = () => THREE.Vector3 | null
interface PinMore {
  /** A label steps aside when it would cover a spot or another label. A stop only needs to know where it is, a body how tall it is.
      The marks of the player look for a free side just like the small labels of a spot. */
  role?: 'label' | 'spot' | 'marks' | 'stop' | 'body'
  /** The spot is within reach right now. */
  near?: () => boolean
  /** Where the owner of the label stands. */
  foot?: Where
  /** The top of a body. */
  head?: Where
}
interface Pin extends Label, Spot {
  at: Where
  dy: number
  more: PinMore
  /** The part of the element whose size matters. */
  box: HTMLElement | null
  /** Where the label is drawn on its way to `push` and `drop`. */
  dx?: number
  down: number
  /** How far the small labels of a node stand from the place the style sheet gave them. */
  shift?: [number, number]
}
/** HTML elements which follow points of a scene. */
export class Pins {
  private list = new Map<HTMLElement, Pin>()
  private v = new THREE.Vector3()
  private w = 1
  private h = 1
  /** Labels grow upwards and their upper edge stops here, so the bar on top never covers them. */
  roof = 0
  /** Under this line begin the programs in the hand. */
  floor = 0
  /** Buttons which stand in the scene. */
  walls: Box[] = []
  /** Labels stay where they have stepped the last time, unless they cover a node which has to be free. */
  hold = false
  private sizes = new ResizeObserver((list) => list.forEach((e) => this.measure(e.target as HTMLElement)))
  private measure(box: HTMLElement) {
    const el = box.closest<HTMLElement>('.pin')!
    const p = this.list.get(el)
    if (!p) return
    p.wide = box.offsetWidth
    p.high = box.offsetHeight
    if (p.more.role !== 'label') p.home = homeOf(box)
  }
  resize(w: number, h: number) {
    this.w = w
    this.h = h
    for (const p of this.list.values()) if (p.box) this.measure(p.box)
  }
  add(el: HTMLElement, at: Where, dy = 0, more: PinMore = {}) {
    const part = { label: '.foe', spot: '.spot-tags', marks: '.me', stop: '', body: '' }[more.role ?? 'stop']
    const box = part ? el.querySelector<HTMLElement>(part) : null
    this.list.set(el, { at, dy, more, box, near: false, x: 0, y: 0, under: 0, wide: 0, high: 0, push: 0, drop: 0, way: '', down: 0 })
    if (box) this.sizes.observe(box)
    return () => {
      if (box) this.sizes.unobserve(box)
      this.list.delete(el)
    }
  }
  private flat(at: THREE.Vector3, dy: number, camera: THREE.Camera) {
    this.v.copy(at)
    this.v.y += dy
    this.v.project(camera)
    return { x: (this.v.x * 0.5 + 0.5) * this.w, y: (-this.v.y * 0.5 + 0.5) * this.h, seen: this.v.z <= 1 }
  }
  update(camera: THREE.Camera) {
    const labels: Pin[] = []
    const spots: Pin[] = []
    for (const [el, p] of this.list) {
      const at = p.at()
      const to = at && this.flat(at, p.dy, camera)
      el.style.visibility = to?.seen ? 'visible' : 'hidden'
      if (!to) continue
      p.x = to.x
      p.y = to.y
      const head = p.more.head?.()
      if (head) note(el, '--tall', Math.round(Math.max(0, to.y - this.flat(head, 0, camera).y)) + 'px')
      if (p.more.role === 'label') labels.push(p)
      else if (p.more.role === 'spot' || p.more.role === 'marks') {
        p.near = !!p.more.near?.()
        spots.push(p)
      }
    }
    const room = roomy(this.w, this.roof, this.floor || this.h, this.walls)
    settle(spots, room, this.hold)
    for (const p of spots) if (p.box) p.shift = shift(p.box, p, p.shift)
    for (const p of labels) {
      const at = p.more.foot?.()
      const foot = at ? this.flat(at, 0, camera).y : p.y
      const own = spots.find((s) => Math.abs(s.x - p.x) < 14 && Math.abs(s.y - foot) < 14)
      p.under = (own ? below(own) : foot + 14) + 5 + p.high
      p.y = Math.max(room.roof + p.high, p.y)
    }
    if (!this.hold || blocks(labels, spots)) spread(labels, spots, room)
    for (const [el, p] of this.list) {
      if (el.style.visibility === 'hidden') continue
      p.dx = p.dx === undefined ? p.push : p.dx + (p.push - p.dx) * 0.2
      p.down += (p.drop - p.down) * 0.2
      if (p.more.role === 'stop') note(el, '--x', Math.round(p.x) + 'px')
      if (p.more.role === 'label') tie(el, p.wide, p.dx, p.down)
      el.style.transform = `translate3d(${(p.x + p.dx).toFixed(1)}px,${(p.y + p.down).toFixed(1)}px,0)`
    }
  }
}

const loader = new THREE.TextureLoader()
const kept = new Map<string, THREE.Texture>()
/** Panoramas are shared by several scenes and stay in memory. */
export function picture(name: string): THREE.Texture {
  let t = kept.get(name)
  if (!t) {
    t = loader.load(`./art/${name}.webp`)
    t.colorSpace = THREE.SRGBColorSpace
    t.generateMipmaps = true
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.wrapS = THREE.MirroredRepeatWrapping
    t.wrapT = THREE.ClampToEdgeWrapping
    kept.set(name, t)
  }
  return t
}
/** A round soft light used for every halo. */
let halo: THREE.Texture | undefined
export function softDot(): THREE.Texture {
  if (halo) return halo
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  fill.addColorStop(0, 'rgba(255,255,255,1)')
  fill.addColorStop(0.18, 'rgba(255,255,255,.55)')
  fill.addColorStop(0.45, 'rgba(255,255,255,.14)')
  fill.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = fill
  g.fillRect(0, 0, 128, 128)
  halo = new THREE.CanvasTexture(c)
  return halo
}
const stays = new WeakSet<THREE.BufferGeometry>()
/** A shape which is used again and again, so it stays on the graphics card. */
export function lasting<T extends THREE.BufferGeometry>(shape: T): T {
  stays.add(shape)
  return shape
}
/** Gives back everything a part of a scene has taken on the graphics card. */
export function scrap(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh
    // All sprites share one shape, which belongs to three.js.
    if (!(o as THREE.Sprite).isSprite && !stays.has(m.geometry)) m.geometry?.dispose()
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose()
    const mat = m.material
    if (Array.isArray(mat)) for (const x of mat) x.dispose()
    else mat?.dispose()
  })
}
export const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)
export const out = (x: number) => 1 - Math.pow(1 - x, 3)
