import * as THREE from 'three'
import { picture, softDot } from './engine.ts'

// Where a dive takes place: a wet square at night with the painted city standing behind it.
// The floor mirrors the same picture, so every lit window hangs once more in the puddles.

export const LIGHTS = 30
export const FLOOR = -0.62

/** What of a painting stands behind the network and where in it walks somebody who does not belong here. */
interface Cut {
  /** Middle of the visible part, its width and the line where the street begins. */
  x: number
  wide: number
  base: number
  walker: [x: number, y: number, rx: number, ry: number]
  /** Where to borrow the mist which covers him. */
  from: number
  /** Colour of the mist at the end of the street. */
  mist: string
  power: number
}
const cuts: Record<string, Cut> = {
  neon: { x: 0.62, wide: 0.86, base: 0.462, walker: [0.697, 0.5, 0.036, 0.13], from: -0.07, mist: '#1d9c98', power: 1.15 },
  shelter: { x: 0.6, wide: 0.86, base: 0.4, walker: [0.689, 0.48, 0.034, 0.2], from: -0.062, mist: '#2f8a5c', power: 1.15 },
  alarm: { x: 0.64, wide: 0.86, base: 0.33, walker: [0.703, 0.38, 0.044, 0.16], from: -0.08, mist: '#8f1d1a', power: 0.92 },
}
/** The painting as it stands behind the network: everything is measured in the world, so the floor can look it up as well. */
export const painted = `
  uniform sampler2D city; uniform vec3 fog; uniform vec4 wall; uniform vec4 frame; uniform vec4 him; uniform vec2 loan; uniform float time;
  vec3 cityAt(vec2 p, float blur){
    // wall: distance, width, height, foot. frame: middle x, width, base, power.
    vec2 uv = vec2(frame.x + p.x / wall.y * frame.y, frame.z + (p.y - wall.w) / wall.z * (1.0 - frame.z));
    float gone = smoothstep(1.0, 0.72, length((uv - him.xy) / him.zw));
    float lod = blur * 5.6;
    vec3 c = textureLod(city, vec2(uv.x, min(uv.y, 0.985)), lod).rgb;
    if (gone > 0.0) c = mix(c, textureLod(city, vec2(uv.x + loan.x, min(uv.y, 0.985)), lod + 0.6).rgb, gone);
    float up = max(0.0, p.y - wall.w);
    c *= c * 0.35 + 0.8;
    // Mist lies at the end of the street and the sky goes dark.
    c = mix(c, fog * 0.16, exp(-up * 0.9) * 0.96);
    c *= smoothstep(1.06, 0.62, up / wall.z);
    return c * frame.w;
  }`
