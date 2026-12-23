import { between, next, pick, roll, shuffle } from './rng.ts'
import type { Rng } from './rng.ts'
import type { GoalKind, Link, NetNode, NodeKind } from './types.ts'

export interface Net {
  nodes: NetNode[]
  links: Link[]
}
const link = (a: number, b: number): Link => ({ a, b, cut: 0, web: 0 })
const VALUE = {
  data: [
    [12, 17],
    [15, 21],
    [19, 27],
  ],
  cistic: [5, 6, 7],
}

/** How many parts the core has, by line. A locked one is smaller, the keys take their time. */
export const PARTS = { jadro: [4, 5, 6], klice: [3, 3, 4] } as const
/** Keys to a locked core. */
export const KEYS = 2

/**
 * A network is a set of layers between the entry and the core. Links never cross, every
 * node leads onward and there are always at least two ways through.
 */
export function network(r: Rng, act: number, size: number, goal: GoalKind): Net {
  const nodes: NetNode[] = []
  const links: Link[] = []
  const add = (layer: number, x: number, y: number, k: NodeKind = 'uzel') => {
    nodes.push({ id: nodes.length, x, y, layer, k, need: 0, value: 0 })
    return nodes.length - 1
  }
  const last = size + 1
  const rows: number[][] = [[add(0, 0, 0, 'vstup')]]
  let before = 1
  for (let l = 1; l < last; l++) {
    const n = before === 3 ? 2 : before === 2 ? (next(r) < 0.62 ? 3 : 2) : next(r) < 0.4 ? 3 : 2
    before = n
    const spread = n === 3 ? 0.84 : 0.55
    const shift = (next(r) - 0.5) * 0.3
    rows.push(
      Array.from({ length: n }, (_, i) =>
        add(
          l,
          l / last + (next(r) - 0.5) * 0.05,
          -spread + (2 * spread * i) / (n - 1) + shift + (next(r) - 0.5) * 0.12,
        ),
      ),
    )
  }
  rows.push([add(last, 1, 0, goal === 'pasazer' ? 'spac' : goal === 'posel' ? 'vychod' : 'jadro')])
  for (let l = 0; l < last; l++) {
    const a = rows[l]
    const b = rows[l + 1]
    let i = 0
    let j = 0
    links.push(link(a[0], b[0]))
    while (i < a.length - 1 || j < b.length - 1) {
      if (i === a.length - 1) j++
      else if (j === b.length - 1) i++
      else {
        const x = next(r)
        if (x < 0.4) i++
        else if (x < 0.8) j++
        else {
          i++
          j++
        }
      }
      links.push(link(a[i], b[j]))
    }
    if (l) for (let k = 0; k + 1 < a.length; k++) if (next(r) < 0.42) links.push(link(a[k], a[k + 1]))
  }
  // Dead ends hold the caches: worth a detour, never on the way.
  const caches = 2 + Number(next(r) < 0.35)
  const hosts = shuffle(
    r,
    rows.slice(1, last).flatMap((row, i) => [
      { n: row[0], side: -1, layer: i + 1 },
      { n: row[row.length - 1], side: 1, layer: i + 1 },
    ]),
  )
  const taken = new Set<string>()
  for (const h of hosts) {
    if (taken.size >= caches) break
    const slot = h.layer + ':' + h.side
    if (taken.has(slot) || taken.has(h.layer - 1 + ':' + h.side) || taken.has(h.layer + 1 + ':' + h.side)) continue
    taken.add(slot)
    const base = nodes[h.n]
    const id = add(h.layer, base.x + 0.045, base.y + h.side * 0.46, 'data')
    links.push(link(h.n, id))
  }
  const plain = shuffle(
    r,
    nodes.filter((n) => n.k === 'uzel'),
  )
  const turn = (k: NodeKind, ok: (n: NetNode) => boolean = () => true) => {
    const at = plain.findIndex(ok)
    if (at >= 0) plain.splice(at, 1)[0].k = k
  }
  if (goal === 'vymaz') {
    // Three records spread over the depth of the network. The last node is an ordinary cache.
    nodes[rows[last][0]].k = 'data'
    const depth = [...new Set([Math.max(1, Math.round(last * 0.4)), Math.round(last * 0.65), last - 1])]
    let left = 3
    for (const l of depth) {
      turn('zaznam', (n) => n.layer === l)
      left--
    }
    while (left-- > 0) turn('zaznam', (n) => n.layer > 1)
  }
  if (goal === 'klice') {
    // One key on each side of the network, so the straight way through is never enough.
    const side = next(r) < 0.5 ? 1 : -1
    const deep = Math.round(last * 0.5)
    turn('klic', (n) => n.y * side > 0.2 && n.layer >= deep)
    turn('klic', (n) => n.y * side < -0.2 && n.layer <= deep)
    while (nodes.filter((n) => n.k === 'klic').length < KEYS) turn('klic')
  }
  turn('stin')
  if (size > 3 && next(r) < 0.55) turn('stin')
  turn('senzor', (n) => n.layer > 1)
  if (act > 1 && next(r) < 0.6) turn('senzor')
  if (next(r) < 0.6) turn('rele', (n) => n.layer > 0)
  if (next(r) < 0.45) turn('cistic', (n) => n.layer > 1)
  if (goal !== 'vymaz' && next(r) < 0.35) turn('zaznam', (n) => n.layer > 1)
  for (const n of nodes) stock(r, n, act)
  if (goal === 'klice') nodes[rows[last][0]].need = PARTS.klice[act - 1]
  return { nodes, links }
}
function stock(r: Rng, n: NetNode, act: number) {
  if (n.k === 'data') {
    n.need = 1
    n.value = between(r, VALUE.data[act - 1][0], VALUE.data[act - 1][1])
  } else if (n.k === 'cistic') {
    n.need = 1
    n.value = VALUE.cistic[act - 1]
  } else if (n.k === 'zaznam') {
    n.need = 1
    n.value = 1
  } else if (n.k === 'jadro') n.need = PARTS.jadro[act - 1]
  else if (n.k === 'spac' || n.k === 'klic') n.need = 1
}

