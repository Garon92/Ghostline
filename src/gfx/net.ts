import * as THREE from 'three'
import type { Dive, NetNode, Who } from '../core/index.ts'
import { ease, out, Pins, scrap, softDot, type Place } from './engine.ts'
import { TAGGED, type Box } from './labels.ts'
import { bust, machine, pool, pose, walker, type Actor, type Portrait } from './people.ts'
import { FLOOR, painted, Stage } from './stage.ts'

// The inside of a server: low islands on a wet square, the city behind them. Everything here only
// shows what the engine has already decided, nothing in this file changes the game.

export type { Portrait } from './people.ts'
export interface Look {
  pos: number
  ice: { uid: number; k: string; node: number; asleep?: boolean; frozen?: boolean; face?: Portrait }[]
  /** Those on the side of the player: decoys, a passenger, the little shadow. */
  friends: { uid: number; node: number; k: 'klam' | 'host' | 'stin'; color?: string }[]
  /** Help which steps in at the end of the next turn. */
  next: { node: number; k: string }[]
  /** Nodes the goal is about, a light stands over them. */
  marks: number[]
  nodes: NetNode[]
  links: { a: number; b: number; cut: number; web: number; made?: boolean }[]
  /** Free or paid jumps from here. */
  near: number[]
  /** Nodes which labels must not cover, the player may want to touch them. */
  free: number[]
  /** While a target is being chosen the labels stand still, nothing may slip away from under a finger. */
  hold: boolean
  /** Buttons standing over the network, no label may go under them. */
  walls: Box[]
  danger: number[]
  zone: number[]
  targets: number[]
  hover: number
  /** ICE which would hurt the player if the turn ended now. */
  threats: number[]
  /** Messengers and the node each of them steps to next. */
  runs: { uid: number; to: number }[]
  /** The core still waits for its keys. */
  shut: boolean
  hidden: boolean
  /** 1 once the network searches for the player. */
  alarm: number
}
export interface Inset {
  top: number
  right: number
  bottom: number
  left: number
  /** Where the upper edge of a label over an ICE has to stop, and the lower edge of one under it. */
  roof?: number
  floor?: number
  /** The buttons in the right lower corner, when they reach higher than `bottom`. */
  corner?: { left: number; top: number }
}
interface Tween {
  t: number
  d: number
  run: (k: number) => void
  end?: () => void
}
const tints: Record<string, string> = {
  vstup: '#4fb8b0',
  data: '#ffc95c',
  rele: '#5fc6ff',
  stin: '#8a6bff',
  senzor: '#ff8a4a',
  zaznam: '#8cc8ff',
  cistic: '#7fe07a',
  jadro: '#eaf6ff',
  spac: '#ffd27a',
  klic: '#ffc95c',
  vychod: '#ff7a3a',
}
/** Things on the nodes: their size and where they stand, seen from the middle of the island. */
const things: Partial<Record<NetNode['k'], [k: string, size: number, x: number, z: number]>> = {
  vstup: ['vstup', 0.98, -0.34, -0.42],
  data: ['data', 0.62, 0.42, -0.34],
  jadro: ['jadro', 0.98, 0, 0],
  rele: ['rele', 0.72, 0.42, -0.4],
  senzor: ['senzor', 0.72, 0.42, -0.4],
  zaznam: ['zaznam', 0.6, 0.42, -0.36],
  cistic: ['cistic', 0.6, 0.42, -0.36],
  spac: ['spac', 0.92, 0, -0.08],
  klic: ['klic', 0.72, 0.3, -0.3],
  vychod: ['vychod', 1, 0.3, -0.4],
}

