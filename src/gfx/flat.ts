import { ICE, type Dive, type NetNode } from '../core/index.ts'
import { figures } from './figures.ts'
import { hood } from './hood.ts'
import type { Rail, RailState, Stop } from './city.ts'
import { below, blocks, homeOf, note, roomy, settle, shift, spread, TAGGED, tie, type Label, type Spot } from './labels.ts'
import type { Inset, Look } from './net.ts'

// The same places without WebGL: plain drawings under the labels. Used on machines
// without a graphics card, with ?gfx=0 and by the automated tests.

/** What the maps need from a city, whichever way it is drawn. */
export interface CityView {
  pin(el: HTMLElement, i: number, dy?: number): () => void
  setInset(i: Inset): void
  frame(x: number, z: number, wide: number, deep: number, now?: boolean): void
  light(i: number, power: number, color?: string): void
  rail(i: number, state: RailState): void
  shine(i: number, lit: number): void
  /** The train stands at a stop. `from` is the stop from which it came, its carriages still lie on that track. */
  park(i: number | null, from?: number | null): void
  drive(from: number, to: number, ms: number, end: () => void): void
  close?(): void
}
export interface Plan {
  stops: Stop[]
  rails: Rail[]
  seed: number
  color: string
  still: boolean
  portrait: boolean
  /** Half sizes of the built area. */
  wide: number
  deep: number
}
interface Point {
  x: number
  y: number
}
const images = new Map<string, HTMLImageElement>()
/** A picture from the shared folder. The place is drawn again once it arrives. */
function image(name: string, again: () => void): HTMLImageElement | undefined {
  let i = images.get(name)
  if (!i) {
    images.set(name, (i = new Image()))
    i.src = `./art/${name}.webp`
  }
  if (i.complete) return i.naturalWidth ? i : undefined
  i.addEventListener('load', again, { once: true })
}
/** Pixels in one step of the network. */
const UNIT = 21
/** The city from above, like the paper plan behind the glass in every station. */
export class FlatPlan implements CityView {
  private pins = new Map<HTMLElement, { i: number; dy: number }>()
  private inset: Inset = { top: 80, right: 40, bottom: 80, left: 40 }
  private spots: Point[] = []
  private states: RailState[]
  private lights: { power: number; color: string }[]
  private lit: number[]
  private train: Point | null = null
  private trip = 0
  private asked = 0
  private canvas: HTMLCanvasElement
  private o: Plan
  private watch: ResizeObserver
  constructor(canvas: HTMLCanvasElement, o: Plan) {
    this.canvas = canvas
    this.o = o
    this.states = o.rails.map(() => 'plain')
    this.lights = o.stops.map((s) => ({ power: 0, color: s.color }))
    this.lit = o.stops.map((s) => s.lit)
    this.watch = new ResizeObserver(() => this.fit())
    this.watch.observe(canvas)
    this.fit()
  }
  pin(el: HTMLElement, i: number, dy = 0) {
    this.pins.set(el, { i, dy })
    this.place()
    return () => void this.pins.delete(el)
  }
  setInset(i: Inset) {
    this.inset = i
    this.fit()
  }
  /** The whole plan always fits between the bars, so there is nothing to look for. */
  frame() {
    this.fit()
  }
  light(i: number, power: number, color?: string) {
    if (!this.lights[i]) return
    this.lights[i] = { power, color: color ?? this.lights[i].color }
    this.ask()
  }
  rail(i: number, state: RailState) {
    this.states[i] = state
    this.ask()
  }
  shine(i: number, lit: number) {
    this.lit[i] = lit
    this.ask()
  }
  park() {
    this.train = null
    this.ask()
  }
  drive(from: number, to: number, ms: number, end: () => void) {
    const r = this.o.rails.find((x) => (x.a === from && x.b === to) || (x.a === to && x.b === from))
    const path = r ? this.route(r) : [this.spots[from], this.spots[to]]
    if (r && r.a !== from) path.reverse()
    const long = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y))
    const all = long.reduce((x, y) => x + y, 0) || 1
    const t0 = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms)
      let left = t * t * (3 - 2 * t) * all
      let i = 0
      while (i < long.length - 1 && left > long[i]) left -= long[i++]
      const k = Math.min(1, left / (long[i] || 1))
      this.train = { x: path[i].x + (path[i + 1].x - path[i].x) * k, y: path[i].y + (path[i + 1].y - path[i].y) * k }
      this.draw()
      if (t < 1) this.trip = requestAnimationFrame(step)
      else end()
    }
    this.trip = requestAnimationFrame(step)
  }
  close() {
    this.watch.disconnect()
    cancelAnimationFrame(this.trip)
    cancelAnimationFrame(this.asked)
  }
  private fit() {
    const { top, bottom } = this.inset
    // Names under the stations need a little more room at the sides than the stations alone.
    const air = this.o.portrait ? 14 : 40
    const left = this.inset.left + air
    const w = Math.max(40, this.canvas.clientWidth - left - this.inset.right - air)
    const h = Math.max(40, this.canvas.clientHeight - top - bottom)
    const xs = this.o.stops.map((s) => s.x)
    const zs = this.o.stops.map((s) => s.z)
    const x0 = Math.min(...xs)
    const z0 = Math.min(...zs)
    const wide = Math.max(...xs) - x0 || 1
    const deep = Math.max(...zs) - z0 || 1
    this.spots = this.o.stops.map((s) => ({ x: left + ((s.x - x0) / wide) * w, y: top + ((s.z - z0) / deep) * h }))
    this.place()
    this.ask()
  }
  private place() {
    for (const [el, p] of this.pins) {
      const s = this.spots[p.i]
      el.style.visibility = s ? 'visible' : 'hidden'
      if (!s) continue
      el.style.transform = `translate3d(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px,0)`
      note(el, '--x', Math.round(s.x) + 'px')
    }
  }
  /** Straight, one slanted piece, straight again. */
  private route(r: Rail): Point[] {
    const a = this.spots[r.a]
    const b = this.spots[r.b]
    const up = this.o.portrait
    const main = up ? b.y - a.y : b.x - a.x
    const side = up ? b.x - a.x : b.y - a.y
    const lead = Math.sign(main) * Math.max(8, (Math.abs(main) - Math.min(Math.abs(side), Math.abs(main) * 0.7)) / 2)
    const at = (m: number, s: number) => (up ? { x: a.x + s, y: a.y + m } : { x: a.x + m, y: a.y + s })
    return Math.abs(side) < 2 ? [a, b] : [a, at(lead, 0), at(main - lead, side), b]
  }
  private ask() {
    cancelAnimationFrame(this.asked)
    this.asked = requestAnimationFrame(() => this.draw())
  }
  private draw() {
    const c = this.canvas
    const g = c.getContext('2d')
    if (!g) return
    const k = Math.min(2, devicePixelRatio)
    const w = c.clientWidth
    const h = c.clientHeight
    if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) {
      c.width = Math.round(w * k)
      c.height = Math.round(h * k)
    }
    g.setTransform(k, 0, 0, k, 0, 0)
    g.fillStyle = '#05090d'
    g.fillRect(0, 0, w, h)
    this.blocks(g, w, h)
    this.lit.forEach((v, i) => v > 0.2 && this.halo(g, this.spots[i], 150, '#ffbf6a', 0.2 * v))
    g.lineJoin = 'round'
    g.lineCap = 'round'
    this.o.rails.forEach((r, i) => {
      const state = this.states[i]
      const path = this.route(r)
      const line = () => {
        g.beginPath()
        g.moveTo(path[0].x, path[0].y)
        for (let n = 1; n < path.length - 1; n++) {
          const [p, q, s] = [path[n - 1], path[n], path[n + 1]]
          const soft = (o: Point) => Math.min(0.45, 13 / (Math.hypot(o.x - q.x, o.y - q.y) || 1))
          g.lineTo(q.x + (p.x - q.x) * soft(p), q.y + (p.y - q.y) * soft(p))
          g.quadraticCurveTo(q.x, q.y, q.x + (s.x - q.x) * soft(s), q.y + (s.y - q.y) * soft(s))
        }
        g.lineTo(path[path.length - 1].x, path[path.length - 1].y)
        g.stroke()
      }
      g.setLineDash([])
      g.globalAlpha = 1
      g.strokeStyle = '#05090d'
      g.lineWidth = 11
      line()
      g.strokeStyle = r.color
      g.globalAlpha = { plain: 0.42, done: 1, open: 0.95, faint: 0.16 }[state]
      g.lineWidth = state === 'done' || state === 'open' ? 5 : 3.5
      g.setLineDash(state === 'open' ? [2, 11] : [])
      line()
    })
    g.globalAlpha = 1
    g.setLineDash([])
    this.lights.forEach((l, i) => l.power > 0 && this.halo(g, this.spots[i], 34 + 30 * l.power, l.color, 0.34 * Math.min(1.4, l.power)))
    if (this.train) {
      this.halo(g, this.train, 46, this.o.color, 0.8)
      g.fillStyle = '#fff'
      g.beginPath()
      g.arc(this.train.x, this.train.y, 7, 0, 7)
      g.fill()
    }
  }
  /** Houses and the river. The city is mostly dark. */
  private blocks(g: CanvasRenderingContext2D, w: number, h: number) {
    const size = 58
    const noise = (x: number, y: number, n: number) => {
      const v = Math.sin((x + 3) * 127.1 + (y + 7) * 311.7 + n * 74.7 + (this.o.seed % 977)) * 43758.5453
      return v - Math.floor(v)
    }
    for (let y = -1; y * size < h; y++)
      for (let x = -1; x * size < w; x++) {
        if (noise(x, y, 1) < 0.13) continue
        const tall = noise(x, y, 2)
        const a = x * size + 5
        const b = y * size + 5
        const cw = size - 10 - (noise(x, y, 3) < 0.4 ? 14 : 0)
        const ch = size - 10 - (noise(x, y, 4) < 0.4 ? 14 : 0)
        g.fillStyle = `rgb(${10 + tall * 7}, ${17 + tall * 9}, ${23 + tall * 10})`
        g.fillRect(a, b, cw, ch)
        g.strokeStyle = 'rgba(140,190,205,.05)'
        g.lineWidth = 1
        g.strokeRect(a + 0.5, b + 0.5, cw - 1, ch - 1)
        const near = Math.max(0.06, ...this.spots.map((s, i) => this.lit[i] * Math.max(0, 1 - Math.hypot(s.x - a - cw / 2, s.y - b - ch / 2) / 150)))
        for (let n = 0; n < 7; n++) {
          if (noise(x * 3 + n, y, 5) > near * 1.1) continue
          g.fillStyle = `rgba(255, 205, 130, ${0.25 + 0.5 * noise(x, y + n, 6)})`
          g.fillRect(a + 5 + Math.floor(noise(x + n, y, 7) * (cw - 14)), b + 5 + Math.floor(noise(x, y - n, 8) * (ch - 14)), 4, 4)
        }
      }
    g.beginPath()
    const y0 = h * (this.o.portrait ? 0.36 : 0.52)
    g.moveTo(-40, y0)
    g.bezierCurveTo(w * 0.3, y0 - h * 0.2, w * 0.6, y0 + h * 0.3, w + 40, y0 - h * 0.02)
    g.lineWidth = 44
    g.strokeStyle = 'rgba(70,150,180,.16)'
    g.stroke()
    g.lineWidth = 40
    g.strokeStyle = '#071722'
    g.stroke()
  }
  private halo(g: CanvasRenderingContext2D, at: Point, r: number, color: string, power: number) {
    const f = g.createRadialGradient(at.x, at.y, 0, at.x, at.y, r)
    f.addColorStop(0, color)
    f.addColorStop(1, 'transparent')
    g.globalAlpha = Math.min(1, power)
    g.fillStyle = f
    g.fillRect(at.x - r, at.y - r, r * 2, r * 2)
    g.globalAlpha = 1
  }
}
/** Things on the nodes: the picture, its size and how far they stand aside. */
const things: Partial<Record<NetNode['k'], [k: string, size: number, x: number]>> = { vstup: ['vstup', 0.8, -14], data: ['data', 0.62, 13], jadro: ['jadro', 0.95, 0], rele: ['rele', 0.62, 13], senzor: ['senzor', 0.62, 13], zaznam: ['zaznam', 0.6, 13], cistic: ['cistic', 0.6, 13], spac: ['spac', 0.9, 0], klic: ['klic', 0.66, 11], vychod: ['vychod', 0.9, 11] }
/** The network of a dive. */
export class FlatNet {
  private pins = new Map<HTMLElement, { key: string; dy: number }>()
  private stepped = new WeakMap<HTMLElement, Label>()
  private inset: Inset = { top: 0, right: 0, bottom: 0, left: 0 }
  private look?: Look
  private spots: { x: number; y: number }[] = []
  private d: Dive
  private canvas: HTMLCanvasElement
  private o: { color: string; portrait: boolean; art: string; who: string }
  /** The sides on which the nodes carry their small labels and how far those have moved. */
  private sides: (string | undefined)[] = []
  private shifts = new Map<HTMLElement, [number, number]>()
  private watch: ResizeObserver
  constructor(canvas: HTMLCanvasElement, d: Dive, o: { color: string; portrait: boolean; art: string; who: string }) {
    this.canvas = canvas
    this.d = d
    this.o = o
    this.watch = new ResizeObserver(() => this.layout())
    this.watch.observe(canvas)
    this.layout()
  }
  setInset(i: Inset) {
    this.inset = i
    this.layout()
  }
  pin(el: HTMLElement, key: string, dy = 0) {
    this.pins.set(el, { key, dy })
    this.place()
    return () => void this.pins.delete(el)
  }
  sync(look: Look) {
    this.look = look
    this.draw()
    this.place()
  }
  private layout() {
    const { top, right, bottom, left, corner } = this.inset
    let w = this.canvas.clientWidth - left - right - 90
    // The insets already count with the labels, only the marks of the ICE need a bit more.
    const head = this.o.portrait || this.canvas.clientHeight <= 480 ? 28 : 46
    const h = this.canvas.clientHeight - top - bottom - head - 12
    const span = Math.max(...this.d.nodes.map((n) => Math.abs(n.y)), 0.9)
    if (corner) for (const n of this.d.nodes) if (n.x && top + head + (0.5 + n.y / span / 2) * h + 14 > corner.top) w = Math.min(w, (corner.left - TAGGED - left - 45) / n.x)
    this.spots = this.d.nodes.map((n) => {
      const a = this.o.portrait ? 0.5 + n.y / span / 2 : n.x
      const b = this.o.portrait ? 1 - n.x : 0.5 + n.y / span / 2
      return { x: left + 45 + a * w, y: top + head + b * h }
    })
    this.draw()
    this.place()
  }
  private place() {
    const labels: (Label & { el: HTMLElement })[] = []
    const spots: Spot[] = this.spots.map((s, i) => ({ ...s, near: this.look?.free.includes(i) }))
    const boxes = new Map<HTMLElement, Spot>()
    const room = roomy(this.canvas.clientWidth, this.inset.roof ?? 0, this.inset.floor ?? innerHeight, this.look?.walls)
    const marks = this.o.portrait
    for (const [el, p] of this.pins) {
      const id = p.key === 'me' ? spots.length : Number(p.key.slice(1))
      const tags = p.key[0] === 'n' ? el.querySelector<HTMLElement>('.spot-tags') : p.key === 'me' && marks ? el.querySelector<HTMLElement>('.me') : null
      if (p.key === 'me' && tags && this.look) spots.push({ ...this.spots[this.look.pos] })
      const spot = spots[id]
      if (!tags || !spot) continue
      spot.home = homeOf(tags)
      spot.side = this.sides[id]
      boxes.set(tags, spot)
    }
    settle(spots, room, this.look?.hold)
    this.sides = spots.map((s) => s.side)
    for (const [el, s] of boxes) this.shifts.set(el, shift(el, s, this.shifts.get(el)))
    for (const [el, p] of this.pins) {
      const id = Number(p.key.slice(1))
      if (p.key[0] === 'b' || p.key[0] === 'o') {
        const i = this.look?.ice.find((x) => x.uid === id)
        const t = p.key[0] === 'o' ? things[this.d.nodes[id].k] : undefined
        const s = spots[p.key[0] === 'b' ? (i?.node ?? -1) : id]
        el.style.visibility = s && (i || t) ? 'visible' : 'hidden'
        if (!s || !(i || t)) continue
        note(el, '--tall', Math.round(i?.face ? 58 : figures[t?.[0] ?? i!.k][2] * (t?.[1] ?? 1) * UNIT) + 'px')
        el.style.transform = `translate3d(${(s.x + (t?.[2] ?? 0)).toFixed(1)}px,${s.y.toFixed(1)}px,0)`
        continue
      }
      const node = p.key === 'me' ? this.look?.pos : p.key[0] === 'n' ? id : this.look?.ice.find((i) => i.uid === id)?.node
      const s = node === undefined ? undefined : spots[node]
      el.style.visibility = s ? 'visible' : 'hidden'
      if (!s) continue
      const y = p.key === 'me' && marks ? s.y : s.y - (p.key === 'me' ? 42 : p.key[0] === 'n' ? 0 : 38) - p.dy * 20
      if (p.key[0] === 'i') {
        const { offsetWidth: wide, offsetHeight: high } = el.firstElementChild as HTMLElement
        const { push = 0, drop = 0, way = '' } = this.stepped.get(el) ?? {}
        labels.push({ el, x: s.x, y: Math.max(y, room.roof + high), under: below(s) + 5 + high, wide, high, push, drop, way })
      } else el.style.transform = `translate3d(${s.x.toFixed(1)}px,${y.toFixed(1)}px,0)`
    }
    if (!this.look?.hold || blocks(labels, spots)) spread(labels, spots, room)
    for (const l of labels) {
      this.stepped.set(l.el, l)
      l.el.style.transform = `translate3d(${(l.x + l.push).toFixed(1)}px,${(l.y + l.drop).toFixed(1)}px,0)`
      tie(l.el, l.wide, l.push, l.drop)
    }
  }
  private draw() {
    const c = this.canvas
    const g = c.getContext('2d')
    if (!g || !this.look) return
    const r = Math.min(2, devicePixelRatio)
    c.width = c.clientWidth * r
    c.height = c.clientHeight * r
    g.scale(r, r)
    this.floor(g, c.clientWidth, c.clientHeight)
    const near = new Set(this.look.near)
    const danger = new Set(this.look.danger)
    const zone = new Set(this.look.zone)
    for (const l of this.look.links) {
      const a = this.spots[l.a]
      const b = this.spots[l.b]
      const to = l.a === this.look.pos ? l.b : l.b === this.look.pos ? l.a : -1
      const mine = near.has(to)
      g.strokeStyle = l.cut ? '#ff4a3a' : l.web ? '#d7b9ff' : mine ? this.o.who : 'rgba(150,180,190,.34)'
      g.lineWidth = mine ? 3 : 2
      g.setLineDash(l.cut ? [4, 9] : [])
      g.beginPath()
      g.moveTo(a.x, a.y)
      g.lineTo(b.x, b.y)
      g.stroke()
    }
    g.setLineDash([])
    const soon = new Set(this.look.next.map((x) => x.node))
    for (const n of this.look.nodes) {
      const s = this.spots[n.id]
      const open = near.has(n.id) || n.id === this.look.pos
      g.beginPath()
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        g.lineTo(s.x + Math.cos(a) * 24, s.y + Math.sin(a) * 15)
      }
      g.closePath()
      g.fillStyle = danger.has(n.id) ? 'rgba(255,60,40,.5)' : zone.has(n.id) ? 'rgba(255,60,40,.26)' : n.flood ? '#1c4d7a' : '#0d171c'
      g.fill()
      g.lineWidth = open ? 3 : 1.5
      g.strokeStyle = soon.has(n.id) ? '#ff5a3d' : open ? this.o.who : 'rgba(190,215,225,.4)'
      g.stroke()
      if (this.look.marks.includes(n.id)) this.ray(g, s)
    }
    // Where the messengers go next.
    for (const x of this.look.runs) {
      const a = this.spots[this.look.ice.find((i) => i.uid === x.uid)?.node ?? x.to]
      const b = this.spots[x.to]
      const far = Math.hypot(b.x - a.x, b.y - a.y)
      if (!far) continue
      const [dx, dy] = [(b.x - a.x) / far, (b.y - a.y) / far]
      const tip = { x: b.x - dx * 27, y: b.y - dy * 18 }
      g.strokeStyle = g.fillStyle = '#ffab1f'
      g.lineWidth = 3
      g.setLineDash([7, 5])
      g.beginPath()
      g.moveTo(a.x + dx * 24, a.y + dy * 15)
      g.lineTo(tip.x - dx * 8, tip.y - dy * 8)
      g.stroke()
      g.setLineDash([])
      g.beginPath()
      g.moveTo(tip.x, tip.y)
      g.lineTo(tip.x - dx * 12 - dy * 7, tip.y - dy * 12 + dx * 7)
      g.lineTo(tip.x - dx * 12 + dy * 7, tip.y - dy * 12 - dx * 7)
      g.fill()
    }
    // Whoever stands lower is nearer and covers those behind.
    const cast: { y: number; draw: () => void }[] = []
    const add = (node: number, draw: (s: Point) => void, dy = 0) => cast.push({ y: this.spots[node].y + dy, draw: () => draw(this.spots[node]) })
    for (const n of this.look.nodes) {
      const t = things[n.k]
      if (t && (!n.done || n.k === 'jadro' || n.k === 'vstup')) add(n.id, (s) => this.figure(g, n.k === 'jadro' && this.look!.shut ? 'sejf' : t[0], { x: s.x + t[2], y: s.y - 3 }, t[1], n.done ? 0.5 : 1), -6)
      if (n.door) add(n.id, (s) => this.figure(g, 'vratka', { x: s.x - 13, y: s.y - 4 }, 0.62), -5)
      if (n.trap) add(n.id, (s) => this.figure(g, 'past', s, 0.8), -4)
      if (n.miner) add(n.id, (s) => this.figure(g, 'tezba', { x: s.x - 14, y: s.y + 5 }, 0.55), 5)
    }
    for (const x of this.look.next) add(x.node, (s) => this.figure(g, x.k, s, 0.9, 0.62, '#ff3a26'))
    for (const x of this.look.friends) add(x.node, (s) => (x.k === 'host' ? this.figure(g, 'cestujici', s, 1.05) : this.walker(g, s, x.color ?? '#5fe8d6', 0.5, x.k === 'stin' ? 0.65 : 1)))
    add(this.look.pos, (s) => this.walker(g, s, this.o.who, this.look!.hidden ? 0.5 : 1, 1), 1)
    for (const i of this.look.ice) add(i.node, (s) => this.foe(g, s, i))
    cast.sort((a, b) => a.y - b.y).forEach((x) => x.draw())
  }
  private again = () => this.draw()
  private figure(g: CanvasRenderingContext2D, k: string, s: Point, size: number, alpha = 1, tint = '') {
    const i = image('net/' + k, this.again)
    if (!i) return
    const [frame, foot] = figures[k]
    const px = frame * size * UNIT
    g.save()
    g.globalAlpha = alpha
    if (tint) {
      g.shadowColor = tint
      g.shadowBlur = 14
      g.filter = 'saturate(0) brightness(.7) sepia(1) hue-rotate(-50deg) saturate(6)'
    }
    g.drawImage(i, s.x - px / 2, s.y - px * (1 - foot), px, px)
    g.restore()
  }
  private walker(g: CanvasRenderingContext2D, s: Point, color: string, alpha: number, size: number) {
    const i = hood(color, this.again)
    if (!i) return
    const tall = 2.05 * size * UNIT
    g.save()
    g.globalAlpha = alpha
    g.shadowColor = color
    g.shadowBlur = 10
    g.drawImage(i, s.x - tall / 4, s.y + 2 - tall, tall / 2, tall)
    g.restore()
  }
  /** Machines are painted, hackers show their face in a ring. */
  private foe(g: CanvasRenderingContext2D, s: Point, i: Look['ice'][number]) {
    const live = this.look!.threats.includes(i.uid)
    const alpha = i.asleep ? 0.5 : 1
    if (!i.face) return this.figure(g, i.k, s, 1, alpha, i.frozen ? '#8cc8ff' : '')
    const sheet = image(i.face.sheet, this.again)
    const big = ICE[i.k].rank === 'boss' ? 25 : 20
    const y = s.y - big + 2
    g.save()
    g.globalAlpha = alpha
    g.beginPath()
    g.arc(s.x, y, big, 0, 7)
    g.lineWidth = 3
    g.strokeStyle = i.frozen ? '#8cc8ff' : '#ff5a3d'
    if (live) {
      g.shadowColor = '#ff3a26'
      g.shadowBlur = 18
    }
    g.stroke()
    g.shadowBlur = 0
    g.clip()
    if (sheet) {
      const cell = sheet.naturalWidth / i.face.n
      g.drawImage(sheet, (i.face.i % i.face.n) * cell, Math.floor(i.face.i / i.face.n) * cell, cell, cell, s.x - big, y - big, big * 2, big * 2)
    }
    g.restore()
  }
  /** A light over what the dive is about. */
  private ray(g: CanvasRenderingContext2D, s: Point) {
    const f = g.createLinearGradient(0, s.y, 0, s.y - 170)
    f.addColorStop(0, 'rgba(234,246,255,.34)')
    f.addColorStop(1, 'rgba(234,246,255,0)')
    g.fillStyle = f
    g.beginPath()
    g.moveTo(s.x - 5, s.y)
    g.lineTo(s.x - 11, s.y - 170)
    g.lineTo(s.x + 11, s.y - 170)
    g.lineTo(s.x + 5, s.y)
    g.fill()
  }
  /** The painted city at the end of a dark square. */
  private floor(g: CanvasRenderingContext2D, w: number, h: number) {
    g.fillStyle = '#04080b'
    g.fillRect(0, 0, w, h)
    const i = image(this.o.art, this.again)
    const deep = Math.min(h * 0.34, 300)
    if (i) {
      const k = Math.max(w / (i.naturalWidth * 0.8), (deep * 1.9) / i.naturalHeight)
      g.globalAlpha = 0.72
      g.drawImage(i, w / 2 - i.naturalWidth * k * 0.6, deep - i.naturalHeight * k * 0.56, i.naturalWidth * k, i.naturalHeight * k)
      g.globalAlpha = 1
    }
    const f = g.createLinearGradient(0, 0, 0, deep * 1.5)
    f.addColorStop(0, 'rgba(4,8,11,.35)')
    f.addColorStop(0.4, 'rgba(4,8,11,.5)')
    f.addColorStop(0.72, 'rgba(4,8,11,.95)')
    f.addColorStop(1, '#04080b')
    g.fillStyle = f
    g.fillRect(0, 0, w, h)
    const q = g.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.6)
    q.addColorStop(0, this.o.color + '22')
    q.addColorStop(1, this.o.color + '00')
    g.fillStyle = q
    g.fillRect(0, 0, w, h)
  }
  dispose() {
    this.watch.disconnect()
    const g = this.canvas.getContext('2d')
    g?.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }
}
