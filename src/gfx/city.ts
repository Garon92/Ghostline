import * as THREE from 'three'
import { ease, lasting, picture, Pins, scrap, softDot, type Place } from './engine.ts'

// The night city from above. Both the map of a ride and the map of all districts live here.

export interface Stop {
  x: number
  z: number
  color: string
  /** Light of the houses around, 0 dark to 1 fully lit. */
  lit: number
  big?: boolean
}
export interface Rail {
  a: number
  b: number
  color: string
}
export type RailState = 'plain' | 'done' | 'open' | 'faint'
interface Spec {
  stops: Stop[]
  rails: Rail[]
  seed: number
  color: string
  still: boolean
  portrait: boolean
  /** Half sizes of the built area. */
  wide: number
  deep: number
  houses?: number
}
const rnd = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}
const house = {
  vertex: `
    attribute vec3 info; varying vec3 vP; varying vec3 vN; varying vec3 vI; varying float vH; varying vec3 vL;
    void main(){
      vec4 w = instanceMatrix * vec4(position, 1.0);
      vL = position; vP = (modelMatrix * w).xyz; vN = normalize(mat3(instanceMatrix) * normal); vI = info; vH = instanceMatrix[1][1];
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
    }`,
  fragment: `
    uniform float time; uniform vec3 haze; uniform vec3 line; uniform float deep;
    varying vec3 vP; varying vec3 vN; varying vec3 vI; varying float vH; varying vec3 vL;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main(){
      float flat_ = step(0.5, abs(vN.y));
      float y = vP.y;
      vec3 warm = vec3(1.0, 0.60, 0.26);
      vec3 c = vec3(0.0032, 0.0054, 0.0078) * (0.8 + 1.1 * max(vN.z, 0.0) + 0.5 * abs(vN.x));
      if (flat_ < 0.5) {
        float across = abs(vN.x) > 0.5 ? vL.z : vL.x;
        float along = abs(vN.x) > 0.5 ? vP.z : vP.x;
        vec2 g = vec2(along * 9.5, y * 7.5);
        vec2 id = floor(g); vec2 f = fract(g);
        vec2 w = fwidth(g);
        float fade = 1.0 - smoothstep(0.5, 1.5, max(w.x, w.y));
        vec2 e = min(w, 0.4);
        float pane = smoothstep(0.2 - e.x, 0.2 + e.x, f.x) * (1.0 - smoothstep(0.8 - e.x, 0.8 + e.x, f.x))
                   * smoothstep(0.28 - e.y, 0.28 + e.y, f.y) * (1.0 - smoothstep(0.78 - e.y, 0.78 + e.y, f.y));
        float h = hash(id + vI.x * 91.7);
        float tone = hash(id * 1.7 + vI.x * 13.0);
        float kind = fract(vI.x * 7.13);
        // Flats light single rooms, offices whole floors, the rest only the staircase.
        float room = step(h, vI.y);
        float storey = step(hash(vec2(id.y, vI.x * 51.0)), vI.y * 0.9) * step(0.22, h);
        float stairs = (1.0 - smoothstep(0.05, 0.075, abs(across - 0.22))) * step(0.12, h) * step(0.2, vI.y + 0.16);
        float on = kind < 0.6 ? room : kind < 0.82 ? storey : max(room * 0.5, stairs);
        vec3 lamp = mix(warm, vec3(0.55, 0.82, 1.0), step(0.78, kind < 0.6 ? tone : fract(vI.x * 3.3)));
        float flick = 0.88 + 0.12 * sin(time * (1.0 + tone * 5.0) + h * 40.0);
        c += lamp * pane * on * flick * (0.3 + 0.9 * tone) * 0.95 * fade;
        c += lamp * vI.y * 0.10 * (1.0 - fade);
        // Signs which nobody has switched off.
        float shop = fract(vI.x * 17.31);
        if (vN.z > 0.5 && shop > 0.80 && vH > 0.55) {
          vec3 neon = shop > 0.93 ? vec3(1.0, 0.16, 0.42) : shop > 0.865 ? line : vec3(1.0, 0.42, 0.08);
          float top = vH * 0.9, low = vH * 0.36;
          float dx = abs(across - (shop > 0.9 ? 0.24 : -0.22));
          float in_ = (1.0 - smoothstep(0.075, 0.095, dx)) * smoothstep(low - 0.02, low + 0.01, y) * (1.0 - smoothstep(top - 0.01, top + 0.02, y));
          float glyph = 0.25 + 0.75 * step(0.42, hash(floor(vec2(across * 34.0, y * 26.0)) + vI.x * 7.0));
          float hum = 0.82 + 0.18 * step(-0.92, sin(time * 3.1 + vI.x * 60.0) * sin(time * 0.7 + vI.x * 11.0));
          c += neon * in_ * glyph * hum * 1.5;
          c += neon * exp(-dx * 7.0) * 0.045 * hum * smoothstep(low - 0.3, low, y);
        }
        // Light and mist of the streets climb up the walls.
        c += mix(line, warm, step(0.5, fract(vI.x * 5.7))) * exp(-y * 3.4) * (0.016 + vI.y * 0.09);
      } else {
        vec2 r = abs(vL.xz) * 2.0; float rim = smoothstep(0.88, 0.99, max(r.x, r.y));
        float boxes = step(0.7, hash(floor(vL.xz * 5.0 + 2.5) + vI.x * 40.0)) * step(max(r.x, r.y), 0.8);
        c += vec3(0.006, 0.009, 0.011) * boxes;
        c += line * rim * (0.012 + vI.z * 0.12);
        c += vec3(1.0, 0.10, 0.06) * vI.z * (1.0 - smoothstep(0.0, 0.16, length(vL.xz))) * (0.4 + 0.6 * sin(time * 2.2 + vI.x * 30.0)) * 3.0;
      }
      c = mix(c, haze * 1.25, exp(-y * 3.0) * 0.45);
      float d = length(vP.xz) / deep;
      c = mix(c, haze, smoothstep(0.36, 1.05, d) * 0.95);
      gl_FragColor = vec4(c, 1.0);
    }`,
}
const street = {
  vertex: `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragment: `
    uniform vec3 haze; uniform vec3 line; uniform float deep; uniform float time; uniform vec4 lamps[48]; uniform vec3 tints[48]; uniform sampler2D sky; uniform float still;
    varying vec3 vP;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    void main(){
      vec2 p = vP.xz;
      vec3 V = normalize(vP - cameraPosition);
      float wet = smoothstep(0.3, 0.7, noise(p * 0.5));
      vec3 R = reflect(V, normalize(vec3((noise(p * 3.0) - 0.5) * 0.12, 1.0, (noise(p * 3.0 + 9.0) - 0.5) * 0.12)));
      vec3 s = textureLod(sky, vec2(0.5 + R.x * 0.4, 0.2 + R.y * 0.6), 5.5).rgb;
      vec3 c = vec3(0.0022, 0.0042, 0.0062) + s * line * 0.05 * mix(0.2, 1.0, wet);
      // Streets with cars crawling through them.
      vec2 q = p / 1.6; vec2 g = abs(fract(q) - 0.5); vec2 id = floor(q);
      float ax = smoothstep(0.462, 0.5, g.x); float az = smoothstep(0.462, 0.5, g.y);
      c += vec3(0.9, 0.55, 0.28) * (ax + az) * 0.010;
      float t = time * (1.0 - still);
      // Headlights come one way, tail lights leave the other.
      float dx = step(0.5, fract(q.x)); float dz = step(0.5, fract(q.y));
      float cx = ax * smoothstep(0.94, 0.985, fract(p.y * 0.23 + (dx * 2.0 - 1.0) * t * (0.05 + 0.05 * hash(vec2(id.x, 3.0))) + hash(vec2(id.x, 7.0 + dx))));
      float cz = az * smoothstep(0.94, 0.985, fract(p.x * 0.23 + (dz * 2.0 - 1.0) * t * (0.05 + 0.05 * hash(vec2(id.y, 5.0))) + hash(vec2(id.y, 1.0 + dz))));
      vec3 front = vec3(1.0, 0.86, 0.62), back = vec3(1.0, 0.13, 0.06);
      c += (cx * mix(front, back, dx) + cz * mix(front, back, dz)) * 0.62;
      for (int i = 0; i < 48; i++) {
        if (lamps[i].w <= 0.0) continue;
        vec2 d = lamps[i].xz - p; float r = dot(d, d);
        c += tints[i] * lamps[i].w * (0.020 / (0.22 + r)) * mix(0.35, 1.3, wet);
      }
      c += haze * 0.4 * noise(p * 0.7 + vec2(t * 0.05, 0.0));
      float far = length(p) / deep;
      c = mix(c, haze, smoothstep(0.36, 1.05, far) * 0.95);
      gl_FragColor = vec4(c, 1.0);
    }`,
}
const railShader = {
  vertex: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: `uniform vec3 tint; uniform float time; uniform float len; uniform float power; uniform float flow; varying vec2 vU;
    void main(){ float x = vU.x * len; float d = smoothstep(0.45, 0.9, fract(x * 0.9 - time * 0.9)); gl_FragColor = vec4(tint * (power + flow * d * 1.4), 1.0); }`,
}
const TOP = 1.05

export class CityScene implements Place {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 140)
  readonly bloom: [number, number, number] = [0.55, 0.7, 0.3]
  private pins = new Pins()
  private o: Spec
  private at: THREE.Vector3[]
  private rails: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; path: THREE.CurvePath<THREE.Vector3> | THREE.Curve<THREE.Vector3>; rail: Rail }[] = []
  private posts: { ring: THREE.Mesh; mat: THREE.MeshBasicMaterial; beam: THREE.Mesh; beamMat: THREE.ShaderMaterial; power: number }[] = []
  private houses!: THREE.InstancedMesh
  private info!: THREE.InstancedBufferAttribute
  private owner: number[] = []
  private noise: number[] = []
  private want: number[]
  private have: number[]
  private mats: THREE.ShaderMaterial[] = []
  private train = new THREE.Group()
  private trip?: { t: number; d: number; from: number; end: () => void }
  /** The rails under the train and how far each point of them is from the beginning. */
  private way: { p: THREE.Vector3[]; s: number[] } = { p: [], s: [] }
  private w = 1
  private h = 1
  private inset = { top: 0, right: 0, bottom: 0, left: 0 }
  private box = { x: 0, z: 0, wide: 1, deep: 1 }
  private eye = new THREE.Vector3()
  private aimAt = new THREE.Vector3()
  private mouse = new THREE.Vector2()
  private lean = new THREE.Vector2()
  private snap = true
  private view = { cx: 0, cy: 0, dist: 20 }

  constructor(o: Spec) {
    this.o = o
    const line = new THREE.Color(o.color)
    const haze = line.clone().lerp(new THREE.Color('#0d2733'), 0.7).multiplyScalar(0.075)
    this.scene.background = haze
    const deep = Math.max(o.wide, o.deep) * 1.5
    this.at = o.stops.map((s) => new THREE.Vector3(s.x, TOP, s.z))
    this.want = o.stops.map((s) => s.lit)
    this.have = this.want.slice()
    const common = { time: { value: 0 }, haze: { value: haze }, line: { value: line }, deep: { value: deep } }

    const ground = new THREE.ShaderMaterial({
      vertexShader: street.vertex,
      fragmentShader: street.fragment,
      uniforms: {
        ...common,
        still: { value: o.still ? 1 : 0 },
        sky: { value: picture('neon') },
        lamps: { value: Array.from({ length: 48 }, (_, i) => (o.stops[i] ? new THREE.Vector4(o.stops[i].x, 0, o.stops[i].z, o.stops[i].big ? 2.6 : /^#[c-f][0-9a-f][c-f][0-9a-f][c-f]/.test(o.stops[i].color) ? 0.45 : 1) : new THREE.Vector4())) },
        tints: { value: Array.from({ length: 48 }, (_, i) => new THREE.Color(o.stops[i]?.color ?? '#000')) },
      },
    })
    this.mats.push(ground)
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(deep * 4, deep * 4), ground)
    plane.rotation.x = -Math.PI / 2
    this.scene.add(plane)
    this.build(common)
    for (const r of o.rails) this.lay(r)
    o.stops.forEach((s, i) => this.post(s, i))
    this.scene.add(this.locomotive(o.color))
    if (!o.still) this.rain(common)
    window.addEventListener('pointermove', this.point)
  }
  private point = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') this.mouse.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5)
  }

  private build(common: Record<string, { value: unknown }>) {
    const o = this.o
    const r = rnd(o.seed)
    const lots: { x: number; z: number; sx: number; sz: number; h: number; near: number; y: number }[] = []
    const step = 0.8
    const reachX = o.wide * 1.55
    const reachZ = o.deep * 1.75
    const tracks = this.o.rails.map((rail) => this.route(rail).getSpacedPoints(46))
    const slope = o.portrait ? 2 : 0.98
    for (let x = -reachX; x < reachX; x += step)
      for (let z = -reachZ; z < reachZ; z += step) {
        const px = x + (r() - 0.5) * 0.24
        const pz = z + (r() - 0.5) * 0.24
        // Streets stay free.
        if (Math.abs(((px / 1.6 + 1000) % 1) - 0.5) > 0.44 || Math.abs(((pz / 1.6 + 1000) % 1) - 0.5) > 0.44) continue
        let near = 0
        let best = 1e9
        o.stops.forEach((s, i) => {
          const d = (s.x - px) ** 2 + (s.z - pz) ** 2
          if (d < best) {
            best = d
            near = i
          }
        })
        if (best < 0.62) continue
        let gap = 1e9
        for (const t of tracks) for (const p of t) gap = Math.min(gap, (p.x - px) ** 2 + (p.z - pz) ** 2)
        if (gap < 0.2) continue
        const out = Math.hypot(px / reachX, pz / reachZ)
        if (r() < out * 0.45) continue
        const close = Math.min(1, Math.sqrt(Math.min(gap, best)) / 1.6)
        const tall = r()
        const back = 1 + Math.max(0, -pz / reachZ) * 1.1
        // Nothing in front of the track may hide it from the camera.
        let cap = 9
        for (const t of tracks)
          for (const p of t) if (Math.abs(p.x - px) < 0.62 && pz > p.z - 0.4) cap = Math.min(cap, 0.86 + Math.max(0, pz - p.z - 0.35) * slope)
        const h = Math.min(cap, (0.16 + tall * tall * tall * 2.3 * back * (1 - out * 0.3)) * (0.28 + close * 0.92) + 0.1)
        const lot = { x: px, z: pz, sx: 0.4 + r() * 0.36, sz: 0.4 + r() * 0.36, h, near, y: 0 }
        lots.push(lot)
        // Towers step back towards the top.
        if (h > 1.05 && h * 1.5 < cap && r() < 0.7) lots.push({ ...lot, sx: lot.sx * 0.62, sz: lot.sz * 0.62, y: h, h: h * (0.18 + r() * 0.3) })
      }
    const n = lots.length
    const geo = new THREE.BoxGeometry(1, 1, 1)
    geo.translate(0, 0.5, 0)
    this.info = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)
    geo.setAttribute('info', this.info)
    const mat = new THREE.ShaderMaterial({ vertexShader: house.vertex, fragmentShader: house.fragment, uniforms: { ...common } })
    this.mats.push(mat)
    this.houses = new THREE.InstancedMesh(geo, mat, n)
    const m = new THREE.Matrix4()
    lots.forEach((l, i) => {
      m.makeScale(l.sx, l.h, l.sz)
      m.setPosition(l.x, l.y, l.z)
      this.houses.setMatrixAt(i, m)
      this.owner.push(l.near)
      this.noise.push(0.55 + r() * 0.9)
      this.info.setXYZ(i, r(), this.glow(i), (l.y ? l.y > 1.2 : l.h > 1.6 && !(lots[i + 1]?.y && lots[i + 1].x === l.x)) && r() < 0.75 ? 1 : 0)
    })
    this.houses.frustumCulled = false
    this.scene.add(this.houses)
  }
  private rain(common: Record<string, { value: unknown }>) {
    const n = 900
    const at = new Float32Array(n * 6)
    const end = new Float32Array(n * 2)
    const r = rnd(7)
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * this.o.wide * 2.8
      const z = (r() - 0.5) * this.o.deep * 3
      const y = r()
      at.set([x, y, z, x, y, z], i * 6)
      end.set([0, 1], i * 2)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(at, 3))
    geo.setAttribute('end', new THREE.BufferAttribute(end, 1))
    const mat = new THREE.ShaderMaterial({
      vertexShader: `attribute float end; uniform float time; varying float vA;
        void main(){ float y = fract(position.y - time * (0.9 + 0.35 * fract(position.x * 7.1))) * 7.0 + end * 0.34; vA = end * 0.5 + 0.12;
        gl_Position = projectionMatrix * viewMatrix * vec4(position.x + y * 0.05, y, position.z, 1.0); }`,
      fragmentShader: `uniform vec3 line; varying float vA; void main(){ gl_FragColor = vec4(mix(line, vec3(0.8, 0.95, 1.0), 0.6) * vA * 0.16, 1.0); }`,
      uniforms: { ...common },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    this.mats.push(mat)
    const drops = new THREE.LineSegments(geo, mat)
    drops.frustumCulled = false
    this.scene.add(drops)
  }
  private glow(i: number) {
    return Math.min(0.9, (0.03 + this.have[this.owner[i]] * 0.56) * this.noise[i])
  }
  /** Rails run straight and turn in two soft bends, as on every metro plan. */
  private route(r: Rail): THREE.CurvePath<THREE.Vector3> {
    const a = this.at[r.a]
    const b = this.at[r.b]
    const path = new THREE.CurvePath<THREE.Vector3>()
    const flat = !this.o.portrait
    const main = flat ? b.x - a.x : b.z - a.z
    const side = flat ? b.z - a.z : b.x - a.x
    const mk = (m: number, s: number) =>
      flat ? new THREE.Vector3(a.x + m, TOP, a.z + s) : new THREE.Vector3(a.x + s, TOP, a.z + m)
    if (Math.abs(side) < 0.05) {
      path.add(new THREE.LineCurve3(a.clone(), b.clone()))
      return path
    }
    const lead = Math.sign(main) * Math.max(0.15, (Math.abs(main) - Math.min(Math.abs(side), Math.abs(main) * 0.7)) / 2)
    const p1 = mk(lead, 0)
    const p2 = mk(main - lead, side)
    const soft = 0.24
    const c1 = p1.clone().lerp(a, soft)
    const c2 = p1.clone().lerp(p2, soft)
    const c3 = p2.clone().lerp(p1, soft)
    const c4 = p2.clone().lerp(b, soft)
    path.add(new THREE.LineCurve3(a.clone(), c1))
    path.add(new THREE.QuadraticBezierCurve3(c1, p1, c2))
    path.add(new THREE.LineCurve3(c2, c3))
    path.add(new THREE.QuadraticBezierCurve3(c3, p2, c4))
    path.add(new THREE.LineCurve3(c4, b.clone()))
    return path
  }
  private lay(rail: Rail) {
    const path = this.route(rail)
    const mat = new THREE.ShaderMaterial({
      vertexShader: railShader.vertex,
      fragmentShader: railShader.fragment,
      uniforms: { tint: { value: new THREE.Color(rail.color) }, time: { value: 0 }, len: { value: path.getLength() }, power: { value: 0.3 }, flow: { value: 0 } },
    })
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, 48, 0.05, 6), mat)
    this.scene.add(mesh)
    this.rails.push({ mesh, mat, path, rail })
    // Pillars carry the track above the roofs.
    const legs = Math.max(1, Math.floor(path.getLength() / 1.4))
    for (let i = 1; i <= legs; i++) {
      const p = path.getPoint(i / (legs + 1))
      const leg = new THREE.Mesh(LEG, LEG_MAT)
      leg.position.set(p.x, TOP / 2, p.z)
      this.scene.add(leg)
    }
  }
  private post(s: Stop, i: number) {
    const mat = new THREE.MeshBasicMaterial({ color: s.color, toneMapped: false })
    const ring = new THREE.Mesh(new THREE.TorusGeometry(s.big ? 0.42 : 0.27, 0.05, 8, 30), mat)
    ring.rotation.x = Math.PI / 2
    ring.position.copy(this.at[i])
    const disc = new THREE.Mesh(new THREE.CircleGeometry(s.big ? 0.42 : 0.27, 30), new THREE.MeshBasicMaterial({ color: '#050a0d' }))
    disc.rotation.x = -Math.PI / 2
    disc.position.copy(this.at[i]).setY(TOP + 0.004)
    // The edges of the cone fade away, otherwise it looks like a strip of paper.
    const beamMat = new THREE.ShaderMaterial({
      vertexShader: `varying vec2 vU; varying vec3 vN; varying vec3 vP; void main(){ vU = uv; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform vec3 tint; uniform float power; varying vec2 vU; varying vec3 vN; varying vec3 vP;
        void main(){ vec3 n = normalize(vN), v = normalize(vP); float edge = pow(abs(n.x) < 1.0 ? sqrt(max(0.0, 1.0 - n.x * n.x)) : 0.0, 3.0) * step(0.0, -dot(n, v));
        gl_FragColor = vec4(tint * pow(clamp(1.0 - vU.y, 0.0, 1.0), 2.2) * edge * power * 0.5, 1.0); }`,
      uniforms: { tint: { value: new THREE.Color(s.color) }, power: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 2.6, 24, 1, true), beamMat)
    beam.position.copy(this.at[i]).setY(TOP + 1.3)
    const leg = new THREE.Mesh(LEG, LEG_MAT)
    leg.position.copy(this.at[i]).setY(TOP / 2)
    leg.scale.set(2, 1, 2)
    this.scene.add(ring, disc, beam, leg)
    this.posts.push({ ring, mat, beam, beamMat, power: 0 })
  }
  private locomotive(color: string) {
    const g = this.train
    g.scale.setScalar(1.75)
    for (let i = 0; i < 3; i++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.46), new THREE.MeshBasicMaterial({ color: '#0a1216' }))
      const lit = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.07, 0.42), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe9b0').multiplyScalar(1.05), toneMapped: false }))
      lit.position.y = 0.02
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.216, 0.035, 0.44), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.4), toneMapped: false }))
      band.position.y = -0.055
      car.add(lit, band)
      car.userData.back = i * 0.5
      g.add(car)
    }
    const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: '#fff2cc', depthWrite: false, blending: THREE.AdditiveBlending }))
    lamp.scale.setScalar(0.7)
    lamp.userData.back = -0.3
    g.add(lamp)
    g.visible = false
    return g
  }

  // ---------------------------------------------------------------- state

  /** Strength of the light above a stop. */
  light(i: number, power: number, color?: string) {
    const p = this.posts[i]
    if (!p) return
    p.power = power
    if (color) {
      p.mat.color.set(color)
      ;(p.beamMat.uniforms.tint.value as THREE.Color).set(color)
    }
  }
  rail(i: number, state: RailState) {
    const u = this.rails[i]?.mat.uniforms
    if (!u) return
    u.power.value = { plain: 0.26, done: 1.1, open: 0.5, faint: 0.08 }[state]
    u.flow.value = state === 'open' ? 1 : 0
  }
  /** Houses around a stop light up slowly. */
  shine(i: number, lit: number, now = false) {
    this.want[i] = lit
    if (now) {
      this.have[i] = lit
      this.repaint()
    }
  }
  private repaint() {
    for (let i = 0; i < this.owner.length; i++) this.info.setY(i, this.glow(i))
    this.info.needsUpdate = true
  }
  /** Points of the track between two stops. Without a track the train goes straight. */
  private between(from: number, to: number) {
    const r = this.rails.find((x) => (x.rail.a === from && x.rail.b === to) || (x.rail.a === to && x.rail.b === from))
    const path = r ? r.path.getSpacedPoints(60) : [this.at[from], this.at[to]].map((p) => p.clone())
    if (r && r.rail.a !== from) path.reverse()
    return path
  }
  private survey(p: THREE.Vector3[]) {
    const s = [0]
    for (let i = 1; i < p.length; i++) s.push(s[i - 1] + p[i].distanceTo(p[i - 1]))
    this.way = { p, s }
    return s.at(-1)!
  }
  /** Lays every carriage on the rails, the first one `x` from their beginning. */
  private roll(x: number) {
    const { p, s } = this.way
    const k = this.train.scale.x
    const at = (d: number, out: THREE.Vector3) => {
      const c = Math.max(0, d)
      let i = 1
      while (i < s.length - 1 && s[i] < c) i++
      out.lerpVectors(p[i - 1], p[i], (c - s[i - 1]) / (s[i] - s[i - 1] || 1))
      // Behind the first point the track goes on straight.
      if (d < 0) out.addScaledVector(this.seen.subVectors(p[1], p[0]).normalize(), d)
      return out
    }
    for (const c of this.train.children) {
      const back = c.userData.back as number
      const head = at(x - (back - 0.2) * k, new THREE.Vector3())
      const tail = at(x - (back + 0.2) * k, new THREE.Vector3())
      c.position.copy(head).add(tail).multiplyScalar(0.5 / k)
      c.position.y += 0.14
      c.rotation.y = Math.atan2(head.x - tail.x, head.z - tail.z)
    }
  }
  /** The map asks for this with every change on the screen, so a train which is on its way must not listen. */
  park(i: number | null, from: number | null = null) {
    if (this.trip) return
    this.train.visible = i !== null
    if (i === null) return
    const p = this.at[i]
    const side = this.o.portrait ? new THREE.Vector3(0, 0, 4) : new THREE.Vector3(-4, 0, 0)
    this.roll(this.survey(from === null ? [p.clone().add(side), p.clone()] : this.between(from, i)))
  }
  /** The train leaves for another stop. The last carriages are still on the track by which it came. */
  drive(from: number, to: number, ms: number, end: () => void) {
    const before = this.way.p.at(-1)?.distanceToSquared(this.at[from]) ? [] : this.way.p.slice(0, -1)
    const start = before.length ? this.way.s.at(-1)! : 0
    this.survey([...before, ...this.between(from, to)])
    this.train.visible = true
    this.trip = { t: 0, d: ms / 1000, from: start, end }
  }
  pin(el: HTMLElement, i: number, dy = 0) {
    return this.pins.add(el, () => this.at[i] ?? null, dy, { role: 'stop' })
  }
  setInset(i: typeof this.inset) {
    this.inset = i
    this.fit()
  }
  /** Part of the city which has to be visible. */
  frame(x: number, z: number, wide: number, deep: number, now = false) {
    this.box = { x, z, wide, deep }
    this.snap ||= now
    this.fit()
  }
  resize(w: number, h: number) {
    this.w = w
    this.h = h
    this.pins.resize(w, h)
    this.camera.aspect = w / h
    this.fit()
  }
  private fit() {
    const { camera, w, h, box } = this
    const { top, right, bottom, left } = this.inset
    const aw = Math.max(60, w - left - right)
    const ah = Math.max(60, h - top - bottom)
    const dir = (this.o.portrait ? new THREE.Vector3(0, 1.3, 0.62) : new THREE.Vector3(0, 1.0, 0.95)).normalize()
    const was = camera.position.clone()
    camera.clearViewOffset()
    const v = new THREE.Vector3()
    let b = [0, 0, 0, 0]
    let dist = 6
    for (; dist < 110; dist *= 1.03) {
      camera.position.set(box.x, 0, box.z).addScaledVector(dir, dist)
      camera.lookAt(box.x, 0, box.z)
      camera.updateMatrixWorld()
      camera.updateProjectionMatrix()
      b = [1e9, 1e9, -1e9, -1e9]
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          v.set(box.x + sx * box.wide, TOP, box.z + sz * box.deep).project(camera)
          const x = (v.x * 0.5 + 0.5) * w
          const y = (-v.y * 0.5 + 0.5) * h
          b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]
        }
      if (b[2] - b[0] <= aw && b[3] - b[1] <= ah) break
    }
    this.view = { cx: (b[0] + b[2]) / 2 - (left + aw / 2), cy: (b[1] + b[3]) / 2 - (top + ah / 2), dist }
    this.eye.copy(camera.position)
    this.aimAt.set(box.x, 0, box.z)
    if (!this.snap) camera.position.copy(was)
    this.snap = false
    camera.setViewOffset(w, h, this.view.cx, this.view.cy, w, h)
    camera.updateProjectionMatrix()
  }
  private seen = new THREE.Vector3()
  update(dt: number, t: number) {
    for (const m of this.mats) m.uniforms.time.value = t
    for (const r of this.rails) r.mat.uniforms.time.value = t
    let changed = false
    for (let i = 0; i < this.want.length; i++) {
      const d = this.want[i] - this.have[i]
      if (Math.abs(d) < 0.002) continue
      this.have[i] += Math.sign(d) * Math.min(Math.abs(d), dt * 0.55)
      changed = true
    }
    if (changed) this.repaint()
    this.posts.forEach((p, i) => {
      const u = p.beamMat.uniforms.power
      const to = p.power * (p.power > 0.6 ? 0.8 + 0.2 * Math.sin(t * 2.6 + i) : 1)
      u.value += (to - u.value) * Math.min(1, dt * 5)
      p.beam.visible = u.value > 0.01
    })
    const trip = this.trip
    if (trip) {
      trip.t += dt
      const k = ease(Math.min(1, trip.t / trip.d))
      this.roll(trip.from + k * (this.way.s.at(-1)! - trip.from))
      if (trip.t >= trip.d) {
        this.trip = undefined
        trip.end()
      }
    }
    const sway = this.o.still ? 0 : 1
    this.lean.lerp(this.mouse, Math.min(1, dt * 2.2))
    const k = Math.min(1, dt * 3.4)
    this.seen.set(
      this.eye.x + this.lean.x * 1.7 * sway + Math.sin(t * 0.13) * 0.2 * sway,
      this.eye.y - this.lean.y * 0.6 * sway,
      this.eye.z + Math.cos(t * 0.11) * 0.14 * sway,
    )
    this.camera.position.lerp(this.seen, this.o.still ? 1 : k)
    this.camera.lookAt(this.aimAt)
    this.camera.updateMatrixWorld()
    this.pins.update(this.camera)
  }
  dispose() {
    window.removeEventListener('pointermove', this.point)
    scrap(this.scene)
  }
}
const LEG = lasting(new THREE.CylinderGeometry(0.022, 0.034, TOP, 5))
const LEG_MAT = new THREE.MeshBasicMaterial({ color: '#0c1519' })
