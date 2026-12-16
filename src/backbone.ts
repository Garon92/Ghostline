import type { Game, Op, Target } from './game.ts'
import { tickWorkshop, type WorkshopState } from './logistics.ts'
import { city } from './catalog.ts'
import { categories } from './exchange.ts'
import { admit, entryCount } from './depth.ts'

export const roles = [
  { name: 'Spoj', color: '#58dcff', label: 'Doba', sign: -1, cap: 10 },
  { name: 'Trh', color: '#ffbb62', label: 'Odměny', sign: 1, cap: 14 },
  { name: 'Kryt', color: '#63ebba', label: 'Stopa', sign: -1, cap: 10 },
  { name: 'Věž', color: '#b8a0ff', label: 'Reputace', sign: 1, cap: 14 },
] as const
const names = Array.from(new Set(city.map((t) => t.district)))
// Ports clockwise from north. IDs follow the same district order as city and artifacts.
const specs: [number, number][] = [
  [0, 15],
  [1, 7],
  [2, 14],
  [3, 3],
  [0, 3],
  [2, 7],
  [1, 3],
  [0, 7],
  [1, 15],
  [3, 7],
  [3, 3],
  [2, 3],
  [0, 7],
  [2, 3],
  [3, 15],
  [3, 3],
  [1, 7],
  [2, 7],
  [1, 3],
  [2, 15],
  [2, 3],
  [0, 3],
  [2, 7],
  [0, 3],
  [3, 7],
  [0, 7],
  [1, 3],
  [3, 3],
  [3, 7],
]
export const districts = names.map((name, id) => ({ id, name, role: specs[id][0], ports: specs[id][1] }))
export const services = [
  { name: 'Noční trh', pair: [0, 1], effect: '+$600 do peněženky' },
  { name: 'Poslední spoj', pair: [0, 2], effect: '+1 vstup do podzemí (max. 8)' },
  { name: 'Rozhlas', pair: [0, 3], effect: '+35 REP' },
  { name: 'Azyl', pair: [1, 2], effect: '+20 s ke všem aktivním přístupům' },
  { name: 'Burzovní páska', pair: [1, 3], effect: '+1 vzorek dat, typy se střídají' },
  { name: 'Zatemnění', pair: [2, 3], effect: '−12 bodů stopy' },
] as const
export const capacity = 1000
export type Block = { id: number; turn: number }
export type Layout = (Block | null)[]
export interface BackboneState {
  tiles: Layout
  known: number[]
  service: number
  charge: number[]
  payouts: number[]
  workshop?: WorkshopState
  lastTick: number
  last?: { at: number; service: number; text: string }
}

export function blueprint(): Layout {
  return [3, 2, -1, 1, 0, -1, -1, -1, -1].map((id) => (id < 0 ? null : { id, turn: 0 }))
}
export function ports(block: Block | null) {
  if (!block) return 0
  const mask = districts[block.id].ports
  return ((mask << block.turn) | (mask >> (4 - block.turn))) & 15
}
export function rotate(tiles: Layout, position: number) {
  return tiles.map((tile, i) => (tile && i === position ? { ...tile, turn: (tile.turn + 1) % 4 } : tile))
}
export function place(tiles: Layout, position: number, id: number | null) {
  const from = tiles.findIndex((tile) => tile?.id === id)
  const copy = tiles.slice()
  if (from >= 0) copy[from] = tiles[position]
  copy[position] = from >= 0 ? tiles[from] : id === null ? null : { id, turn: 0 }
  return copy
}

// All structural changes replace the board. Forecasts and quotes can share the same analysis.
const cache = new WeakMap<Layout, ReturnType<typeof analyze>>()
function analyze(tiles: Layout) {
  const outlets = tiles.map(ports)
  const edges: number[][] = tiles.map(() => [])
  const lines = tiles.map(() => 0)
  function wire(a: number, b: number, dir: number) {
    if (!(outlets[a] & dir) || !(outlets[b] & (dir << 2))) return
    edges[a].push(b)
    edges[b].push(a)
    lines[a] |= dir
    lines[b] |= dir << 2
  }
  for (let i = 0; i < 9; i++) {
    if (i >= 3) wire(i, i - 3, 1)
    if (i % 3 !== 2) wire(i, i + 1, 2)
  }
  const lit = tiles.map(() => false)
  const queue = tiles[4] ? [4] : []
  lit[4] = !!tiles[4]
  for (const i of queue) {
    for (const n of edges[i]) {
      if (lit[n]) continue
      lit[n] = true
      queue.push(n)
    }
  }
  const bonuses = [0, 0, 0, 0]
  const active = new Set<string>()
  const pairs = services.map(() => 0)
  let mixed = 0,
    links = 0
  for (const i of queue) {
    const area = districts[tiles[i]!.id]
    active.add(area.name)
    const role = area.role
    bonuses[role] += 2
    for (const j of edges[i]) {
      if (j <= i) continue
      links++
      const other = districts[tiles[j]!.id].role
      if (role === other) bonuses[role]++
      else {
        const index = services.findIndex(
          (s) => s.pair[0] === Math.min(role, other) && s.pair[1] === Math.max(role, other),
        )
        pairs[index]++
        mixed++
      }
    }
  }
  const count = queue.length
  // The live component is connected. Each edge beyond the spanning tree closes an independent loop.
  const loops = count ? links - count + 1 : 0
  const rate = loops ? 1 + 3 * loops + mixed : 0
  const effects = bonuses.map((n, i) => Math.min(roles[i].cap, n) * roles[i].sign)
  return { lit, lines, active, count, links, loops, rate, effects, pairs, mixed }
}
export function network(tiles: Layout) {
  const saved = cache.get(tiles)
  if (saved) return saved
  const value = analyze(tiles)
  cache.set(tiles, value)
  return value
}
export function strengthOf(g: Game) {
  return g.backbone ? network(g.backbone.tiles).count : 0
}

