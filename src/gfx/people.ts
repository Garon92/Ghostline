import * as THREE from 'three'
import { picture, softDot } from './engine.ts'
import { figures } from './figures.ts'
import { FLOOR } from './stage.ts'

// Who stands in the network. Machines are painted figures, hackers are portraits which somebody projects
// from the node, and the player is the walker from the paintings. All of them always face the camera.

export interface Portrait {
  sheet: string
  /** Faces in a row and which one it is. */
  n: number
  i: number
}
export interface Actor {
  root: THREE.Group
  /** Height of the head above the node. */
  top: number
  hue: THREE.Color
  u: { alpha: THREE.IUniform<number>; flash: THREE.IUniform<number>; grey: THREE.IUniform<number>; holo: THREE.IUniform<number>; time: THREE.IUniform<number> }
  /** Parts which turn to the camera, the mirrored ones hang under the water. */
  cards: THREE.Object3D[]
  mirrors: THREE.Object3D[]
  look(left: boolean): void
  walk?(on: boolean): void
}
export const hues: Record<string, string> = {
  hlidka: '#ff5a3d',
  ohar: '#ff4a3a',
  sirena: '#ffb13d',
  zrcadlo: '#9fd8ff',
  ostrel: '#ff3d6e',
  kat: '#ff4a2e',
  pavouk: '#c98bff',
  mnozitel: '#ff7a3c',
  ulomek: '#ff5a4a',
  opravar: '#7fe07a',
  stitonos: '#6fa8ff',
  parazit: '#b4e04f',
  stin: '#a07bff',
  zamek: '#ffc94f',
  beran: '#ff4f3d',
  tezar: '#ffb347',
  kuryr: '#5fd0ff',
  lovec: '#ff5a4f',
  strazce: '#8fb0ff',
  makler: '#ffd45c',
  prizrak: '#a07bff',
  archivar: '#8fe0d0',
  duelant: '#ff7ab8',
  panther: '#ff5a3d',
  regent: '#ffc247',
  nyx: '#9b7bff',
  rook: '#ffd9a0',
  pesec: '#ff6a4a',
  vez: '#ff6a4a',
  vypravci: '#ffd98a',
  cestujici: '#a9c4cf',
  posel: '#ffc95c',
}

const cardVertex = `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`
const machineShader = `
  uniform sampler2D map; uniform vec3 hue; uniform float alpha; uniform float flash; uniform float grey; uniform float holo; uniform float time; uniform float mirror; uniform float foot;
  varying vec2 vU;
  void main(){
    vec2 u = vU;
    if (holo > 0.5) u.x += step(0.93, fract(sin(floor(u.y * 34.0 + time * 7.0)) * 43758.5453)) * 0.022;
    vec4 x = texture2D(map, u);
    float a = x.a;
    if (a < 0.012) discard;
    float high = max(x.r, max(x.g, x.b)), low = min(x.r, min(x.g, x.b));
    float lamp = smoothstep(0.3, 0.75, high - low) * smoothstep(0.4, 0.9, high);
    // White parts are held back, otherwise they burn holes into the picture.
    vec3 c = x.rgb * (0.9 - 0.34 * smoothstep(0.72, 1.0, low)) + x.rgb * lamp * (0.95 + 0.35 * sin(time * 3.1));
    c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))) * vec3(0.42, 0.5, 0.62), grey);
    if (holo > 0.5) {
      float s = 0.6 + 0.4 * sin(vU.y * 170.0 - time * 7.0);
      c = hue * (0.16 + dot(x.rgb, vec3(0.9))) * s * 1.3;
      a *= 0.34 + 0.24 * s;
    }
    c += vec3(1.0, 0.86, 0.8) * flash;
    float deep = (vU.y - foot) / (1.0 - foot);
    gl_FragColor = vec4(c, a * alpha * mix(1.0, 0.36 * smoothstep(0.78, 0.0, deep), mirror));
  }`
