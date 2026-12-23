import * as THREE from 'three'
import { picture, scrap, type Place } from './engine.ts'
import { BOX, PAINTING, shine } from './windows.ts'

// A painted street behind a wet window. The hub and all the stops of a ride look out of it.

export interface View {
  art: string
  /** Middle of the visible part of the picture and its zoom, 1 fills the screen. */
  x?: number
  y?: number
  zoom?: number
  /** 0 sharp, 1 lost in the mist. */
  mist?: number
  /** Brightness of the street. */
  light?: number
  rain?: number
  tint?: string
  /** 1 out on the platform: no window, the rain falls in front of the eye. */
  open?: number
  /** Which windows of the painted city shine. */
  lamps?: boolean[]
}
type Full = Required<Omit<View, 'lamps'>> & Pick<View, 'lamps'>
const shader = {
  vertex: `varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragment: `
    uniform sampler2D street; uniform sampler2D next; uniform float turn; uniform vec2 size; uniform float time;
    uniform vec3 look; uniform vec3 lookNext; uniform float mist; uniform float light; uniform float rain; uniform vec3 tint; uniform vec2 lean; uniform float flash; uniform float open; uniform sampler2D lamps; uniform vec4 lampBox; uniform float shining;
    varying vec2 vU;
    const float RATIO = 2.445;
    float h1(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
    vec3 h3(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }

    // Soft disc: 1 inside lo, 0 outside hi. Safe also when both shrink to nothing.
    float disc(float hi, float lo, float x){ return 1.0 - smoothstep(lo, max(hi, lo + 0.0005), x); }
    // A column of glass with one drop which sticks, slips and leaves small beads behind.
    vec2 runner(vec2 p, float t, float seed, float amount){
      vec2 grid = vec2(1.0, 0.19);
      p.y += t * 0.055;
      float col = floor(p.x);
      p.y += h1(col + seed) * 13.0;
      vec2 id = vec2(col, floor(p.y * grid.y));
      vec3 r = h3(id + seed * 7.1);
      if (r.z > amount) return vec2(0.0);
      vec2 st = vec2(p.x - col - 0.5, fract(p.y * grid.y));
      float x = (r.x - 0.5) * 0.52;
      x += sin(p.y * 1.7 + r.y * 40.0 + sin(p.y * 0.9)) * 0.10 * (0.55 - abs(x));
      float s = fract(t * (0.035 + r.y * 0.045) + r.x * 5.0);
      float y = 0.92 - 0.84 * (s + 0.055 * sin(s * 25.1));
      vec2 d = vec2(st.x - x, (st.y - y) / grid.y);
      float body = disc(0.17, 0.02, length(d * vec2(1.0, 0.82)));
      float above = smoothstep(y - 0.004, y + 0.03, st.y);
      float age = clamp(1.0 - (st.y - y) * 1.5, 0.0, 1.0);
      float path = disc(0.13 * age, 0.05 * age, abs(d.x)) * above * age;
      float q = p.y * 1.35;
      vec2 b = vec2(st.x - x - (h1(floor(q) + r.x * 31.0) - 0.5) * 0.09, (fract(q) - 0.5) / 1.35);
      float bead = disc(0.075 * age, 0.01 * age, length(b)) * above * smoothstep(0.0, 0.35, age);
      return vec2(body + bead * 0.7, path);
    }
    float mizzle(vec2 p, float t){
      p *= 2.6; vec2 id = floor(p); vec3 r = h3(id + 3.7);
      vec2 d = fract(p) - 0.5 - (r.xy - 0.5) * 0.62;
      float life = fract(t * 0.045 + r.z * 9.0);
      return disc(0.17 * r.z, 0.0, length(d)) * smoothstep(0.0, 0.03, life) * (1.0 - smoothstep(0.55, 1.0, life)) * step(0.42, r.x);
    }
    vec2 water(vec2 p, float t){
      vec2 a = runner(p, t, 1.0, rain);
      vec2 b = runner(p * 1.9 + 7.3, t * 1.25, 5.0, rain * 0.85);
      float m = mizzle(p, t) * smoothstep(0.0, 0.4, rain);
      return vec2(a.x + b.x * 0.62 + m * 0.55, clamp(a.y + b.y * 0.6, 0.0, 1.0));
    }
    // Threads of rain in three depths, the nearest are long and fast.
    float falling(vec2 uv, float t){
      float sum = 0.0, wide = size.x / size.y;
      for (int i = 0; i < 3; i++) {
        float f = float(i), s = 1.0 + f * 0.9;
        vec2 p = vec2((uv.x + uv.y * (0.05 - 0.012 * f)) * wide * 26.0 * s, uv.y * 1.35 * s);
        float col = floor(p.x);
        p.y += t * (1.9 - f * 0.25) + h1(col + f * 57.0) * 40.0;
        vec3 r = h3(vec2(col, floor(p.y)) + f * 13.7);
        float x = abs(fract(p.x) - 0.5 - (r.x - 0.5) * 0.7), y = fract(p.y), far = 0.16 + r.y * 0.3;
        sum += step(r.z, rain * 0.62) * (1.0 - smoothstep(0.0, 0.055, x)) * smoothstep(0.0, 0.05, y) * (1.0 - smoothstep(far * 0.35, far, y)) * (0.95 - f * 0.24);
      }
      return sum;
    }
    vec2 spot(vec3 at, vec2 uv){
      float ratio = size.x / size.y;
      vec2 span = ratio > RATIO ? vec2(1.0, RATIO / ratio) : vec2(ratio / RATIO, 1.0);
      span /= at.z;
      vec2 mid = clamp(at.xy, span * 0.5, 1.0 - span * 0.5);
      return mid + (uv - 0.5) * span;
    }
    vec3 shot(sampler2D pic, vec3 at, vec2 uv, float lod){ return textureLod(pic, spot(at, uv), lod).rgb; }
    void main(){
      vec2 p = (vU - 0.5) * vec2(size.x / size.y, 1.0) * 7.5;
      vec2 w = open > 0.99 ? vec2(0.0) : water(p, time) * (1.0 - open);
      vec2 e = vec2(0.025, 0.0);
      vec2 n = open > 0.99 ? vec2(0.0) : vec2(water(p + e.xy, time).x, water(p + e.yx, time).x) * (1.0 - open) - w.x;
      vec2 uv = vU + lean * 0.012 + n * 0.17;
      // Drops are small lenses, the clean path behind them shows the street sharply.
      float clear = max(w.y, smoothstep(0.12, 0.5, w.x));
      float lod = mix(mist * 5.6, 0.4 + mist * 0.8, clear);
      vec3 c = shot(street, look, uv, lod);
      if (shining > 0.0) {
        vec2 q = (spot(look, uv) - lampBox.xy) / (lampBox.zw - lampBox.xy);
        vec2 inside = step(vec2(0.0), q) * step(q, vec2(1.0));
        c += textureLod(lamps, q, lod * 0.6).rgb * inside.x * inside.y * shining * 2.6;
      }
      if (turn > 0.0) c = mix(c, shot(next, lookNext, uv, lod), turn);
      c = pow(c, vec3(1.12)) * light;
      c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))) * tint * 1.5, 0.22 * mist);
      c += tint * 0.022 * mist * (1.0 - clear);
      c += (n.x * -0.5 + n.y * 0.6) * 0.5 * light;
      if (open > 0.0) c += (c * 0.9 + mix(vec3(0.5), tint, 0.4) * 0.05) * falling(vU + lean * 0.05, time) * open;
      c *= 1.0 + flash * 1.4;
      gl_FragColor = vec4(c, 1.0);
    }`,
}

export class Glass implements Place {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  readonly bloom: [number, number, number] = [0.42, 0.8, 0.5]
  private mat: THREE.ShaderMaterial
  private want: Full
  private lamps?: THREE.CanvasTexture
  private mouse = new THREE.Vector2()
  private still: boolean
  private storm = 9
  /** Called when the sky lights up, so that the thunder can follow. */
  onFlash?: () => void
  constructor(v: View, still: boolean) {
    this.still = still
    this.want = Glass.full(v)
    const w = this.want
    this.mat = new THREE.ShaderMaterial({
      vertexShader: shader.vertex,
      fragmentShader: shader.fragment,
      uniforms: {
        street: { value: picture(w.art) },
        next: { value: picture(w.art) },
        turn: { value: 0 },
        size: { value: new THREE.Vector2(1, 1) },
        // Every evening it rains a bit differently.
        time: { value: still ? 40 : Math.random() * 900 },
        look: { value: new THREE.Vector3(w.x, w.y, w.zoom * 1.05) },
        lookNext: { value: new THREE.Vector3(w.x, w.y, w.zoom) },
        mist: { value: w.mist },
        light: { value: 0 },
        rain: { value: w.rain },
        tint: { value: new THREE.Color(w.tint) },
        lean: { value: new THREE.Vector2() },
        flash: { value: 0 },
        open: { value: w.open },
        lamps: { value: null },
        lampBox: { value: new THREE.Vector4(BOX[0] / PAINTING[0], 1 - BOX[3] / PAINTING[1], BOX[2] / PAINTING[0], 1 - BOX[1] / PAINTING[1]) },
        shining: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    })
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat)
    quad.frustumCulled = false
    this.scene.add(quad)
    window.addEventListener('pointermove', this.point)
    this.shine()
  }
  private shine() {
    this.lamps?.dispose()
    this.lamps = undefined
    if (this.want.lamps?.some(Boolean)) {
      this.lamps = new THREE.CanvasTexture(shine(this.want.lamps))
      this.lamps.colorSpace = THREE.SRGBColorSpace
      this.lamps.minFilter = THREE.LinearMipmapLinearFilter
    }
    this.mat.uniforms.lamps.value = this.lamps ?? null
    this.mat.uniforms.shining.value = this.lamps ? 1 : 0
  }
  private static full(v: View): Full {
    return { x: 0.5, y: 0.5, zoom: 1, mist: 0.4, light: 1, rain: 0.55, tint: '#9fd8d0', open: 0, ...v }
  }
  private point = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') this.mouse.set(e.clientX / innerWidth - 0.5, 0.5 - e.clientY / innerHeight)
  }
  /** Moves the eye to another part of the street, or to another street. */
  look(v: View) {
    const u = this.mat.uniforms
    const before = this.want
    this.want = Glass.full(v)
    if (String(this.want.lamps) !== String(before.lamps)) this.shine()
    if (this.want.art === before.art) return
    if (u.turn.value > 0.5) this.swap()
    u.next.value = picture(this.want.art)
    ;(u.lookNext.value as THREE.Vector3).set(this.want.x, this.want.y, this.want.zoom * 1.06)
    u.turn.value = 0.001
  }
  private swap() {
    const u = this.mat.uniforms
    u.street.value = u.next.value
    ;(u.look.value as THREE.Vector3).copy(u.lookNext.value as THREE.Vector3)
    u.turn.value = 0
  }
  resize(w: number, h: number) {
    ;(this.mat.uniforms.size.value as THREE.Vector2).set(w, h)
  }
  update(dt: number) {
    const u = this.mat.uniforms
    const w = this.want
    if (!this.still) u.time.value += dt
    const k = Math.min(1, dt * 1.6)
    const near = (name: string, to: number) => (u[name].value += (to - u[name].value) * k)
    near('mist', w.mist)
    near('light', w.light)
    near('rain', w.rain)
    near('open', w.open)
    ;(u.tint.value as THREE.Color).lerp(new THREE.Color(w.tint), k)
    const v = new THREE.Vector3(w.x, w.y, w.zoom)
    if (u.turn.value > 0) {
      ;(u.lookNext.value as THREE.Vector3).lerp(v, k)
      u.turn.value = Math.min(1, u.turn.value + dt * 1.4)
      if (u.turn.value >= 1) this.swap()
    } else (u.look.value as THREE.Vector3).lerp(v, k)
    if (!this.still) (u.lean.value as THREE.Vector2).lerp(this.mouse, Math.min(1, dt * 2))
    // Far lightning, rare enough to stay a surprise.
    u.flash.value = Math.max(0, u.flash.value - dt * 3.2)
    this.storm -= dt
    if (this.storm < 0 && !this.still) {
      this.storm = 26 + Math.random() * 40
      u.flash.value = 0.55
      setTimeout(() => (u.flash.value = 0.8), 130)
      this.onFlash?.()
    }
  }
  dispose() {
    window.removeEventListener('pointermove', this.point)
    this.lamps?.dispose()
    scrap(this.scene)
  }
}