const wallShader = {
  vertex: `varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragment: `${painted}
    varying vec3 vP;
    void main(){
      vec3 c = cityAt(vP.xy, 0.12);
      gl_FragColor = vec4(c * (0.97 + 0.03 * sin(time * 1.7 + vP.x)), 1.0);
    }`,
}
const floorShader = {
  vertex: wallShader.vertex,
  fragment: `
    #define N ${LIGHTS}
    uniform vec4 spots[N]; uniform vec3 shades[N]; uniform float still; uniform float alarm;
    ${painted}
    varying vec3 vP;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
      return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
    vec2 drop(vec2 p, float t){
      vec2 id = floor(p); vec2 f = fract(p) - 0.5;
      float h = hash(id); vec2 o = (vec2(hash(id + 7.3), hash(id + 3.7)) - 0.5) * 0.5;
      float ph = fract(t * 0.62 + h * 13.0); vec2 d = f - o; float r = length(d);
      float w = r - ph * 0.42;
      float ring = sin(w * 62.0) * smoothstep(0.07, 0.0, abs(w)) * (1.0 - ph) * step(0.35, h);
      return d / max(r, 0.002) * ring;
    }
    void main(){
      vec2 p = vP.xz; float t = time * (1.0 - still);
      float wet = smoothstep(0.3, 0.72, noise(p * vec2(0.17, 0.26) + 3.0) * 0.7 + noise(p * 0.7) * 0.3);
      vec2 n = (vec2(noise(p * 1.7 + t * 0.12), noise(p * 1.7 + 31.0 - t * 0.1)) - 0.5) * 0.05;
      n += (vec2(noise(p * 9.0), noise(p * 9.0 + 11.0)) - 0.5) * mix(0.09, 0.012, wet);
      n += (drop(p * 0.8, t) + drop(p * 1.55 + 4.2, t * 1.15) * 0.7) * 0.10 * wet;
      vec3 Nn = normalize(vec3(n.x, 1.0, n.y));
      vec3 V = normalize(vP - cameraPosition);
      vec3 R = reflect(V, Nn);
      float fres = mix(0.16, 1.0, pow(clamp(1.0 - dot(-V, Nn), 0.0, 1.0), 3.0));
      // The way of the glance after it bounces off the water ends on the painted city.
      vec3 sky = vec3(0.0);
      if (R.z < -0.02) {
        float far = (-wall.x - vP.z) / R.z;
        vec3 hit = vP + R * far;
        float rough = mix(0.95, 0.42, wet);
        // Lights stretch towards the viewer the way they do on a wet road.
        for (int k = 0; k < 4; k++) {
          float s = (float(k) - 1.5) * mix(0.55, 0.3, wet);
          sky += cityAt(vec2(hit.x, hit.y + s * far * 0.12), rough);
        }
        sky *= 0.25;
      }
      vec3 c = vec3(0.0085, 0.011, 0.0145) * (0.7 + 0.6 * noise(p * 3.1)) * (1.0 + fog * 0.6);
      c += sky * mix(0.16, 0.9, wet) * fres * 2.3;
      for (int i = 0; i < N; i++) {
        if (spots[i].w <= 0.001) continue;
        vec3 L = spots[i].xyz - vP;
        float k = max(dot(L, R), 0.0);
        vec3 m = L - R * k;
        float d2 = m.x * m.x * 3.4 + m.z * m.z * 1.2 + m.y * m.y * 0.14;
        c += shades[i] * spots[i].w * (0.032 / (0.05 + d2)) * mix(0.22, 1.0, wet) * (0.4 + fres);
        c += shades[i] * spots[i].w * 0.012 / (0.3 + dot(L.xz, L.xz));
      }
      // Under a high alarm the whole square breathes red.
      c += vec3(0.5, 0.03, 0.015) * alarm * (0.05 + 0.05 * sin(time * 2.6)) * (0.4 + wet);
      float edge = smoothstep(0.55, 1.0, length((vP.xz + vec2(0.0, 2.0)) / vec2(26.0, 21.0)));
      c = mix(c, fog * 0.05, edge);
      // The nearer to the end of the street, the more mist lies over the water.
      c = mix(c, fog * 0.16 * frame.w, smoothstep(-wall.x + 5.0, -wall.x, vP.z) * 0.96);
      gl_FragColor = vec4(c, 1.0);
    }`,
}

export class Stage {
  readonly spots: THREE.Vector4[]
  readonly shades: THREE.Color[]
  /** Colour of the air. */
  readonly mist: THREE.Color
  /** What every shader needs to look the painting up. */
  readonly shared: Record<string, THREE.IUniform>
  private floor: THREE.ShaderMaterial
  private wall: THREE.ShaderMaterial
  private rain: THREE.ShaderMaterial
  private haze: THREE.Sprite[] = []
  private still: boolean
  private far: number
  private n = 0
  constructor(scene: THREE.Scene, o: { art: string; far: number; still: boolean; narrow: boolean }) {
    const cut = cuts[o.art] ?? cuts.neon
    this.still = o.still
    this.far = o.far
    this.mist = new THREE.Color(cut.mist)
    this.spots = Array.from({ length: LIGHTS }, () => new THREE.Vector4())
    this.shades = Array.from({ length: LIGHTS }, () => new THREE.Color())
    const wide = o.narrow ? 30 : 39
    const tall = ((wide / cut.wide) * (1 - cut.base)) / 2.445
    const shared = (this.shared = {
      city: { value: picture(o.art) },
      fog: { value: this.mist },
      wall: { value: new THREE.Vector4(o.far, wide, tall, FLOOR) },
      frame: { value: new THREE.Vector4(cut.x, cut.wide, cut.base, cut.power) },
      him: { value: new THREE.Vector4(...cut.walker) },
      loan: { value: new THREE.Vector2(cut.from, 0) },
      time: { value: 0 },
    })
    this.wall = new THREE.ShaderMaterial({ vertexShader: wallShader.vertex, fragmentShader: wallShader.fragment, uniforms: shared, depthWrite: false })
    const back = new THREE.Mesh(new THREE.PlaneGeometry(wide * 4, tall * 1.08), this.wall)
    back.position.set(0, FLOOR + tall * 0.54, -o.far)
    back.renderOrder = -20
    this.floor = new THREE.ShaderMaterial({
      vertexShader: floorShader.vertex,
      fragmentShader: floorShader.fragment,
      uniforms: { ...shared, still: { value: o.still ? 1 : 0 }, alarm: { value: 0 }, spots: { value: this.spots }, shades: { value: this.shades } },
      depthWrite: false,
    })
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(110, 60 + o.far), this.floor)
    ground.rotation.x = -Math.PI / 2
    ground.position.set(0, FLOOR, 30 - o.far / 2)
    ground.renderOrder = -10
    scene.add(back, ground)
    scene.background = new THREE.Color('#020305')
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: softDot(), color: this.mist, transparent: true, opacity: 0.1 + 0.05 * (i % 2), depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }),
      )
      s.scale.set(17 + i * 3, 4.6, 1)
      s.position.set((i - 2) * 8, FLOOR + 1.1, -o.far + 0.8 + i * 0.35)
      s.renderOrder = -5
      this.haze.push(s)
      scene.add(s)
    }
    this.rain = this.shower(scene)
  }
  private shower(scene: THREE.Scene) {
    const n = 620
    const p = new Float32Array(n * 6)
    const e = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) {
      const x = (Math.random() - 0.5) * 46
      const y = Math.random() * 18
      const z = -this.far + Math.random() * (this.far + 15)
      p.set([x, y, z, x, y, z], i * 6)
      e.set([0, 1], i * 2)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('end', new THREE.BufferAttribute(e, 1))
    const mat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, tint: { value: this.mist.clone().lerp(new THREE.Color('#ffffff'), 0.55) } },
      vertexShader: `attribute float end; uniform float time; varying float vA;
        void main(){ vec3 p = position; p.y = mod(p.y - time * 15.0, 18.0) - 0.8 + end * 0.7; p.x += end * 0.05; vA = end;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform vec3 tint; varying float vA; void main(){ gl_FragColor = vec4(tint, 0.2 * vA); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const rain = new THREE.LineSegments(g, mat)
    rain.frustumCulled = false
    rain.visible = !this.still
    rain.renderOrder = 9
    scene.add(rain)
    return mat
  }
  /** Lamps are told again every frame. */
  begin() {
    this.n = 0
  }
  light(p: THREE.Vector3, y: number, power: number, c: THREE.Color) {
    if (this.n >= LIGHTS) return
    this.spots[this.n].set(p.x, p.y + y, p.z, power)
    this.shades[this.n++].copy(c)
  }
  update(t: number, alarm: number) {
    for (; this.n < LIGHTS; this.n++) this.spots[this.n].w = 0
    this.wall.uniforms.time.value = this.rain.uniforms.time.value = t
    const u = this.floor.uniforms
    u.time.value = t
    u.alarm.value += (alarm - u.alarm.value) * 0.03
    this.haze.forEach((s, i) => (s.position.x = (i - 2) * 8 + Math.sin(t * 0.07 + i * 1.9) * 3))
  }
}