const bustShader = `
  uniform sampler2D map; uniform vec4 cell; uniform vec3 hue; uniform float alpha; uniform float flash; uniform float grey; uniform float time; uniform float mirror;
  varying vec2 vU;
  float h(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
  void main(){
    float beat = floor(time * 9.0);
    float row = floor(vU.y * 26.0);
    float slip = step(0.982, h(row * 1.7 + beat)) * (h(row + beat * 3.1) - 0.5) * 0.12;
    vec2 u = clamp(vec2(vU.x + slip, vU.y), 0.004, 0.996);
    vec3 x = vec3(texture2D(map, cell.xy + clamp(u + vec2(0.005, 0.0), 0.0, 0.997) * cell.zw).r, texture2D(map, cell.xy + u * cell.zw).g, texture2D(map, cell.xy + clamp(u - vec2(0.005, 0.0), 0.003, 1.0) * cell.zw).b);
    float l = dot(x, vec3(0.3, 0.59, 0.11));
    vec2 q = vU * 2.0 - 1.0;
    // A window with soft corners which melts into the beam below.
    float m = smoothstep(1.0, 0.74, length(vec2(q.x, max(q.y, 0.0)) * vec2(1.0, 0.98))) * smoothstep(-1.0, -0.42, q.y);
    float scan = 0.8 + 0.2 * sin(vU.y * 230.0 - time * 5.0);
    float flick = 0.94 + 0.06 * sin(time * 23.0) * step(0.9, h(beat));
    vec3 c = mix(x * 1.5, l * mix(vec3(1.0), hue, 0.85) * 2.1, 0.4) + hue * 0.03;
    c = mix(c, vec3(l) * vec3(0.5, 0.6, 0.72), grey * 0.8);
    c = c * scan * flick * 1.5 + vec3(1.0, 0.86, 0.8) * flash;
    float a = m * (0.74 + 0.26 * smoothstep(0.004, 0.09, l));
    gl_FragColor = vec4(c, a * alpha * mix(1.0, 0.3 * smoothstep(0.85, 0.1, vU.y), mirror));
  }`
const beamShader = `
  uniform vec3 hue; uniform float alpha; uniform float time; uniform float grey; varying vec2 vU;
  void main(){
    float w = mix(0.1, 0.5, pow(max(vU.y, 0.0), 0.8));
    float x = abs(vU.x - 0.5) / w;
    float edge = smoothstep(1.0, 0.86, x);
    float ray = 0.5 + 0.5 * sin(vU.x / max(w, 0.05) * 17.0 + time * 0.7) * sin(vU.x * 41.0 - time * 0.4);
    float c = edge * (0.3 + 0.5 * smoothstep(0.7, 1.0, x) + 0.25 * ray) * smoothstep(0.86, 0.22, vU.y) * (1.0 - grey * 0.7);
    gl_FragColor = vec4(hue * c * alpha * 0.8, 1.0);
  }`
const walkerShader = `
  uniform sampler2D map; uniform vec4 cell; uniform vec3 hue; uniform float alpha; uniform float flash; uniform float grey; uniform float holo; uniform float time; uniform float mirror; uniform float wind;
  varying vec2 vU;
  void main(){
    vec2 u = vU;
    // The wind pulls at the lower part of the coat.
    float low = smoothstep(0.62, 0.3, u.y) * smoothstep(0.1, 0.26, u.y);
    float side = mix(0.35, smoothstep(0.35, 1.0, u.x), wind);
    u.x += (sin(time * 2.6 + u.y * 8.0) * 0.012 + sin(time * 4.3 + u.y * 15.0 + u.x * 6.0) * 0.006) * low * side * (0.6 + wind * 1.4);
    u.y += sin(time * 3.4 + u.x * 9.0) * 0.008 * low * side * wind;
    vec4 x = texture2D(map, cell.xy + clamp(u, 0.0, 1.0) * cell.zw);
    float a = x.a;
    if (a < 0.02) discard;
    vec3 c = vec3(0.012, 0.016, 0.021) + x.r * x.r * vec3(0.6, 0.78, 0.86) * 0.75 + hue * (x.g * x.g * 2.2 + x.b * x.b * 1.05);
    c = mix(c, vec3(dot(c, vec3(0.33))), grey * 0.7);
    if (holo > 0.5) {
      float s = 0.6 + 0.4 * sin(vU.y * 150.0 - time * 7.0);
      c = hue * (0.14 + x.r * 0.7 + x.g * 0.8 + x.b * 1.1) * s;
      a *= 0.45 + 0.3 * s;
    }
    c += vec3(1.0, 0.8, 0.74) * flash;
    gl_FragColor = vec4(c, a * alpha * mix(1.0, 0.4 * smoothstep(0.8, 0.0, vU.y), mirror));
  }`

const kept = new Map<string, THREE.Texture>()
const loader = new THREE.TextureLoader()
/** Small pictures of the figures. They stay on the graphics card for the next dive. */
function art(name: string, data = false) {
  let t = kept.get(name)
  if (!t) {
    t = loader.load(`./art/${name}.webp`)
    t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.anisotropy = 4
    kept.set(name, t)
  }
  return t
}
const plane = (wide: number, tall: number, foot: number) => new THREE.PlaneGeometry(wide, tall).translate(0, tall * (0.5 - foot), 0)
const shared = () => ({ alpha: { value: 1 }, flash: { value: 0 }, grey: { value: 0 }, holo: { value: 0 }, time: { value: 0 } })
const material = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, glow = false) =>
  new THREE.ShaderMaterial({
    vertexShader: cardVertex,
    fragmentShader,
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
  })