export function knownDistricts(g: Game) {
  const visited = new Set<string>()
  const held = new Set(g.pulse?.held)
  for (const t of g.targets) if ((t.visits || held.has(t.id)) && t.district && !t.bot) visited.add(t.district)
  for (const r of g.radioArchive?.recordings ?? []) visited.add(r.district)
  const owned = new Set([0, 1, 2, 3, ...(g.backbone?.known ?? [])])
  for (const d of districts) {
    if (
      visited.has(d.name) ||
      g.pulse?.boards[d.id]?.links.some((l) => l.holder === 'player') ||
      g.auction?.owned[d.id] ||
      (g.clans && g.clans.territory[d.name] === g.clans.side)
    )
      owned.add(d.id)
  }
  return [...owned]
}
export function powerOn(g: Game) {
  if (g.backbone) return 'Páteř už běží.'
  g.backbone = {
    tiles: blueprint(),
    known: knownDistricts(g),
    service: 0,
    charge: services.map(() => 0),
    payouts: services.map(() => 0),
    lastTick: Math.floor(g.time),
  }
  return null
}
export function rebuild(g: Game, tiles: Layout) {
  const a = g.backbone
  if (!a || !Array.isArray(tiles) || tiles.length !== 9) return 'Neplatný půdorys.'
  const known = knownDistricts(g)
  const used = new Set<number>()
  for (const tile of tiles) {
    if (tile === null) continue
    if (
      !tile ||
      !known.includes(tile.id) ||
      used.has(tile.id) ||
      !Number.isInteger(tile.turn) ||
      tile.turn < 0 ||
      tile.turn > 3
    )
      return 'Čtvrť je zamčená, použitá dvakrát nebo chybně otočená.'
    used.add(tile.id)
  }
  a.known = known
  a.tiles = tiles.map((tile) => tile && { id: tile.id, turn: tile.turn })
  return null
}
export function activate(g: Game, service: number) {
  const a = g.backbone
  if (!a || !Number.isInteger(service) || !services[service]) return 'Neznámá služba.'
  const n = network(a.tiles)
  if (!n.pairs[service]) return 'Nejdřív přímo propoj uvedené typy čtvrtí.'
  a.service = service
  return null
}

export function backboneMods(g: Game, t: Target, op: Op) {
  const b = g.backbone
  if (!b || t.bot || op === 'erase' || op === 'shield') return { money: 1, duration: 1, heat: 1, rep: 1 }
  const n = network(b.tiles)
  const local = t.district && n.active.has(t.district)
  const [speed, profit, heat, rep] = n.effects
  return {
    duration: 1 + speed / 100,
    money: op === 'link' ? 1 : (100 + profit + (local ? 12 : 0)) / 100,
    heat: 1 + heat / 100,
    rep: 1 + (rep + (local ? 8 : 0)) / 100,
  }
}

function deliver(g: Game, index: number, n: number) {
  switch (index) {
    case 0:
      g.money += 600
      return '+$600'
    case 1:
      if (entryCount(g) >= 8) return ''
      admit(g)
      return '+1 vstup do podzemí'
    case 2:
      g.rep += 35
      return '+35 REP'
    case 3: {
      const links = g.targets.filter((t) => !t.bot && t.accessUntil > g.time)
      if (!links.length) return ''
      for (const t of links) t.accessUntil += 20
      return 'Prodloužené přístupy · ' + links.length
    }
    case 4: {
      const data = (g.radioArchive ??= { lastSlot: -1, recordings: [], samples: {} })
      const c = categories[n % categories.length]
      data.samples[c.id] = (data.samples[c.id] ?? 0) + 1
      return '+1 vzorek · ' + c.title
    }
    case 5: {
      if (!g.trace) return ''
      const drop = Math.min(12, g.trace)
      g.trace -= drop
      return 'Stopa −' + drop + ' %'
    }
    default:
      return ''
  }
}

export function tickBackbone(g: Game) {
  const a = g.backbone
  if (!a || a.lastTick >= Math.floor(g.time)) return
  a.lastTick = Math.floor(g.time)
  if (a.known.length < districts.length) a.known = knownDistricts(g)
  tickWorkshop(g)
  const grid = network(a.tiles)
  const i = a.service
  if (!grid.pairs[i] || !grid.rate) return
  a.charge[i] += grid.rate
  if (a.charge[i] < capacity) return
  const reward = deliver(g, i, a.payouts[i])
  if (reward) {
    a.charge[i] -= capacity
    a.payouts[i]++
    a.last = { service: i, text: reward, at: g.time }
  } else a.charge[i] = capacity
}