/** Arenas are drawn by hand: every end station has its own way of moving around. */
const arenas: Record<string, { rows: number[]; extra: [number, number][]; kinds: Record<number, NodeKind>; boss: number }> =
  {
    // Rooftops: a ring with two shortcuts.
    panther: {
      rows: [1, 2, 3, 2, 1],
      extra: [
        [1, 2],
        [3, 4],
        [4, 5],
        [6, 7],
      ],
      kinds: { 4: 'stin', 1: 'rele' },
      boss: 6,
    },
    // Housing estate: many small steps, so there is always somewhere new to go.
    regent: {
      rows: [1, 3, 3, 3, 2],
      extra: [
        [1, 2],
        [2, 3],
        [4, 5],
        [5, 6],
        [7, 8],
        [8, 9],
        [10, 11],
      ],
      kinds: { 5: 'rele', 3: 'stin', 7: 'cistic' },
      boss: 10,
    },
    nyx: {
      rows: [1, 2, 3, 3, 2],
      extra: [
        [1, 2],
        [3, 4],
        [4, 5],
        [6, 7],
        [7, 8],
        [9, 10],
      ],
      kinds: { 4: 'rele', 8: 'cistic' },
      boss: 7,
    },
    // Chessboard: straight rows and lanes.
    rook: {
      rows: [1, 3, 3, 3, 3],
      extra: [
        [1, 2],
        [2, 3],
        [4, 5],
        [5, 6],
        [7, 8],
        [8, 9],
        [10, 11],
        [11, 12],
      ],
      kinds: { 5: 'rele', 9: 'stin' },
      boss: 11,
    },
    // Platform: five tracks across, three lanes along.
    vypravci: {
      rows: [1, 3, 3, 3, 3, 1],
      extra: [
        [1, 2],
        [2, 3],
        [4, 5],
        [5, 6],
        [7, 8],
        [8, 9],
        [10, 11],
        [11, 12],
      ],
      kinds: { 5: 'rele', 2: 'cistic', 9: 'stin' },
      boss: 13,
    },
  }
