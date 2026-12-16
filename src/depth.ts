import { bankFind, salvageLead, type Recovery } from './salvage.ts'
import { artifacts } from './auctions.ts'
import { actorOf, board, siteOf, witness, you } from './pulse.ts'
import { sentiment } from './memories.ts'
import { lawExit } from './charter.ts'
import type { Game } from './game.ts'
import { log } from './rivals.ts'
export const width = 6,
  height = 5,
  origin = 12,
  floorCap = 5
export const kits = {
  jump: { name: 'Skokan', text: 'Dvakrát přeskočíš jedno pole rovně. Zaplatíš jen za dopad.' },
  hold: { name: 'Setrvačnost', text: 'Dvakrát můžeš soupeře na dva tahy zastavit.' },
  shell: { name: 'Izolace', text: 'První tři poruchy tě nezpomalí. Místo toho získáš 2 díly.' },
}
export const sectors = [
  { name: 'Servisní patra', desc: 'Základní síť se třemi velkými balíky.' },
  { name: 'Přetížená rozvodna', desc: 'Víc poruch, každý balík má dvojnásobnou cenu.' },
  { name: 'Mrtvý archiv', desc: 'Sejfy mají vyšší hodnotu. Jejich otevření spotřebuje klíč.' },
  { name: 'Záložní síť', desc: 'Krátký limit. Aktivní články dodají po čtyřech tazích.' },
  { name: 'Zatopené depo', desc: 'Bez článků. Pět velkých balíků po celém depu.' },
]
export type Kit = keyof typeof kits
export type Tile = 'void' | 'cash' | 'cache' | 'key' | 'safe' | 'noise' | 'cell' | 'gate' | 'wall'
export type Floor = {
  tiles: Tile[]
  player: number
  rival: number
  foe: string
  sector: number
  path: number[]
  trail: number[]
  depth: number
  freeze: number
  charges: number
  express?: boolean
  steps: number
  keys: number
  loot: number
  stolen: number
  turn: number
  memo: string
}
export type Dive = {
  recovery?: Recovery
  escort?: Escort
  seed: number
  unit: number
  kit: Kit
  floor: Floor
  rescued?: boolean
}
type Result = { artifact?: number; money: number; rep: number; depth: number; reason: string; won: boolean }
export interface Underground {
  recovered?: number[]
  tokens: number
  runs: number
  wins: number
  best: number
  earned: number
  deepest: number
  current?: Dive
  result?: Result
}
export const entryCount = (g: Game) => g.deep?.tokens ?? 2
function state(g: Game): Underground {
  return (g.deep ??= { tokens: 2, runs: 0, wins: 0, best: 0, earned: 0, deepest: 0 })
}
export function admit(g: Game) {
  const s = state(g)
  s.tokens = Math.min(8, s.tokens + 1)
}
export const east = (n: number) => n % width === width - 1
export const distance = (a: number, b: number) =>
  Math.abs((a % width) - (b % width)) + Math.abs(Math.floor(a / width) - Math.floor(b / width))