const slab = {
  vertex: `varying vec3 vP; varying vec3 vN; varying vec3 vL; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vL = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragment: `${painted}
    uniform vec3 glow; uniform float lit; varying vec3 vP; varying vec3 vN; varying vec3 vL;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    float hexa(vec2 p, float r){ const vec3 k = vec3(-0.8660254, 0.5, 0.5773503); p = abs(p); p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy; p -= vec2(clamp(p.x, -k.z * r, k.z * r), r); return length(p) * sign(p.y); }
    void main(){
      vec3 V = normalize(vP - cameraPosition);
      float top = step(0.5, vN.y);
      float grain = noise(vP.xz * 9.0) * 0.6 + noise(vP.xz * 31.0) * 0.4;
      vec3 c = vec3(0.019, 0.023, 0.028) * (0.6 + 0.9 * grain);
      vec3 N = normalize(vN + vec3(grain - 0.5, 0.0, noise(vP.zx * 9.0 + 4.0) - 0.5) * 0.12 * top);
      vec3 R = reflect(V, N);
      if (R.z < -0.02) {
        float far = (-wall.x - vP.z) / R.z;
        float fres = 0.05 + 0.5 * pow(clamp(1.0 - dot(-V, N), 0.0, 1.0), 4.0);
        c += cityAt(vP.xy + R.xy * far, 0.92) * fres * mix(0.4, 1.5, top);
      }
      // Grooves worn by many feet, like on the edge of a platform.
      float d = hexa(vL.zx, 0.6);
      float groove = smoothstep(0.012, 0.0, abs(d + 0.11)) + smoothstep(0.010, 0.0, abs(d + 0.15));
      c *= 1.0 - 0.6 * groove * top;
      c += vec3(0.05, 0.06, 0.07) * smoothstep(0.03, 0.0, abs(d + 0.012)) * top;
      c += glow * lit * (1.0 - top) * smoothstep(-0.2, 0.02, vL.y) * 0.5;
      gl_FragColor = vec4(c, 1.0);
    }`,
}
const plate = {
  vertex: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: `
    uniform vec3 who; uniform vec3 tint; uniform vec3 alarm; uniform float time; uniform float near; uniform float hot; uniform float danger; uniform float zone; uniform float aim; uniform float dim;
    uniform float here; uniform float foe; uniform float special; uniform float soon; uniform float jolt;
    varying vec2 vP;
    float hexa(vec2 p, float r){ const vec3 k = vec3(-0.8660254, 0.5, 0.5773503); p = abs(p); p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy; p -= vec2(clamp(p.x, -k.z * r, k.z * r), r); return length(p) * sign(p.y); }
    void main(){
      float d = hexa(vP, 0.6);
      float edge = smoothstep(0.034, 0.004, abs(d));
      float halo = exp(-max(d, 0.0) * 6.0) * step(0.0, d);
      float inside = smoothstep(0.015, -0.03, d);
      float beat = 0.5 + 0.5 * sin(time * 3.4);
      float r = length(vP);
      // A quiet edge belongs to everybody, the rest has to say something.
      vec3 c = vec3(0.34, 0.44, 0.5) * edge * mix(0.34, 0.16, dim);
      c += tint * special * (1.0 - dim) * (edge * 0.42 + inside * 0.09 * smoothstep(0.7, 0.0, r));
      float wave = fract(-d * 1.5 - time * 0.55);
      c += who * near * (edge * 1.7 + halo * 0.5 + inside * (0.1 + 0.34 * smoothstep(0.72, 1.0, wave) * smoothstep(-0.6, -0.05, d)));
      c += who * here * (edge * 0.9 + inside * 0.2 + halo * 0.22);
      c += who * hot * (inside * 0.5 + edge * 0.6);
      c += who * jolt * (edge + halo) * 1.4;
      c += alarm * foe * (inside * 0.24 * smoothstep(0.75, 0.05, r) + edge * 0.62 + halo * 0.12);
      // Stripes of a closed platform.
      float stripe = smoothstep(0.42, 0.54, abs(fract((vP.x + vP.y) * 2.4 - time * 0.3) - 0.5) * 2.0);
      c += alarm * danger * (inside * (0.12 + 0.62 * stripe) + edge * 1.7 + halo * (0.35 + 0.35 * beat));
      c += alarm * zone * (1.0 - danger) * (inside * (0.1 + 0.16 * stripe) + edge * 0.7);
      c += alarm * soon * (smoothstep(0.03, 0.0, abs(r - fract(time * 0.7) * 1.1)) * (1.0 - fract(time * 0.7)) * 1.5 + edge * (0.5 + 0.6 * beat));
      float a = atan(vP.y, vP.x) / 1.0471975;
      float corner = smoothstep(0.2, 0.28, abs(fract(a) - 0.5));
      c += vec3(1.0) * aim * (smoothstep(0.026, 0.0, abs(d - 0.12 - 0.035 * beat)) * corner * 1.9 + inside * 0.13);
      gl_FragColor = vec4(c, 1.0);
    }`,
}
const beam = {
  vertex: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: `
    uniform vec3 tint; uniform vec3 who; uniform float time; uniform float len; uniform float near; uniform float cut; uniform float web; uniform float made;
    varying vec2 vU;
    void main(){
      float w = abs(vU.y - 0.5) * 2.0;
      float x = vU.x * len;
      float rails = smoothstep(0.13, 0.03, abs(w - 0.62));
      float sleepers = smoothstep(0.5, 0.36, abs(fract(x * 3.4) - 0.5) * 2.0) * smoothstep(0.95, 0.85, w);
      float flow = smoothstep(0.7, 0.98, fract(x * 0.42 - time * mix(0.22, 0.75, near)));
      vec3 steel = vec3(0.3, 0.38, 0.43);
      vec3 c = steel * (rails * 0.42 + sleepers * 0.075) + tint * rails * (0.16 + flow * 0.75);
      c += who * near * (rails * (0.55 + flow * 1.2) + sleepers * 0.1);
      float gap = smoothstep(0.16, 0.24, abs(vU.x - 0.5));
      vec3 broken = vec3(1.0, 0.16, 0.1) * (rails * 0.9 + sleepers * 0.16) * gap * (0.6 + 0.4 * sin(time * 9.0 + x * 4.0));
      c = mix(c, broken, cut);
      float net = smoothstep(0.1, 0.0, abs(fract(x * 1.9 + w * 0.5) - 0.5)) + smoothstep(0.1, 0.0, abs(fract(x * 1.9 - w * 0.5) - 0.5));
      c += vec3(0.86, 0.72, 1.0) * net * web * 0.7;
      gl_FragColor = vec4(c * smoothstep(0.0, 0.05, vU.x) * smoothstep(1.0, 0.95, vU.x), 1.0);
    }`,
}
/** A light standing over what the dive is about, seen from every corner of the network. */
const beacon = `
  uniform vec3 tint; uniform float time; uniform float power; varying vec2 vU;
  void main(){
    float x = abs(vU.x - 0.5) * 2.0;
    float core = exp(-x * x * 26.0) * 0.8 + exp(-x * x * 4.0) * 0.22;
    float dust = 0.82 + 0.18 * sin(vU.y * 34.0 - time * 2.2 + sin(vU.x * 9.0));
    gl_FragColor = vec4(tint * core * dust * pow(max(0.0, 1.0 - vU.y), 1.5) * smoothstep(0.0, 0.03, vU.y) * power, 1.0);
  }`
interface Spot {
  at: THREE.Vector3
  mat: THREE.ShaderMaterial
  slab: THREE.ShaderMaterial
  tint: THREE.Color
  group: THREE.Group
  prop?: Actor
  /** The cage around a locked core. */
  shell?: Actor
  live?: (t: number) => void
  door?: Actor
  miner?: Actor
  trap?: Actor
  flood?: THREE.Object3D
  beacon?: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  jolt: number
}
/** Lords of the end stations. */
const BIG = new Set(['panther', 'regent', 'nyx', 'rook', 'vypravci'])
/** Those who should not look bigger than they are. */
const small: Partial<Record<string, number>> = { ulomek: 0.82, pesec: 0.92, parazit: 0.92, cestujici: 0.95 }
interface Somebody {
  a: Actor
  node: number
  busy: boolean
  /** Breathing starts at a different moment for everybody. */
  shift: number
  glow: THREE.Mesh
  ice?: THREE.Object3D
}

export class NetScene implements Place {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 160)
  readonly bloom: [number, number, number] = [0.5, 0.62, 0.62]
  private pins = new Pins()
  private free = new Set<number>()
  private spots: Spot[] = []
  private ribbons: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; key: string }[] = []
  private bodies = new Map<number, Somebody>()
  private friends = new Map<number, Somebody>()
  /** Those who are over and only finish their last movement. */
  private leaving = new Set<Somebody>()
  private ahead = new Map<string, { a: Actor; node: number }>()
  private faces = new Map<number, Portrait>()
  private me: Actor
  private meGlow: THREE.Mesh
  private meAt = new THREE.Vector3()
  private meBusy = false
  private arcs: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; key: string }[] = []
  private tweens: Tween[] = []
  private stage: Stage
  private alarm = 0
  private sparks: THREE.Points
  private grains: { p: THREE.Vector3; v: THREE.Vector3; life: number; max: number; c: THREE.Color; s: number }[] = []
  private shaking = 0
  private home = new THREE.Vector3()
  private gaze = new THREE.Vector3()
  private mouse = new THREE.Vector2()
  private lean = new THREE.Vector2()
  private w = 1
  private h = 1
  private inset: Inset = { top: 0, right: 0, bottom: 0, left: 0 }
  private line: THREE.Color
  private who: THREE.Color
  private portrait: boolean
  /** A phone held sideways: wide and with little height, so the rows are seen more from above. */
  private low: boolean
  private still: boolean
  readonly layers: number[]

  constructor(d: Dive, o: { color: string; who: string; art: string; portrait: boolean; low: boolean; still: boolean; kind: Who }) {
    this.portrait = o.portrait
    this.low = o.low
    this.still = o.still
    this.line = new THREE.Color(o.color)
    this.who = new THREE.Color(o.who)
    this.layers = d.nodes.map((n) => n.layer)
    const depth = Math.max(...this.layers)
    const long = o.portrait ? 4.4 + depth * 2.9 : (6.2 + depth * 2.75) * (o.low ? 1.36 : 1)
    // Between the bars and the programs of a short phone there is more room on the sides than ahead, so the network spreads out.
    const room = (innerWidth - 116) / Math.max(90, innerHeight - 490)
    const wide = o.portrait ? 3.9 * Math.min(2.1, Math.max(1, (room * long) / 12.4)) : o.low ? 4.7 : 5.5
    const spots = d.nodes.map((n) => {
      const lift = Math.sin(n.id * 2.4) * 0.08
      return o.portrait ? new THREE.Vector3(n.y * wide, lift, (0.5 - n.x) * long) : new THREE.Vector3((n.x - 0.5) * long, lift, n.y * wide)
    })
    this.stage = new Stage(this.scene, { art: o.art, far: Math.max(...spots.map((s) => -s.z), 0) + (o.portrait ? 5 : 4.6), still: o.still, narrow: o.portrait })
    this.scene.add(new THREE.HemisphereLight('#b9d4e2', '#0a1014', 1.6))
    const key = new THREE.DirectionalLight(this.stage.mist, 2.4)
    key.position.set(-4, 7, -9)
    this.scene.add(key)
    d.nodes.forEach((n, i) => this.spots.push(this.island(n, spots[i], d.goal.k === 'klice')))

    // ---- player
    this.me = walker(o.who)
    this.me.root.renderOrder = 6
    this.meGlow = pool(this.who, 2.6, 0.5)
    this.me.root.add(this.meGlow)
    this.scene.add(this.me.root)
    this.meAt.copy(this.spots[d.pos].at)
    this.me.root.position.copy(this.meAt)

    // ---- sparks
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(420 * 3), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(420 * 3), 3))
    this.sparks = new THREE.Points(
      g,
      new THREE.PointsMaterial({ size: 0.13, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    )
    this.sparks.frustumCulled = false
    this.sparks.renderOrder = 8
    this.scene.add(this.sparks)
    window.addEventListener('pointermove', this.point)
  }
  private point = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') this.mouse.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5)
  }

  // ---------------------------------------------------------------- building

  private island(n: NetNode, at: THREE.Vector3, keys: boolean): Spot {
    const tint = new THREE.Color(tints[n.k] ?? '#8fa3ad')
    const group = new THREE.Group()
    group.position.copy(at)
    const stone = new THREE.ShaderMaterial({
      vertexShader: slab.vertex,
      fragmentShader: slab.fragment,
      uniforms: { ...this.stage.shared, glow: { value: this.who.clone() }, lit: { value: 0 } },
    })
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.693, 0.62, 0.2, 6), stone)
    base.position.y = -0.1
    base.rotation.y = Math.PI / 6
    // A short foot stands in the water.
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, Math.max(0.1, at.y - FLOOR - 0.18), 6), stone)
    foot.position.y = -0.2 - (at.y - FLOOR - 0.18) / 2
    foot.rotation.y = Math.PI / 6
    const mat = new THREE.ShaderMaterial({
      vertexShader: plate.vertex,
      fragmentShader: plate.fragment,
      uniforms: {
        who: { value: this.who.clone().lerp(new THREE.Color('#ffffff'), 0.12) },
        tint: { value: tint },
        alarm: { value: new THREE.Color('#ff2414') },
        time: { value: 0 },
        ...Object.fromEntries(['near', 'hot', 'danger', 'zone', 'aim', 'dim', 'here', 'foe', 'soon', 'jolt'].map((k) => [k, { value: 0 }])),
        special: { value: n.k === 'uzel' ? 0 : 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const top = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), mat)
    top.rotation.x = -Math.PI / 2
    top.position.y = 0.012
    top.renderOrder = 1
    group.add(base, foot, top)
    this.scene.add(group)
    const spot: Spot = { at, mat, slab: stone, tint, group, jolt: 0 }
    const t = things[n.k]
    if (t) {
      const [k, size, x, z] = t
      const a = (spot.prop = machine(k, { hue: tints[n.k], size }))
      // Things stand aside so that somebody can share the island with them.
      a.root.position.copy(at).add(new THREE.Vector3(this.portrait && x ? x * 1.1 : x, 0, z))
      this.scene.add(a.root)
      if (n.k === 'jadro' && keys) {
        spot.shell = machine('sejf', { hue: '#ffb45c', size })
        spot.shell.root.position.copy(a.root.position)
        this.scene.add(spot.shell.root)
      }
    }
    if (n.k === 'stin') spot.live = this.smoke(group)
    return spot
  }
  private smoke(root: THREE.Group) {
    const list = Array.from({ length: 6 }, (_, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: i % 3 ? '#0d0a1c' : '#3a2480', transparent: true, opacity: i % 3 ? 0.85 : 0.4, depthWrite: false, depthTest: false }))
      s.scale.set(1.7, 1.2, 1)
      s.renderOrder = 6
      root.add(s)
      return s
    })
    return (t: number) =>
      list.forEach((s, i) => {
        const a = t * 0.3 + (i / list.length) * Math.PI * 2
        s.position.set(Math.cos(a) * 0.55, 0.32 + Math.sin(t * 0.7 + i) * 0.12, Math.sin(a) * 0.4)
      })
  }
  private ribbon(a: THREE.Vector3, b: THREE.Vector3) {
    const len = a.distanceTo(b)
    const mat = new THREE.ShaderMaterial({
      vertexShader: beam.vertex,
      fragmentShader: beam.fragment,
      uniforms: {
        tint: { value: this.line.clone() },
        who: { value: this.who },
        time: { value: 0 },
        len: { value: len },
        near: { value: 0 },
        cut: { value: 0 },
        web: { value: 0 },
        made: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(0.2, len - 1.18), 0.3), mat)
    mesh.rotation.x = -Math.PI / 2
    const holder = new THREE.Group()
    holder.add(mesh)
    holder.position.lerpVectors(a, b, 0.5).setY((a.y + b.y) / 2 - 0.03)
    holder.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
    holder.rotation.order = 'YZX'
    holder.rotation.z = Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z))
    this.scene.add(holder)
    return { mesh, mat }
  }
  private arc(a: THREE.Vector3, b: THREE.Vector3, color: string) {
    const mid = new THREE.Vector3().lerpVectors(a, b, 0.5)
    mid.y += 0.5 + a.distanceTo(b) * 0.13
    const curve = new THREE.QuadraticBezierCurve3(a.clone().setY(a.y + 0.8), mid, b.clone().setY(b.y + 0.9))
    const mat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, len: { value: curve.getLength() }, tint: { value: new THREE.Color(color) } },
      vertexShader: beam.vertex,
      fragmentShader: `uniform float time; uniform float len; uniform vec3 tint; varying vec2 vU;
        void main(){ float d = smoothstep(0.42, 0.5, fract(vU.x * len * 1.7 - time * 1.5)); float k = 0.25 + 0.75 * smoothstep(0.45, 1.0, vU.x); gl_FragColor = vec4(tint * d * k * 1.5, d); }`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    })
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 26, 0.02, 5), mat)
    mesh.renderOrder = 7
    this.scene.add(mesh)
    return { mesh, mat }
  }

  // ---------------------------------------------------------------- state

  /** Shows the given state. Bodies which are on their way finish it first. */
  sync(look: Look) {
    const near = new Set(look.near)
    this.free = new Set(look.free)
    this.pins.hold = look.hold
    this.pins.walls = look.walls
    this.alarm = look.alarm
    const danger = new Set(look.danger)
    const zone = new Set(look.zone)
    const aim = new Set(look.targets)
    const foes = new Set(look.ice.map((i) => i.node))
    const soon = new Set(look.next.map((x) => x.node))
    const marks = new Set(look.marks)
    for (const n of look.nodes) {
      const s = this.spots[n.id]
      const u = s.mat.uniforms
      u.near.value = near.has(n.id) ? 1 : 0
      u.danger.value = danger.has(n.id) ? 1 : 0
      u.zone.value = zone.has(n.id) ? 1 : 0
      u.aim.value = aim.has(n.id) ? 1 : 0
      u.hot.value = look.hover === n.id ? 1 : 0
      u.here.value = look.pos === n.id ? 1 : 0
      u.foe.value = foes.has(n.id) ? 1 : 0
      u.soon.value = soon.has(n.id) ? 1 : 0
      u.dim.value = n.done ? 1 : 0
      s.slab.uniforms.lit.value = near.has(n.id) || look.pos === n.id ? 1 : 0
      if (s.prop && n.k !== 'rele' && n.k !== 'senzor' && n.k !== 'vstup') {
        if (n.k === 'jadro') s.prop.u.grey.value = n.done ? 1 : 0
        else if (n.k !== 'vychod') s.prop.root.visible = !n.done
      }
      if (s.shell && s.shell.root.visible !== look.shut) {
        s.shell.root.visible = look.shut
        // The cage falls apart once both keys are in.
        if (!look.shut) {
          this.burst(n.id, '#ffc95c', 60, 1.4)
          this.ring(n.id, '#ffc95c', 3)
          this.column(s.at, '#eaf6ff')
        }
      }
      if (s.shell) s.prop!.root.visible = !look.shut
      this.light(s, marks.has(n.id))
      this.extra(s, 'door', !!n.door)
      this.extra(s, 'miner', !!n.miner)
      this.extra(s, 'trap', !!n.trap)
      this.extra(s, 'flood', !!n.flood)
    }
    look.links.forEach((l, i) => {
      const key = l.a + '-' + l.b
      let r = this.ribbons[i]
      if (!r || r.key !== key) {
        if (r) {
          r.mesh.parent?.removeFromParent()
          scrap(r.mesh)
        }
        r = this.ribbons[i] = { ...this.ribbon(this.spots[l.a].at, this.spots[l.b].at), key }
      }
      const u = r.mat.uniforms
      const to = l.a === look.pos ? l.b : l.b === look.pos ? l.a : -1
      u.near.value = to >= 0 && near.has(to) && !l.cut ? 1 : 0
      u.cut.value = l.cut ? 1 : 0
      u.web.value = l.web ? 1 : 0
      if (l.made) (u.tint.value as THREE.Color).set('#b79bff')
    })
    for (const i of look.ice) if (i.face) this.faces.set(i.uid, i.face)
    const alive = new Set(look.ice.map((i) => i.uid))
    for (const uid of [...this.bodies.keys()]) if (!alive.has(uid)) this.bury(this.bodies, uid)
    for (const i of look.ice) {
      const b = this.bodies.get(i.uid) ?? this.raise(i.uid, i.k, i.node, false)
      if (!b.busy && b.node !== i.node) {
        b.node = i.node
        b.a.root.position.copy(this.spots[i.node].at)
      }
      this.frost(b, !!i.frozen)
      b.a.u.grey.value = i.asleep ? 0.85 : i.frozen ? 0.5 : 0
    }
    if (!this.meBusy) this.meAt.copy(this.spots[look.pos].at)
    this.me.u.alpha.value = look.hidden ? 0.75 : 1
    this.me.u.holo.value = look.hidden ? 1 : 0
    const here = new Set(look.friends.map((x) => x.uid))
    for (const [uid, f] of [...this.friends])
      if (!here.has(uid)) {
        this.burst(f.node, '#' + f.a.hue.getHexString(), 22)
        this.bury(this.friends, uid)
      }
    for (const x of look.friends) {
      const f = this.friends.get(x.uid) ?? this.greet(x)
      if (!f.busy && f.node !== x.node) this.step(f, x.node)
    }
    this.foresee(look.next)
    this.threaten(look.threats, look.runs)
  }
  private greet(x: Look['friends'][number]): Somebody {
    // Whoever slept on the bench a moment ago still wears the same coat.
    const a = x.k === 'host' ? machine('cestujici', { hue: x.color, size: 1.06 }) : walker(x.color ?? (x.k === 'stin' ? '#8a7bd8' : '#5fe8d6'), { holo: true, size: x.k === 'stin' ? 0.62 : 0.98 })
    a.root.position.copy(this.spots[x.node].at)
    const glow = pool(a.hue, 2, x.k === 'host' ? 0.4 : 0.26)
    a.root.add(glow)
    this.scene.add(a.root)
    this.column(this.spots[x.node].at, '#' + a.hue.getHexString())
    const f: Somebody = { a, node: x.node, busy: false, shift: x.uid * 1.3, glow }
    this.friends.set(x.uid, f)
    return f
  }
  /** Whoever goes along walks a step behind. */
  private step(f: Somebody, to: number) {
    const from = f.a.root.position.clone()
    const at = this.spots[to].at
    f.node = to
    f.busy = true
    f.a.walk?.(true)
    f.a.look(at.x >= from.x)
    this.go(
      300,
      (k) => {
        f.a.root.position.lerpVectors(from, at, ease(k))
        f.a.root.position.y += Math.abs(Math.sin(Math.PI * k * 2)) * 0.08
      },
      () => {
        f.busy = false
        f.a.walk?.(false)
      },
    )
  }
  /** Outlines of those who are on their way in. */
  private foresee(next: Look['next']) {
    const want = new Map(next.map((x) => [x.k + x.node, x]))
    for (const [key, x] of [...this.ahead])
      if (!want.has(key)) {
        x.a.root.removeFromParent()
        scrap(x.a.root)
        this.ahead.delete(key)
      }
    for (const [key, x] of want)
      if (!this.ahead.has(key)) {
        const a = machine(x.k, { size: 0.94 })
        a.u.holo.value = 1
        a.root.position.copy(this.spots[x.node].at)
        this.scene.add(a.root)
        this.ahead.set(key, { a, node: x.node })
        this.column(this.spots[x.node].at, '#ff3a26')
      }
  }
  private light(s: Spot, on: boolean) {
    if (!!s.beacon === on) return
    if (!on) {
      s.beacon!.removeFromParent()
      scrap(s.beacon!)
      s.beacon = undefined
      return
    }
    const mat = new THREE.ShaderMaterial({
      vertexShader: beam.vertex,
      fragmentShader: beacon,
      uniforms: { tint: { value: s.tint.clone().lerp(new THREE.Color('#ffffff'), 0.35) }, time: { value: 0 }, power: { value: 0.85 } },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 9).translate(0, 4.5, 0), mat)
    m.position.copy(s.at)
    m.renderOrder = 3
    this.scene.add(m)
    s.beacon = m
  }
  private frost(b: Somebody, on: boolean) {
    if (on === !!b.ice) return
    if (!on) {
      b.ice!.removeFromParent()
      scrap(b.ice!)
      b.ice = undefined
      return
    }
    const tall = b.a.top * 0.92
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.74, tall, 6),
      new THREE.MeshStandardMaterial({ color: '#bfe9ff', transparent: true, opacity: 0.34, roughness: 0.12, metalness: 0.1, emissive: '#5fb8e8', emissiveIntensity: 0.42, depthWrite: false, depthTest: false }),
    )
    m.renderOrder = 6
    m.position.y = tall / 2
    b.a.root.add(m)
    b.ice = m
  }
  /** Red arrows lead from whoever would hurt the player, golden ones show where a messenger goes. */
  private threaten(uids: number[], runs: Look['runs'] = []) {
    const mine = this.meAt
    const want = [...uids.map((uid) => ({ uid, to: mine, color: '#ff2614' })), ...runs.map(({ uid, to }) => ({ uid, to: this.spots[to].at, color: '#ffab1f' }))].flatMap((x) => {
      const b = this.bodies.get(x.uid)
      return b && !b.busy ? [{ ...x, from: this.spots[b.node].at }] : []
    })
    const key = (uid: number, n: THREE.Vector3, to: THREE.Vector3) => `${uid}:${n.x.toFixed(1)},${n.z.toFixed(1)}>${to.x.toFixed(1)},${to.z.toFixed(1)}`
    const keys = new Set(want.map((x) => key(x.uid, x.from, x.to)))
    this.arcs = this.arcs.filter((a) => {
      if (keys.has(a.key)) return true
      a.mesh.removeFromParent()
      scrap(a.mesh)
      return false
    })
    if (this.meBusy) return
    for (const x of want) {
      const k = key(x.uid, x.from, x.to)
      if (!this.arcs.some((a) => a.key === k)) this.arcs.push({ ...this.arc(x.from, x.to, x.color), key: k })
    }
  }
  private extra(s: Spot, what: 'door' | 'miner' | 'trap' | 'flood', on: boolean) {
    if (!!s[what] === on) return
    if (!on) {
      const old = s[what]!
      const root = 'root' in old ? old.root : old
      root.removeFromParent()
      scrap(root)
      s[what] = undefined
      return
    }
    if (what === 'flood') {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.85, 0.16, 24),
        new THREE.MeshBasicMaterial({ color: new THREE.Color('#2f7fd6').multiplyScalar(0.55), toneMapped: false, transparent: true, opacity: 0.5 }),
      )
      m.position.copy(s.at)
      this.scene.add(m)
      s.flood = m
      return
    }
    const a = what === 'door' ? machine('vratka', { size: 0.72, hue: '#63f0dc' }) : what === 'miner' ? machine('tezba', { size: 0.62, hue: '#8fd95f' }) : machine('past', { size: 0.92, hue: '#ffb347' })
    a.root.position.copy(s.at)
    if (what === 'door') a.root.position.add(new THREE.Vector3(-0.42, 0, -0.44))
    if (what === 'miner') a.root.position.add(new THREE.Vector3(-0.5, 0, 0.34))
    this.scene.add(a.root)
    s[what] = a
  }

  // ---------------------------------------------------------------- happenings

  private go(d: number, run: (k: number) => void, end?: () => void) {
    if (d <= 0) {
      run(1)
      end?.()
      return
    }
    this.tweens.push({ t: 0, d: d / 1000, run, end })
  }
  /** Everything under way arrives at once. */
  settle() {
    for (const w of this.tweens.splice(0)) {
      w.run(1)
      w.end?.()
    }
  }
  hop(to: number, how: 'skok' | 'vratka' | 'krok', ms: number) {
    const { root } = this.me
    const a = root.position.clone()
    const b = this.spots[to].at
    this.meBusy = true
    this.threaten([])
    this.me.look(b.x >= a.x - 0.01)
    const done = () => {
      this.meBusy = false
      this.me.walk?.(false)
      this.meAt.copy(b)
      this.spots[to].jolt = 1
      this.ring(to, '#' + this.who.getHexString())
    }
    if (how === 'vratka') {
      this.column(a, '#63f0dc')
      this.go(
        ms,
        (k) => {
          const s = k < 0.5 ? 1 - k * 2 : (k - 0.5) * 2
          root.scale.set(Math.max(0.02, s), 1 + (1 - s) * 0.8, 1)
          root.position.copy(k < 0.5 ? a : b)
        },
        () => {
          root.scale.setScalar(1)
          this.column(b, '#63f0dc')
          done()
        },
      )
      return
    }
    this.me.walk?.(true)
    for (let i = 0; i < 3; i++) setTimeout(() => this.trail(b.x >= a.x - 0.01), i * ms * 0.28)
    const high = how === 'skok' ? 0.5 : 0.12
    this.go(
      ms,
      (k) => {
        root.position.lerpVectors(a, b, ease(k))
        root.position.y += Math.sin(Math.PI * k) * high
      },
      done,
    )
  }
  private trail(left: boolean) {
    const f = walker('#' + this.who.getHexString(), { holo: true })
    f.walk?.(true)
    f.look(left)
    f.root.position.copy(this.me.root.position)
    pose(f, this.camera, 0)
    this.scene.add(f.root)
    this.go(
      360,
      (k) => (f.u.alpha.value = 0.5 * (1 - k)),
      () => {
        f.root.removeFromParent()
        scrap(f.root)
      },
    )
  }
  raise(uid: number, k: string, node: number, show = true) {
    const face = this.faces.get(uid)
    const a = face ? bust(k, face, BIG.has(k)) : machine(k, { size: small[k] ?? 1 })
    a.root.position.copy(this.spots[node].at)
    const glow = pool(new THREE.Color('#ff3a24').lerp(a.hue, 0.35), BIG.has(k) ? 4 : 2.4, 0.42)
    a.root.add(glow)
    this.scene.add(a.root)
    const b: Somebody = { a, node, busy: false, shift: uid * 1.7, glow }
    this.bodies.set(uid, b)
    if (show) {
      this.column(this.spots[node].at, '#' + a.hue.getHexString())
      this.ring(node, '#ff5a3d', 1.7)
      b.busy = true
      this.go(
        340,
        (x) => {
          a.root.scale.set(out(x), Math.max(0.01, out(x)), 1)
          a.u.flash.value = (1 - x) * 0.8
        },
        () => {
          a.u.flash.value = 0
          b.busy = false
        },
      )
    }
    return b
  }
  private bury(list: Map<number, Somebody>, uid: number) {
    const b = list.get(uid)
    if (!b) return
    list.delete(uid)
    b.a.root.removeFromParent()
    scrap(b.a.root)
  }
  /** Takes somebody out of the game. The picture stays until the last movement is over. */
  private part(uid: number) {
    const b = this.bodies.get(uid)
    if (!b) return
    this.bodies.delete(uid)
    this.leaving.add(b)
    b.busy = true
    return b
  }
  private gone(b: Somebody) {
    this.leaving.delete(b)
    b.a.root.removeFromParent()
    scrap(b.a.root)
  }
  /** A beaten hacker flickers for a while, the connection does not hold any more. */
  stagger(uid: number, ms: number) {
    const b = this.bodies.get(uid)
    if (!b) return
    this.burst(b.node, '#' + b.a.hue.getHexString(), 44, 1.3)
    this.ring(b.node, '#ffd08a', 2.6)
    this.shake(0.3)
    this.go(ms, (k) => {
      b.a.u.flash.value = Math.max(0, 0.6 - k * 3)
      b.a.u.alpha.value = this.still ? 1 - k * 0.3 : Math.sin(k * 61) + Math.sin(k * 23) > 1.15 - k * 0.8 ? 0.3 : 1
    })
  }
  /** A messenger has reached the way out and the tunnel takes him. */
  away(uid: number, ms: number) {
    const b = this.part(uid)
    if (!b) return
    const from = b.a.root.position.clone()
    const to = (this.spots[b.node].prop?.root ?? b.a.root).position.clone()
    this.ring(b.node, '#ff5a3d', 2.4)
    this.go(
      ms,
      (k) => {
        b.a.root.position.lerpVectors(from, to, ease(k))
        b.a.root.scale.setScalar(1 - k * 0.45)
        b.a.u.alpha.value = 1 - k * k
      },
      () => this.gone(b),
    )
  }
  /** Pieces fly apart and the light goes out. */
  die(uid: number, ms: number) {
    const b = this.part(uid)
    if (!b) return
    const c = '#' + b.a.hue.getHexString()
    const lord = b.a.top > 3
    this.burst(b.node, c, lord ? 140 : 50, 1.6)
    this.ring(b.node, c, lord ? 4 : 2.2)
    if (lord) for (const [i, n] of this.spots.entries()) if (i !== b.node) setTimeout(() => this.ring(i, c, 1.2), n.at.distanceTo(this.spots[b.node].at) * 60)
    b.a.u.flash.value = 0.9
    const { x, y } = b.a.root.position
    this.go(
      ms,
      (k) => {
        // The picture is torn into a thin line, like an old screen which has been switched off.
        b.a.root.scale.set(1 + k * 0.7, Math.max(0.012, 1 - out(k)), 1)
        b.a.root.position.set(x + Math.sin(k * 60) * 0.05 * (1 - k), y + k * 0.6, b.a.root.position.z)
        b.a.u.flash.value = 0.9 * (1 - k)
        b.a.u.alpha.value = 1 - k * k
      },
      () => this.gone(b),
    )
  }
  walk(uid: number, path: number[], ms: number) {
    const b = this.bodies.get(uid)
    if (!b || path.length < 2) return
    b.busy = true
    b.node = path[path.length - 1]
    const list = path.map((n) => this.spots[n].at)
    const legs = list.length - 1
    let leg = -1
    this.go(
      ms,
      (k) => {
        const x = Math.min(legs - 1e-4, k * legs)
        const i = Math.floor(x)
        if (i !== leg) this.turn(b, list[(leg = i) + 1])
        b.a.root.position.lerpVectors(list[i], list[i + 1], ease(x - i))
        b.a.root.position.y += Math.sin(Math.PI * (x - i)) * 0.16
      },
      () => {
        b.busy = false
        b.a.root.position.copy(list[legs])
      },
    )
  }
  /** Figures are painted looking to the left. */
  private turn(b: Somebody, to: THREE.Vector3) {
    const dx = to.x - b.a.root.position.x
    if (Math.abs(dx) > 0.4) b.a.look(dx < 0)
  }
  private where(key: number | 'me'): THREE.Vector3 {
    if (key === 'me') return this.me.root.position
    return this.bodies.get(key)?.a.root.position ?? this.meAt
  }
  /** Attack from one body to another. */
  bolt(from: number | 'me', to: number | 'me' | { node: number }, color: string, heavy = false) {
    const a = this.where(from).clone()
    a.y += 0.9
    const b = (typeof to === 'object' ? this.spots[to.node].at : this.where(to)).clone()
    b.y += 0.75
    const len = Math.max(0.1, a.distanceTo(b))
    const w = heavy ? 0.42 : 0.22
    const mat = new THREE.ShaderMaterial({
      uniforms: { tint: { value: new THREE.Color(color) }, k: { value: 0 } },
      vertexShader: beam.vertex,
      fragmentShader: `uniform vec3 tint; uniform float k; varying vec2 vU;
        void main(){ float w = abs(vU.y - 0.5) * 2.0; float head = smoothstep(0.0, 0.25, vU.x - (k * 1.6 - 0.9)) * smoothstep(k * 1.9, k * 1.9 - 0.12, vU.x);
        vec3 c = mix(tint, vec3(1.0), smoothstep(0.35, 0.0, w)) * exp(-w * 3.0) * head * 3.0 * (1.0 - k * 0.6); gl_FragColor = vec4(c, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
    const m = new THREE.Mesh(new THREE.PlaneGeometry(len, w), mat)
    m.position.lerpVectors(a, b, 0.5)
    const dir = b.clone().sub(a).normalize()
    const eye = this.camera.position.clone().sub(m.position).normalize()
    const up = new THREE.Vector3().crossVectors(eye, dir).normalize()
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, up, new THREE.Vector3().crossVectors(dir, up)))
    m.renderOrder = 7
    mat.depthTest = false
    this.scene.add(m)
    this.go(
      heavy ? 300 : 220,
      (k) => (mat.uniforms.k.value = k),
      () => {
        m.removeFromParent()
        scrap(m)
      },
    )
    const c = new THREE.Color(color)
    this.spray(b, c, heavy ? 26 : 13, heavy ? 1.3 : 0.9)
    this.jab(from, b)
  }
  /** The attacker leans into the blow. */
  private jab(who: number | 'me', to: THREE.Vector3) {
    if (who === 'me') {
      if (this.meBusy) return
      const o = this.me.root
      const dir = to.clone().sub(o.position).setY(0).normalize().multiplyScalar(0.26)
      this.me.look(dir.x >= -0.01)
      this.go(200, (k) => {
        if (!this.meBusy) o.position.copy(this.meAt).addScaledVector(dir, Math.sin(Math.PI * k))
      })
      return
    }
    const b = this.bodies.get(who)
    if (!b || b.busy) return
    const home = this.spots[b.node].at
    this.turn(b, to)
    const dir = to.clone().sub(home).setY(0).normalize().multiplyScalar(0.42)
    b.busy = true
    this.go(
      260,
      (k) => {
        // Back a little, then a sharp move forward.
        const s = k < 0.3 ? -Math.sin((k / 0.3) * Math.PI) * 0.3 : Math.sin(((k - 0.3) / 0.7) * Math.PI)
        b.a.root.position.copy(home).addScaledVector(dir, s)
      },
      () => (b.busy = false),
    )
  }
  /** Somebody was struck. */
  wince(who: number | 'me', power = 1) {
    const b = who === 'me' ? undefined : this.bodies.get(who)
    const a = who === 'me' ? this.me : b?.a
    if (!a) return
    if (who === 'me') this.shake(0.12 + power * 0.1)
    this.go(
      200,
      (k) => {
        a.u.flash.value = (1 - k) * (who === 'me' ? 0.5 : 0.7)
        if (b?.busy) return
        const s = Math.sin(Math.PI * k) * 0.12 * power
        a.root.scale.set(1 + s, 1 - s, 1)
      },
      () => {
        a.u.flash.value = 0
        if (!b?.busy) a.root.scale.setScalar(1)
      },
    )
  }
  shake(n: number) {
    if (!this.still) this.shaking = Math.max(this.shaking, n)
  }
  private spray(at: THREE.Vector3, c: THREE.Color, n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      if (this.grains.length > 400) this.grains.shift()
      const a = Math.random() * Math.PI * 2
      const up = Math.random()
      this.grains.push({
        p: at.clone(),
        v: new THREE.Vector3(Math.cos(a) * (1 - up * 0.5), up * 1.4, Math.sin(a) * (1 - up * 0.5)).multiplyScalar(speed * (1.4 + Math.random() * 2.6)),
        life: 0,
        max: 0.35 + Math.random() * 0.5,
        c,
        s: 1,
      })
    }
  }
  burst(node: number, color: string, n = 24, speed = 1) {
    const at = this.spots[node].at.clone()
    at.y += 0.6
    this.spray(at, new THREE.Color(color), n, speed)
  }
  ring(node: number, color: string, size = 1.5) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 40), mat)
    m.rotation.x = -Math.PI / 2
    m.position.copy(this.spots[node].at)
    m.position.y += 0.05
    m.renderOrder = 2
    this.scene.add(m)
    this.go(
      460,
      (k) => {
        m.scale.setScalar(0.4 + out(k) * size)
        mat.opacity = 0.9 * (1 - k)
      },
      () => {
        m.removeFromParent()
        scrap(m)
      },
    )
  }
  private column(at: THREE.Vector3, color: string) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { tint: { value: new THREE.Color(color) }, k: { value: 0 } },
      vertexShader: beam.vertex,
      fragmentShader: `uniform vec3 tint; uniform float k; varying vec2 vU; void main(){ gl_FragColor = vec4(tint * (1.0 - vU.y) * (1.0 - k) * 1.5, 1.0); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 3.4, 18, 1, true), mat)
    m.renderOrder = 7
    m.position.copy(at)
    m.position.y += 1.7
    this.scene.add(m)
    this.go(
      420,
      (k) => {
        mat.uniforms.k.value = k
        m.scale.set(1 - k * 0.6, 1, 1 - k * 0.6)
      },
      () => {
        m.removeFromParent()
        scrap(m)
      },
    )
  }
  /** Marked islands go off, or a whole train runs through a row. */
  blast(nodes: number[], train: boolean, ms: number) {
    if (train && nodes.length) {
      for (const row of new Set(nodes.map((n) => this.layers[n]))) this.express(row, ms * 1.25)
      this.shake(0.34)
      return
    }
    for (const n of nodes) {
      this.column(this.spots[n].at, '#ff3a26')
      this.burst(n, '#ff6a4a', 14, 0.9)
      this.ring(n, '#ff5a3d', 1.8)
    }
    this.shake(0.16)
  }
  private express(row: number, ms: number) {
    const line = this.spots.filter((_, i) => this.layers[i] === row)
    const c = line.reduce((s, x) => s + (this.portrait ? x.at.z : x.at.x), 0) / Math.max(1, line.length)
    const g = new THREE.Group()
    for (let i = 0; i < 4; i++) {
      const car = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 1.35, 3.3),
        new THREE.MeshStandardMaterial({ color: '#141b20', metalness: 0.7, roughness: 0.35 }),
      )
      car.position.set(0, 0.85, -i * 3.5)
      for (const x of [-0.585, 0.585])
        for (let k = 0; k < 5; k++) {
          const w = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2a0').multiplyScalar(1.5), side: THREE.DoubleSide }))
          w.position.set(x, 0.2, -1.25 + k * 0.62)
          w.rotation.y = Math.PI / 2
          car.add(w)
        }
      g.add(car)
    }
    for (const x of [-0.32, 0.32]) {
      const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: '#fff3cf', depthWrite: false, blending: THREE.AdditiveBlending }))
      l.position.set(x, 0.6, 1.75)
      l.scale.setScalar(1.5)
      g.add(l)
    }
    if (this.portrait) g.rotation.y = Math.PI / 2
    this.scene.add(g)
    this.go(
      ms,
      (k) => {
        const p = -24 + k * 62
        if (this.portrait) g.position.set(p, 0, c)
        else g.position.set(c, 0, p)
      },
      () => {
        g.removeFromParent()
        scrap(g)
      },
    )
  }
  /** Data leaves the island and flies to the player. */
  loot(node: number, color: string) {
    const from = this.spots[node].at.clone()
    from.y += 0.7
    const c = new THREE.Color(color)
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
      s.scale.setScalar(0.34)
      this.scene.add(s)
      const side = new THREE.Vector3(Math.random() - 0.5, Math.random() * 1.6, Math.random() - 0.5).multiplyScalar(1.4)
      setTimeout(
        () =>
          this.go(
            380,
            (k) => {
              const to = this.me.root.position
              s.position.lerpVectors(from, to, ease(k)).addScaledVector(side, Math.sin(Math.PI * k))
              s.position.y += k * 0.7
              s.material.opacity = 1 - k * 0.4
            },
            () => {
              s.removeFromParent()
              s.material.dispose()
            },
          ),
        i * 28,
      )
    }
  }

  // ---------------------------------------------------------------- frame

  setInset(i: Inset) {
    this.inset = i
    this.pins.roof = i.roof ?? 0
    this.pins.floor = i.floor ?? 0
    this.fit()
  }
  /** Label position for a node (n12), ICE (i10003) or the player (me). */
  pin(el: HTMLElement, key: string, dy = 0) {
    const id = Number(key.slice(1))
    const v = new THREE.Vector3()
    // On an upright screen the way leads up, so the marks stand at the feet and leave the next node free.
    if (key === 'me') return this.portrait ? this.pins.add(el, () => this.me.root.position, 0, { role: 'marks' }) : this.pins.add(el, () => this.me.root.position, this.me.top + dy)
    if (key[0] === 'n') return this.pins.add(el, () => this.spots[id]?.at ?? null, dy, { role: 'spot', near: () => this.free.has(id) })
    // The body of somebody or of a thing, from the feet to the head.
    if (key[0] === 'b' || key[0] === 'o') {
      const who = () => (key[0] === 'b' ? this.bodies.get(id)?.a : this.spots[id]?.prop)
      const at = () => who()?.root.position ?? null
      return this.pins.add(el, at, 0, { role: 'body', head: () => (at() ? v.copy(at()!).add(this.up(who()!.top)) : null) })
    }
    return this.pins.add(
      el,
      () => {
        const b = this.bodies.get(id)
        return b ? v.copy(b.a.root.position).add(this.up(b.a.top + dy)) : null
      },
      0,
      { role: 'label', foot: () => this.bodies.get(id)?.a.root.position ?? null },
    )
  }
  private rise = new THREE.Vector3()
  /** Pictures lean back to face the camera, so their heads are not straight above the feet. */
  private up(n: number) {
    return this.rise.set(0, 1, 0).applyQuaternion(this.camera.quaternion).multiplyScalar(n)
  }
  resize(w: number, h: number) {
    this.w = w
    this.h = h
    this.pins.resize(w, h)
    this.camera.aspect = w / h
    this.fit()
  }
  /** Finds the closest view in which the whole network stays between the panels. */
  private fit() {
    const { camera, w, h } = this
    const { top, right, bottom, left, corner } = this.inset
    const aw = Math.max(60, w - left - right)
    const ah = Math.max(60, h - top - bottom)
    const dir = (this.portrait ? new THREE.Vector3(0, 1, 0.9) : this.low ? new THREE.Vector3(0, 1.05, 0.85) : new THREE.Vector3(0, 0.62, 1)).normalize()
    camera.clearViewOffset()
    const v = new THREE.Vector3()
    // Whoever is tallest may walk to any node.
    const tall = Math.max(2.05, ...[...this.bodies.values()].map((b) => b.a.top))
    let box = [0, 0, 0, 0]
    let slide = 0
    for (let dist = 9; dist < 90; dist *= 1.03) {
      camera.position.copy(dir).multiplyScalar(dist)
      camera.lookAt(0, 0, 0)
      camera.updateMatrixWorld()
      camera.updateProjectionMatrix()
      box = [1e9, 1e9, -1e9, -1e9]
      for (const s of this.spots)
        for (const y of [-0.3, tall]) {
          v.copy(s.at)
          v.y += y
          v.project(camera)
          const x = (v.x * 0.5 + 0.5) * w
          const yy = (-v.y * 0.5 + 0.5) * h
          box = [Math.min(box[0], x), Math.min(box[1], yy), Math.max(box[2], x), Math.max(box[3], yy)]
        }
      if (box[2] - box[0] > aw - 100 || box[3] - box[1] > ah) continue
      if (!corner) break
      // The network steps aside from the corner while there is room on the left, then it has to go further away.
      const [dx, dy] = [left + aw / 2 - (box[0] + box[2]) / 2, top + ah / 2 - (box[1] + box[3]) / 2]
      slide = 0
      for (const s of this.spots) {
        v.copy(s.at).project(camera)
        if ((-v.y * 0.5 + 0.5) * h + dy + 14 > corner.top) slide = Math.max(slide, (v.x * 0.5 + 0.5) * w + dx + TAGGED - corner.left)
      }
      if (slide <= box[0] + dx - left - 50) break
    }
    const cx = (box[0] + box[2]) / 2
    const cy = (box[1] + box[3]) / 2
    camera.setViewOffset(w, h, cx - (left + aw / 2) + slide, cy - (top + ah / 2), w, h)
    camera.updateProjectionMatrix()
    this.home.copy(camera.position)
  }
  update(dt: number, t: number) {
    for (const w of this.tweens.slice()) {
      w.t += dt
      const k = Math.min(1, w.t / w.d)
      w.run(k)
      if (k >= 1) {
        this.tweens.splice(this.tweens.indexOf(w), 1)
        w.end?.()
      }
    }
    // Camera follows the mouse a little and shakes with every blow.
    this.lean.lerp(this.mouse, Math.min(1, dt * 2.4))
    const sway = this.still ? 0 : 1
    this.camera.position.copy(this.home)
    this.camera.position.x += this.lean.x * 1.5 * sway + Math.sin(t * 0.21) * 0.18 * sway
    this.camera.position.y += -this.lean.y * 0.8 * sway + Math.sin(t * 0.17) * 0.1 * sway
    if (this.shaking > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * this.shaking
      this.camera.position.y += (Math.random() - 0.5) * this.shaking
      this.shaking *= Math.pow(0.004, dt)
    }
    this.camera.lookAt(this.gaze)
    this.camera.updateMatrixWorld()

    const { stage } = this
    stage.begin()
    if (!this.meBusy && !this.tweens.length) this.me.root.position.copy(this.meAt)
    pose(this.me, this.camera, t)
    stage.light(this.me.root.position, 0.8, 1.5, this.who)
    for (const b of [...this.bodies.values(), ...this.friends.values()]) {
      // Somebody who sleeps does not move, a nervous one breathes fast.
      if (!b.busy) b.a.root.position.y = this.spots[b.node].at.y + (b.a.u.grey.value || this.still ? 0 : Math.sin(t * 1.7 + b.shift) * 0.035)
      pose(b.a, this.camera, t)
      stage.light(b.a.root.position, 0.7, 1.1, b.a.hue)
      ;(b.glow.material as THREE.MeshBasicMaterial).opacity = b.a.u.grey.value ? 0.14 : 0.42
    }
    for (const b of this.leaving) pose(b.a, this.camera, t)
    for (const x of this.ahead.values()) {
      pose(x.a, this.camera, t)
      x.a.u.alpha.value = 0.7 + 0.3 * Math.sin(t * 5)
    }
    for (const s of this.spots) {
      s.live?.(t)
      for (const a of [s.prop, s.shell, s.door, s.miner, s.trap]) if (a) pose(a, this.camera, t)
      const u = s.mat.uniforms
      u.time.value = t
      s.jolt = Math.max(0, s.jolt - dt * 2.4)
      u.jolt.value = s.jolt
      if (s.beacon) {
        s.beacon.material.uniforms.time.value = t
        // It only turns around its own axis, a light does not lean.
        s.beacon.rotation.y = Math.atan2(this.camera.position.x - s.at.x, this.camera.position.z - s.at.z)
      }
      const special = (u.special.value as number) && !u.dim.value ? 0.4 : 0.06
      const lit = Math.max(special, (u.near.value as number) * 0.8, (u.danger.value as number) * 0.9) + s.jolt
      stage.light(s.at, 0.05, lit, (u.danger.value as number) ? (u.alarm.value as THREE.Color) : (u.near.value as number) ? this.who : s.tint)
    }
    stage.update(t, this.alarm)
    for (const r of this.ribbons) r.mat.uniforms.time.value = t
    for (const a of this.arcs) a.mat.uniforms.time.value = t

    const pos = this.sparks.geometry.attributes.position as THREE.BufferAttribute
    const col = this.sparks.geometry.attributes.color as THREE.BufferAttribute
    this.grains = this.grains.filter((g) => (g.life += dt) < g.max)
    this.grains.forEach((g, i) => {
      if (i >= 420) return
      g.v.y -= dt * 5.5
      g.v.multiplyScalar(Math.pow(0.28, dt))
      g.p.addScaledVector(g.v, dt)
      if (g.p.y < FLOOR + 0.05) g.v.y = Math.abs(g.v.y) * 0.4
      const k = 1 - g.life / g.max
      pos.setXYZ(i, g.p.x, g.p.y, g.p.z)
      col.setXYZ(i, g.c.r * k * 2.2, g.c.g * k * 2.2, g.c.b * k * 2.2)
    })
    this.sparks.geometry.setDrawRange(0, Math.min(420, this.grains.length))
    pos.needsUpdate = col.needsUpdate = true
    this.pins.update(this.camera)
  }
  dispose() {
    window.removeEventListener('pointermove', this.point)
    this.tweens = []
    scrap(this.scene)
  }
}