export function arena(r: Rng, k: string, act: number): Net & { boss: number } {
  const plan = arenas[k]
  const nodes: NetNode[] = []
  const rows: number[][] = []
  plan.rows.forEach((n, l) => {
    const spread = n === 3 ? 0.8 : 0.5
    rows.push(
      Array.from({ length: n }, (_, i) => {
        nodes.push({
          id: nodes.length,
          x: l / (plan.rows.length - 1),
          y: n === 1 ? 0 : -spread + (2 * spread * i) / (n - 1),
          layer: l,
          k: l ? 'uzel' : 'vstup',
          need: 0,
          value: 0,
        })
        return nodes.length - 1
      }),
    )
  })
  for (const [id, kind] of Object.entries(plan.kinds)) nodes[Number(id)].k = kind
  for (const n of nodes) stock(r, n, act)
  const links: Link[] = plan.extra.map(([a, b]) => link(a, b))
  for (let l = 0; l + 1 < rows.length; l++) {
    const a = rows[l]
    const b = rows[l + 1]
    if (a.length === b.length) a.forEach((x, i) => links.push(link(x, b[i])))
    else if (a.length === 1 || b.length === 1) for (const x of a) for (const y of b) links.push(link(x, y))
    else {
      // 2 ↔ 3: outer nodes keep their lane, the middle one joins both.
      const [few, many] = a.length < b.length ? [a, b] : [b, a]
      links.push(link(few[0], many[0]), link(few[0], many[1]), link(few[1], many[1]), link(few[1], many[2]))
    }
  }
  return { nodes, links, boss: plan.boss }
}

/** Where each kind of ICE likes to wait, as a share of the depth. */
const post: Record<string, number> = {
  hlidka: 0.72,
  ohar: 0.6,
  sirena: 0.55,
  zrcadlo: 0.8,
  ostrel: 0.95,
  kat: 0.8,
  pavouk: 0.6,
  mnozitel: 0.85,
  ulomek: 0.55,
  opravar: 0.9,
  stitonos: 0.75,
  parazit: 0.6,
  stin: 0.5,
  zamek: 0.75,
  beran: 0.7,
}
export function place(r: Rng, net: Net, list: string[]): { k: string; node: number }[] {
  const last = Math.max(...net.nodes.map((n) => n.layer))
  const used = new Set<number>([0])
  const near = new Set(net.links.flatMap((l) => (l.a === 0 ? [l.b] : l.b === 0 ? [l.a] : [])))
  const dead = (id: number) => net.links.filter((l) => l.a === id || l.b === id).length < 2
  return list.map((k) => {
    const want = (post[k] ?? 0.85) * last
    const spots = net.nodes
      .filter((n) => !used.has(n.id) && !near.has(n.id) && n.k !== 'jadro' && n.k !== 'spac')
      .map((n) => ({ n, w: Math.abs(n.layer - want) + (dead(n.id) ? 0.9 : 0) + next(r) * 0.8 }))
      .sort((a, b) => a.w - b.w)
    const at = spots[0]?.n.id ?? net.nodes.find((n) => !used.has(n.id))!.id
    used.add(at)
    return { k, node: at }
  })
}