export function adjacent(n: number) {
  return [n - width, n + 1, n + width, n - 1].filter(
    (i) => i >= 0 && i < width * height && distance(n, i) === 1,
  )
}
const extraSteps = (g: Game) => (g.role === 'Převozník' ? 2 : 0)
const expressSteps = (g: Game, depth: number) => (depth < 4 ? 6 : 7) + extraSteps(g)
function generate(
  g: Game,
  seed: number,
  depth: number,
  loot: number,
  kit: Kit,
  previous?: number,
  express = false,
) {
  function rng(n: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  const sector = previous === undefined ? 0 : (previous + 1 + rng(4)) % sectors.length
  const rival = rng(2) ? 0 : 24
  // Carve a shortest, hazard-free path before placing shutters and noise.
  // The shortest possible rival sprint takes five turns, so even a seven-step
  // corridor fits the three-turn closing window and the strict express timer.
  const sign = rng(2) ? 1 : -1
  const firstBend = rng(4)
  const secondBend = firstBend + 1 + rng(4 - firstBend)
  const corridor = [origin]
  let row = 2
  for (let x = 0; x < width; x++) {
    if (x) corridor.push(row * width + x)
    if ((depth > 1 && x === firstBend) || (depth >= 4 && x === secondBend)) {
      row += sign
      corridor.push(row * width + x)
    }
  }
  const tiles = Array.from({ length: width * height }, (_, i): Tile => {
    if (!east(i)) return 'void'
    const y = Math.floor(i / width)
    return depth === 1 || y === row || (depth < 4 && y === 2 - sign * 2) ? 'gate' : 'wall'
  })
  if (depth > 1) tiles[origin + firstBend + 1] = 'wall'
  const open = tiles.map((_, i) => i).filter((i) => i !== origin && i !== rival && tiles[i] === 'void')
  function place(what: Tile, n: number, from = 0, to = 4) {
    for (let j = 0; j < n; j++) {
      const choices = open.filter(
        (i) =>
          i % width >= from &&
          i % width <= to &&
          ((what !== 'wall' && what !== 'noise') || !corridor.includes(i)),
      )
      if (!choices.length) return
      const id = choices[rng(choices.length)]
      tiles[id] = what
      open.splice(open.indexOf(id), 1)
    }
  }
  place('key', 2, 0, 2)
  place('safe', sector === 2 ? 2 : 1, 3)
  if (sector === 4) {
    place('cache', 1, 1, 1)
    place('cache', 1, 3, 3)
  }
  if (depth >= 3) place('wall', depth === 5 ? 2 : 1, 1, 4)
  place('cell', sector === 4 ? 0 : sector === 3 ? 3 : 2, 0, 3)
  place('cache', 3)
  place('noise', sector === 1 ? 6 : 3 + Math.min(2, depth - 1))
  place('cash', 6)
  const available = g.bots.filter((b) => b.id !== g.ally?.botId)
  const roll = rng(available.length)
  const rivals = available.filter((b) => sentiment(g, b.id) <= -2)
  const foe = rivals.length ? rivals[roll % rivals.length] : available[roll]!
  const floor: Floor = {
    tiles,
    player: origin,
    rival,
    sector,
    foe: foe.id,
    depth,
    charges: kit === 'shell' ? 3 : 2,
    freeze: 0,
    express,
    steps: express ? expressSteps(g, depth) : (sector === 3 ? 7 : 10) + extraSteps(g),
    loot,
    keys: 0,
    stolen: 0,
    turn: 0,
    memo: 'Tvoje jsou zelené tahy. Oranžový obrys ukazuje příští tah soupeře.',
    path: [origin],
    trail: [rival],
  }
  return { floor, seed }
}
export function crews(g: Game) {
  const p = g.pulse
  if (!p) return []
  return board(p).links.flatMap((link) => {
    if (link.holder !== you || !link.partner || sentiment(g, link.partner) < 0) return []
    const partner = actorOf(g, link.partner)
    const t = siteOf(g, link)
    return [
      {
        id: partner.id,
        site: t.id,
        name: partner.name,
        server: t.name,
        type: t.specialty,
        style: partner.style,
      },
    ]
  })
}
export const fieldModules = {
  echo: 'Echo zachytí vzorek i z balíku, který soupeř otevře vedle parťáka.',
  pulse: 'Pulz napájí články pro parťáka i po odchodu soupeře. V Expresu zůstávají vypnuté.',
  veil: 'Závoj dovolí parťákovi projít i přes zablokovaná pole.',
}
type Escort = {
  id: string
  site: string
  at: number
  order?: number
  path: number[]
  samples: number
  last?: number
  module?: keyof typeof fieldModules
}
// Clear the entry square. Move any useful pickup to a free tile so a key
// or a battery is never hidden under the partner's marker.
function entrance(f: Floor) {
  const at = f.rival === 0 ? 18 : 6
  const empty = f.tiles.findIndex((t, i) => t === 'void' && i !== origin && i !== f.rival)
  if (empty >= 0 && !['wall', 'noise'].includes(f.tiles[at])) f.tiles[empty] = f.tiles[at]
  f.tiles[at] = 'void'
  return at
}
function avoidSelf(g: Game, f: Floor, escort: Escort) {
  if (f.foe === escort.id) f.foe = g.bots.find((b) => b.id !== escort.id && b.id !== g.ally?.botId)!.id
}
export function reach(d: Dive) {
  const e = d.escort
  if (!e || !d.floor.steps || east(d.floor.player)) return []
  return adjacent(e.at).filter((i) => !east(i) && (d.floor.tiles[i] !== 'wall' || e.module === 'veil'))
}
export function direct(g: Game, to: number | null) {
  const d = g.deep?.current,
    e = d?.escort
  if (!d || !e) return 'Na této výpravě jsi sám.'
  if (to === null) delete e.order
  else if (!reach(d).includes(to)) return 'Tam parťák nedosáhne.'
  else e.order = to
  return null
}
// A partner takes one independent step between the player's move and the rival's.
// No cash or inventory changes until extraction.
export function routePartner(g: Game, d: Dive) {
  const e = d.escort
  if (!e) return -1
  const f = d.floor,
    style = actorOf(g, e.id).style
  const paths = reach(d)
  if (e.order !== undefined && paths.includes(e.order)) return e.order
  const score = (n: number) => {
    const tile = f.tiles[n]
    const priority =
      tile === 'cache'
        ? 13
        : tile === 'key'
          ? style === 'Kurýr'
            ? 15
            : 9
          : tile === 'safe' && f.keys
            ? 14
            : tile === 'cell' && !f.express
              ? style === 'Strážce' || f.steps <= 3
                ? 15
                : 7
              : tile === 'cash'
                ? 5
                : 0
    return priority + (e.path.includes(n) ? -9 : 1) + (n % width) - (n === f.player ? 5 : 0)
  }
  return paths.sort((a, b) => score(b) - score(a))[0] ?? -1
}
function salvage(f: Floor, e: Escort) {
  if (e.last === f.depth) return
  e.last = f.depth
  e.samples++
  f.memo += ' Vzorek uložen v nákladu.'
}
function relay(g: Game, f: Floor, e: Escort, to: number) {
  delete e.order
  if (to < 0) return
  e.at = to
  e.path.push(to)
  const t = f.tiles[to]
  if (t === 'key') f.keys++
  else if (t === 'cell' && !f.express && (powered(f) || e.module === 'pulse'))
    f.steps += f.sector === 3 ? 4 : 3
  else if (t === 'safe' && f.keys) {
    f.keys--
    f.loot += value(f, t)
  } else if (t === 'cache' || t === 'cash') f.loot += value(f, t)
  else return
  f.tiles[to] = 'void'
  f.memo += ' ' + actorOf(g, e.id).name + ' bere ' + coordinate(to) + '.'
  if (t === 'cache') salvage(f, e)
}

// Pick one interior point on a shortest safe route. The optional time cost
// still competes with the exit clock, especially in express mode.
function locate(d: Dive) {
  const find = d.recovery
  if (!find || find.packed) return
  delete find.cell
  const f = d.floor
  if (artifacts[find.item].grade + 1 !== f.depth) return
  const queue = [[origin]],
    seen = new Set([origin])
  for (const path of queue) {
    const at = path[path.length - 1]
    if (east(at)) {
      const range = path.slice(2, -1)
      find.cell = range[(find.item + d.seed) % range.length]
      return
    }
    for (const n of adjacent(at)) {
      if (seen.has(n) || f.tiles[n] === 'wall' || f.tiles[n] === 'noise') continue
      seen.add(n)
      queue.push([...path, n])
    }
  }
}

export function dive(g: Game, kit: Kit, site = '') {
  const match = crews(g).find((c) => c.site === site)
  if (site && !match) return 'Spojení s parťákem se změnilo. Vyber znovu.'
  if (!Object.hasOwn(kits, kit)) return 'Neznámá výbava.'
  if (g.deep?.current) return 'Už jsi v Propasti.'
  const s = state(g)
  s.runs++
  s.current = {
    ...generate(g, g.seed ^ Math.imul(s.runs, 0x768347f1), 1, 0, kit),
    unit: 10 + 4 * g.upgrades.decoder,
    kit,
  }
  if (match) {
    const at = entrance(s.current.floor)
    const escort: Escort = { id: match.id, site, at, path: [at], samples: 0 }
    if (g.lab?.installed) escort.module = g.lab.installed
    s.current.escort = escort
    const lead = salvageLead(g, site)
    if (lead?.available) {
      s.current.recovery = { item: lead.item }
      locate(s.current)
    }
    avoidSelf(g, s.current.floor, escort)
    s.current.floor.memo = match.name + ' sbírá po tvém kroku. Pošli ho na velký balík pro vzorek.'
  }
  delete s.result
  log(g, 'info', 'Propast · ' + kits[kit].name + ' vstupuje do servisních pater.')
  return null
}
// Rival plans one move ahead. Players can intercept a package before that move resolves.
export function rivalPlan(g: Game, f: Floor) {
  if (f.freeze || east(f.rival)) return -1
  const b = g.bots.find((b) => b.id === f.foe)!
  const choices = adjacent(f.rival).filter(
    (i) => f.tiles[i] !== 'wall' && i % width >= f.rival % width && !f.trail.includes(i),
  )
  const value = (i: number) => {
    const item = f.tiles[i]
    const worth =
      item === 'cache'
        ? 8
        : item === 'key' || item === 'cell'
          ? 5
          : item === 'cash'
            ? 3
            : item === 'safe'
              ? 4
              : item === 'noise'
                ? -3
                : 0
    return worth + (i % width > f.rival % width ? Math.floor(b.speed / 2) + 1 : 0) + (i === f.player ? -5 : 0)
  }
  return choices.sort((a, b) => value(b) - value(a))[0] ?? -1
}
export function canMove(d: Dive, i: number) {
  const f = d.floor
  if (
    f.steps <= 0 ||
    !Number.isInteger(i) ||
    i < 0 ||
    i >= f.tiles.length ||
    f.tiles[i] === 'wall' ||
    east(f.player)
  )
    return false
  if (distance(f.player, i) === 1) return true
  return (
    d.kit === 'jump' &&
    f.charges > 0 &&
    distance(f.player, i) === 2 &&
    (i % width === f.player % width || Math.floor(i / width) === Math.floor(f.player / width))
  )
}
export const split = (d: Dive) => (d.escort ? Math.floor((d.unit * d.floor.loot) / 4) : 0)
export function prize(d: Dive) {
  return {
    money: d.unit * d.floor.loot - split(d),
    rep: d.floor.loot ? Math.floor(d.floor.loot * 0.6 + d.floor.depth * 4) : 0,
  }
}
function value(f: Floor, t: Tile) {
  const base = t === 'safe' ? (f.sector === 2 ? 10 : 7) : (t === 'cache' ? 4 : 2) * (f.sector === 1 ? 2 : 1)
  return Math.floor((t === 'noise' ? 2 : base * f.depth) * (f.express ? 1.5 : 1))
}
const powered = (f: Floor) => !f.express && !east(f.rival)
export function tileLabel(d: Dive, i: number) {
  const f = d.floor,
    t = f.tiles[i]
  switch (t) {
    case 'wall':
      return 'Blok'
    case 'cash':
    case 'cache':
      return '+' + value(f, t)
    case 'noise':
      return d.kit === 'shell' && f.charges ? '+' + value(f, t) : '−2 tahy'
    case 'cell':
      return !powered(f) ? 'Vyp.' : f.sector === 3 ? '+4 tahy' : '+3 tahy'
    case 'safe':
      return (f.keys ? '' : 'Klíč · ') + '+' + value(f, t)
    case 'key':
      return 'Klíč'
    case 'gate':
      return 'Výstup'
    case 'void':
      return 'Volno'
  }
}
function settle(g: Game, reason: string, won: boolean) {
  const s = g.deep!,
    d = s.current!,
    f = d.floor
  const { money, rep } = won ? prize(d) : { money: 0, rep: 0 }
  const foe = g.bots.find((b) => b.id === f.foe)!
  foe.money += f.stolen * d.unit
  const artifact = won ? bankFind(g) : undefined
  if (won) {
    s.wins++
    s.earned += money
    s.best = Math.max(s.best, money)
    s.deepest = Math.max(s.deepest, f.depth)
    g.money += money
    if (d.escort) {
      const e = d.escort,
        source = g.targets.find((t) => t.id === e.site)!
      const b = actorOf(g, e.id)
      b.money += split(d)
      source.downloads += e.samples
      if (money > 0 || e.samples > 0 || artifact !== undefined) witness(g, e.id, 'dive', source.name)
      reason +=
        ' ' + b.name + ' dostává $' + split(d) + '. ' + source.specialty + ' · vzorky +' + e.samples + '.'
    }
    lawExit(g, f.depth, money)
    g.rep += rep
  } else foe.rep += 10 * f.depth
  if (d.recovery?.packed) {
    const name = artifacts[d.recovery.item].name
    reason +=
      ' ' +
      name +
      (artifact !== undefined
        ? ' · nový kus ve sbírce.'
        : won
          ? ' · už máš ve sbírce.'
          : ' zůstává v Propasti.')
  }
  s.result = { reason, won, depth: f.depth, money, rep, ...(artifact !== undefined ? { artifact } : {}) }
  delete s.current
  log(
    g,
    won ? 'success' : 'warning',
    'Propast · ' + reason + (won ? ' +$' + money + ' · +' + rep + ' REP.' : ' Náklad ztracen.'),
  )
}
export function walk(g: Game, i: number, hold = false) {
  const d = g.deep?.current
  if (!d || !canMove(d, i)) return 'Tudy teď nemůžeš.'
  const f = d.floor
  if (hold && (d.kit !== 'hold' || f.freeze > 0 || f.charges < 1 || east(f.rival)))
    return 'Brzdu nelze použít.'
  const partner = routePartner(g, d)
  if (distance(f.player, i) === 2) f.charges--
  if (hold) {
    f.charges--
    f.freeze = 2
  }
  const next = rivalPlan(g, f),
    t = f.tiles[i]
  const before = f.loot
  f.steps--
  f.turn++
  f.player = i
  f.path.push(i)
  if (t === 'key') f.keys++
  if (t === 'cell' && powered(f)) f.steps += f.sector === 3 ? 4 : 3
  if (t === 'cache' || t === 'cash') f.loot += value(f, t)
  if (t === 'safe' && f.keys) {
    f.keys--
    f.loot += value(f, t)
  }
  if (t === 'noise') {
    if (d.kit === 'shell' && f.charges) {
      f.loot += value(f, t)
      f.charges--
    } else f.steps -= 2
  }
  if (t !== 'gate' && (t !== 'safe' || f.loot > before)) f.tiles[i] = 'void'
  f.memo =
    f.loot > before
      ? 'Náklad +' + (f.loot - before) + ' dílů.'
      : t === 'key'
        ? 'Máš klíč do sejfu.'
        : t === 'safe'
          ? 'Sejf zůstává zavřený. Potřebuješ klíč.'
          : t === 'cell'
            ? powered(f)
              ? 'Článek doplnil tahy.'
              : 'Článek je vybitý.'
            : t === 'noise'
              ? 'Porucha tě stála dva tahy navíc.'
              : ''
  if (d.escort) relay(g, f, d.escort, partner)
  if (f.freeze) f.freeze--
  if (next !== -1) {
    f.rival = next
    f.trail.push(next)
    const hit = f.tiles[next]
    if (hit === 'gate') {
      f.steps = Math.min(f.steps, 3)
      f.memo += ' Soupeř odešel. Na únik máš nejvýš tři tahy.'
    } else if (hit !== 'noise' && hit !== 'void') {
      if (hit === 'cache' && d.escort?.module === 'echo' && distance(next, d.escort.at) === 1)
        salvage(f, d.escort)
      f.stolen += hit === 'cache' ? 4 : 2
      f.tiles[next] = 'void'
      f.memo += ' Soupeř sebral obsah pole ' + coordinate(next) + '.'
    } else if (next === i) f.memo += ' Předběhl jsi soupeře.'
  }
  if (f.steps <= 0 && !east(i)) {
    f.steps = 0
    if (f.express || d.rescued || !entryCount(g)) settle(g, 'Výstup se uzavřel.', false)
  }
  return null
}
// The preview is a pure projection from this run's private seed. Scouting
// cannot reroll the next board or alter the city's random stream.
export function scout(g: Game) {
  const d = g.deep?.current
  if (!d || !east(d.floor.player) || d.floor.depth >= floorCap) return null
  const f = d.floor
  const next = generate(g, d.seed, f.depth + 1, f.loot, d.kit, f.sector).floor
  if (d.escort) avoidSelf(g, next, d.escort)
  const exits = next.tiles.flatMap((t, i) => (t === 'gate' ? [coordinate(i)] : []))
  return {
    sector: next.sector,
    exits,
    foe: next.foe,
    steps: next.steps,
    express: expressSteps(g, next.depth),
  }
}
export function leave(g: Game, choice: 'cash' | 'lower' | 'express' | 'quit') {
  const d = g.deep?.current
  if (!d) return 'Nejsi v Propasti.'
  const f = d.floor
  if (choice === 'quit' && !east(f.player)) {
    settle(g, 'Přenos ukončen.', false)
    return null
  }
  if (!east(f.player)) return 'Nejdřív se dostaň k výstupu.'
  if (choice === 'cash') {
    settle(g, 'Náklad vyzvednut.', true)
    return null
  }
  if ((choice !== 'lower' && choice !== 'express') || f.depth >= floorCap) return 'Hlouběji už cesta nevede.'
  g.bots.find((b) => b.id === f.foe)!.money += f.stolen * d.unit
  Object.assign(d, generate(g, d.seed, f.depth + 1, f.loot, d.kit, f.sector, choice === 'express'))
  if (d.escort) {
    const e = d.escort
    e.at = entrance(d.floor)
    e.path = [e.at]
    delete e.order
    locate(d)
    avoidSelf(g, d.floor, e)
  }
  return null
}
export function coordinate(i: number) {
  return String.fromCharCode(65 + (i % width)) + (1 + Math.floor(i / width))
}

export function rescue(g: Game) {
  const s = g.deep,
    d = s?.current
  if (!s || !d || d.rescued || d.floor.express || d.floor.steps || east(d.floor.player) || s.tokens < 1)
    return 'Záchranný signál není k dispozici.'
  s.tokens--
  d.rescued = true
  d.floor.steps = 4
  d.floor.memo = 'Signál otevřel cestu na čtyři další tahy.'
  return null
}