/** The picture itself and the same picture upside down under the water. */
function pair(root: THREE.Group, geo: THREE.BufferGeometry, shader: string, uniforms: Record<string, THREE.IUniform>) {
  const up = new THREE.Mesh(geo, material(shader, { ...uniforms, mirror: { value: 0 } }))
  up.renderOrder = 5
  const down = new THREE.Mesh(geo, material(shader, { ...uniforms, mirror: { value: 1 } }))
  down.renderOrder = -4
  down.scale.y = -1
  root.add(up, down)
  return [up, down] as const
}

/** One of the machines, or a thing standing on a node. */
export function machine(k: string, o: { hue?: string; size?: number } = {}): Actor {
  const [frame, foot, top] = figures[k]
  const size = o.size ?? 1
  const hue = new THREE.Color(o.hue ?? hues[k] ?? '#ffffff')
  const root = new THREE.Group()
  const u = shared()
  const [up, down] = pair(root, plane(frame * size, frame * size, foot), machineShader, { ...u, map: { value: art('net/' + k) }, hue: { value: hue }, foot: { value: foot } })
  return { root, top: top * size, hue, u, cards: [up], mirrors: [down], look: (left) => void (up.scale.x = down.scale.x = left ? 1 : -1) }
}
/** A portrait hanging in a beam of light above the node. */
export function bust(k: string, face: Portrait, big: boolean): Actor {
  const hue = new THREE.Color(hues[k] ?? '#ff5a4f')
  const root = new THREE.Group()
  const u = shared()
  const size = big ? 3.2 : 2.35
  const lift = big ? 0.72 : 0.56
  const cell = new THREE.Vector4((face.i % face.n) / face.n, 1 - (Math.floor(face.i / face.n) + 1) / face.n, 1 / face.n, 1 / face.n)
  const map = picture(face.sheet)
  const [up, down] = pair(root, plane(size, size, 0 - lift / size), bustShader, { ...u, map: { value: map }, cell: { value: cell }, hue: { value: hue } })
  const beam = new THREE.Mesh(plane(size * 0.94, lift + size * 0.42, 0), material(beamShader, { ...u, hue: { value: hue } }, true))
  beam.renderOrder = 4
  root.add(beam)
  return { root, top: lift + size * 0.985, hue, u, cards: [up, beam], mirrors: [down], look() {} }
}
const poses = { stand: [0, 256], walk: [256, 384] } as const
/** Somebody in a hood: the player, a decoy or a passenger on the way home. */
export function walker(color: string, o: { holo?: boolean; size?: number } = {}): Actor {
  const hue = new THREE.Color(color)
  const root = new THREE.Group()
  const u = shared()
  u.holo.value = o.holo ? 1 : 0
  const tall = 2.05 * (o.size ?? 1)
  const make = (pose: keyof typeof poses) => {
    const [x, w] = poses[pose]
    const cell = new THREE.Vector4(x / 640, 6 / 512, w / 640, 500 / 512)
    return pair(root, plane((w / 500) * tall, tall, 0.012), walkerShader, { ...u, map: { value: art('walker', true) }, cell: { value: cell }, hue: { value: hue }, wind: { value: pose === 'walk' ? 1 : 0 } })
  }
  const stand = make('stand')
  const stride = make('walk')
  const walk = (on: boolean) => {
    for (const m of stand) m.visible = !on
    for (const m of stride) m.visible = on
  }
  walk(false)
  return {
    root,
    top: tall,
    hue,
    u,
    cards: [stand[0], stride[0]],
    mirrors: [stand[1], stride[1]],
    walk,
    look: (left) => {
      for (const m of [...stand, ...stride]) m.scale.x = left ? 1 : -1
    },
  }
}
/** Soft light on the ground under somebody. */
export function pool(hue: THREE.Color, size: number, power: number) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: softDot(), color: hue, transparent: true, opacity: power, depthWrite: false, blending: THREE.AdditiveBlending }),
  )
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.03
  m.renderOrder = 2
  return m
}
const eye = new THREE.Quaternion()
/** Turns somebody to the camera and hangs the mirrored picture under the water. */
export function pose(a: Actor, camera: THREE.Camera, t: number) {
  camera.getWorldQuaternion(eye)
  for (const c of a.cards) c.quaternion.copy(eye)
  const deep = -2 * (a.root.position.y - FLOOR)
  for (const m of a.mirrors) {
    m.quaternion.copy(eye)
    m.position.y = deep / Math.max(0.01, a.root.scale.y)
  }
  a.u.time.value = t
}