const A = {
  0: [
    ['hlidka', 'ulomek'],
    ['ohar', 'ulomek'],
    ['parazit', 'ulomek', 'ulomek'],
    ['ohar', 'sirena'],
    ['ostrel', 'ulomek'],
    ['zrcadlo', 'ulomek'],
    ['pavouk', 'sirena'],
    ['hlidka', 'sirena'],
  ],
  1: [
    ['hlidka', 'ohar'],
    ['hlidka', 'sirena', 'ulomek'],
    ['ostrel', 'hlidka'],
    ['zrcadlo', 'ohar'],
    ['pavouk', 'ohar'],
    ['parazit', 'hlidka', 'ulomek'],
    ['ohar', 'ohar', 'sirena'],
  ],
  2: [
    ['hlidka', 'ostrel', 'ohar'],
    ['zrcadlo', 'ohar', 'ulomek'],
    ['pavouk', 'hlidka', 'ulomek'],
    ['hlidka', 'hlidka', 'sirena'],
    ['parazit', 'zrcadlo', 'ohar'],
    ['ostrel', 'pavouk', 'ohar'],
    ['hlidka', 'zrcadlo', 'sirena'],
    ['ostrel', 'ostrel', 'ohar'],
    ['kat', 'ohar'],
    ['kat', 'sirena', 'ulomek'],
    ['mnozitel', 'hlidka'],
  ],
}
const B = {
  0: [
    ['stitonos', 'ohar'],
    ['stin', 'hlidka'],
    ['mnozitel', 'sirena'],
    ['opravar', 'hlidka'],
    ['kat', 'ulomek'],
  ],
  1: [
    ['stitonos', 'ohar', 'ohar'],
    ['stin', 'hlidka', 'sirena'],
    ['mnozitel', 'hlidka'],
    ['opravar', 'hlidka', 'ohar'],
    ['kat', 'ohar', 'sirena'],
    ['ostrel', 'stin', 'ohar'],
    ['pavouk', 'zrcadlo', 'ohar'],
  ],
  2: [
    ['kat', 'stin', 'hlidka'],
    ['mnozitel', 'stitonos', 'sirena'],
    ['opravar', 'kat', 'ohar'],
    ['ostrel', 'stitonos', 'ohar'],
    ['stin', 'stin', 'hlidka'],
    ['zrcadlo', 'opravar', 'ohar', 'ohar'],
    ['pavouk', 'kat', 'ohar'],
    ['parazit', 'parazit', 'hlidka', 'ostrel'],
  ],
}
const C = {
  0: [
    ['beran', 'ohar'],
    ['zamek', 'ostrel', 'ohar'],
    ['kat', 'stin'],
    ['mnozitel', 'zamek'],
  ],
  1: [
    ['beran', 'ohar', 'sirena'],
    ['zamek', 'hlidka', 'ostrel'],
    ['kat', 'stin', 'ohar'],
    ['mnozitel', 'zamek', 'ohar'],
    ['beran', 'opravar', 'hlidka'],
    ['stitonos', 'ostrel', 'parazit'],
  ],
  2: [
    ['beran', 'kat', 'ohar'],
    ['stitonos', 'ostrel', 'opravar', 'ohar'],
    ['stin', 'stin', 'zamek', 'hlidka'],
    ['kat', 'mnozitel', 'opravar'],
    ['beran', 'zrcadlo', 'ostrel'],
    ['zamek', 'kat', 'hlidka'],
    ['mnozitel', 'stin', 'hlidka'],
  ],
}
const tables = [A, B, C] as Record<number, string[][]>[]
/** Picks an encounter that was not used in the last few dives. */
export function encounter(r: Rng, act: number, tier: number, recent: string[] = []): string[] {
  const table = tables[act - 1][Math.min(2, Math.max(0, tier))]
  const fresh = table.filter((x) => !recent.includes(x.join('+')))
  return pick(r, fresh.length ? fresh : table)
}
/** Who stands beside a hacker. */
export const guards = (r: Rng, act: number) =>
  pick(
    r,
    [
      [['ulomek'], ['sirena'], ['ulomek', 'sirena']],
      [['ohar'], ['sirena', 'ulomek'], ['parazit', 'ulomek']],
      [['ohar', 'sirena'], ['opravar'], ['ostrel']],
    ][act - 1],
  )
export const depth = (r: Rng, act: number, tier: number) =>
  tier === 0 && act === 1 ? 3 : act === 1 ? 3 + roll(r, 2) : 4 + Number(act === 3 && next(r) < 0.35)
