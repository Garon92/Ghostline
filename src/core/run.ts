// A ride needs the whole game, also when nobody has loaded it through index.ts.
import './powers.ts'
import './rules.ts'
import './fuse.ts'
import { minutes, newDive, spare, stake } from './dive.ts'
import type { Setup } from './dive.ts'
import { KEYS, PARTS, arena, depth, encounter, guards, network, place } from './net.ts'
import { CARDS, MODS, RULES, TUNE } from './registry.ts'
import { between, fork, next, pick, roll, sample, shuffle, weighted } from './rng.ts'
import type { Rng } from './rng.ts'
import { SCRIPTS } from './scripts.ts'
import { BETS, betState } from './bets.ts'
import { RECIPES, halves, misfit, pairOf, weld } from './fuse.ts'
import { starters } from './cards.ts'
import { eliteByStyle } from './ice.ts'
import { companion } from './mods.ts'
import type { Bet, Card, Dive, GoalKind, Rarity, Who } from './types.ts'
import { districts, lineOf, zoneOf } from '../world/districts.ts'
import { guests } from '../world/guests.ts'
import { hackers } from '../world/hackers.ts'
import { letterBy, letters } from '../world/letters.ts'
import { sites } from '../world/sites.ts'

export type StationKind = 'server' | 'elita' | 'vysilani' | 'trh' | 'utociste' | 'nalez' | 'depo' | 'boss'
export interface Station {
  id: number
  col: number
  lane: number
  k: StationKind
  next: number[]
  /** District id. */
  d: string
  /** Address within the district. */
  site: number
  goal?: GoalKind
  hacker?: string
  boss?: string
  /** Who waits to be brought out, empty for somebody without a name. */
  guest?: string
  bet?: Bet
}
export type Stage = 'dar' | 'mapa' | 'ponor' | 'odmena' | 'trh' | 'utociste' | 'vysilani' | 'nalez' | 'depo' | 'konec'
export interface Reward {
  money: number
  memories: number
  /** One program out of these. */
  cards?: Card[]
  mods: string[]
  /** Only one of the modules can be taken. */
  one?: boolean
  scripts: string[]
  boss?: boolean
  hacker?: string
  /** Minutes saved by leaving before the red line. */
  minutes?: number
  /** How many times the programs were exchanged for other ones. */
  rolls?: number
  /** The programs come from the better shelf and are at least this rare. */
  better?: boolean
  rare?: Rarity
  /** The bet of the dive and whether it paid. */
  bet?: { k: string; n: number; pay: string; won: boolean; full?: boolean }
  /** Who got on the train here. */
  guest?: string
  /** The tools of a fallen hacker: one program can be upgraded. */
  up?: boolean
  /** How much of the trace the fallen hacker has covered, and what the rest of the help was sold for. */
  swept?: number
  sold?: number
}
export interface Shop {
  cards: { c: Card; price: number; sale?: boolean; sold?: boolean }[]
  mods: { k: string; price: number; sold?: boolean }[]
  scripts: { k: string; price: number; sold?: boolean }[]
  remove: number
  removed?: boolean
  /** How many times the goods were changed. */
  turns?: number
  ally?: { name: string; price: number }
}
export interface Pick {
  act: 'vylepsit' | 'smazat' | 'kopie' | 'karta'
  n: number
  cards?: Card[]
}
export interface Letterbox {
  id: string
  step: 0 | 1 | 2
  a?: number
  b?: number
}
export type Got = { k: 'karta' | 'modul' | 'skript' | 'smazano' | 'vylepseno'; id: string; up?: number }

/** One stop of the whole ride, for the ticket at the end of it. */
export interface Past {
  act: number
  k: Station['k']
  d: string
  goal?: GoalKind
  /** Who guarded it. */
  who?: string
  /** The trace when the train left. */
  stopa: number
}

export interface Run {
  v: 1
  seed: number
  who: Who
  hard: number
  daily?: string
  act: number
  map: Station[]
  at: number
  path: number[]
  /** Every stop so far. Rides started in older versions do not have it. */
  tale?: Past[]
  stage: Stage
  stopa: number
  money: number
  memories: number
  deck: Card[]
  mods: string[]
  mem: Record<string, number>
  scripts: string[]
  ally?: string
  /** Votes for Memory, Shelter and Market. */
  law: [number, number, number]
  uid: number
  dive?: Dive
  reward?: Reward
  shop?: Shop
  letter?: Letterbox
  gifts?: string[]
  /** What the conductor said before the departure. */
  hello?: string[]
  finds?: string[]
  rested?: string[]
  /** The depot: a rumour on its wall, the program which left the press and how many times it still starts. */
  press?: { hint: string; made?: string; left: number; paid?: boolean }
  picks: Pick[]
  got: Got[]
  /** Content which this player has not unlocked yet. */
  locked: string[]
  lit: string[]
  nemesis?: string
  /** People who already stand on the platform, and those who got on during this ride. */
  saved: string[]
  aboard: string[]
  /** What they lent for the ride. */
  tokens: string[]
  /** Saved minutes. They buy small breaches of the timetable. */
  min: number
  /** Pairs which left the press during this ride. */
  welded: string[]
  /** Recipes the player already knows. */
  known: string[]
  contacts: string[]
  recent: string[]
  removals: number
  pity: number
  scriptPity: number
  stats: {
    stations: number
    dives: number
    kills: number
    elites: string[]
    bosses: string[]
    escapes: number
    letters: [string, number, number][]
    districts: string[]
    earned: number
    trace: number
    turns: number
    programs: number
    clean: number
    bets: number
    /** People brought out, also those without a name. */
    guests: number
    minutes: number
    /** The fewest turns a finished dive took. */
    fast: number
  }
  won?: boolean
  killer?: string
  finale?: boolean
  /** Somebody who has never been here. The night opens with a dive and only then somebody asks for a ticket. */
  first?: boolean
  /** How the player arrived behind the last lamp. Riding on can never spoil it. */
  home?: { stopa: number; money: number; deck: number }
}

export const COLS = 7
/** Which stop of its own line it is, when the ride has seen that many of them. */
export const inLine = (act: number, stations: number) => Math.max(1, stations - (act - 1) * (COLS + 1))
const LANES = 4

// ---------------------------------------------------------------- map

/** A few walks through four lanes. They share stations and never cross each other. */
export function chart(run: Run): Station[] {
  const r = fork(run.seed, 'mapa' + run.act)
  const cells = new Map<string, Set<number>>()
  const at = (c: number, l: number) => {
    const k = c + ':' + l
    if (!cells.has(k)) cells.set(k, new Set())
    return cells.get(k)!
  }
  const starts = shuffle(r, [0, 1, 2, 3])
  for (let w = 0; w < 5; w++) {
    let l = starts[w % LANES]
    at(1, l)
    for (let c = 1; c < COLS; c++) {
      const options = [l - 1, l, l + 1].filter((n) => {
        if (n < 0 || n >= LANES) return false
        if (n > l && at2(cells, c, n)?.has(l)) return false
        if (n < l && at2(cells, c, n)?.has(l)) return false
        return true
      })
      const n = pick(r, options)
      at(c, l).add(n)
      at(c + 1, n)
      l = n
    }
  }
  const list: Station[] = []
  const ids = new Map<string, number>()
  for (let c = 1; c <= COLS; c++)
    for (let l = 0; l < LANES; l++)
      if (cells.has(c + ':' + l)) {
        ids.set(c + ':' + l, list.length)
        list.push({ id: list.length, col: c, lane: l, k: 'server', next: [], d: '', site: 0 })
      }
  const boss = list.length
  for (const s of list) {
    if (s.col === COLS) s.next = [boss]
    else s.next = [...cells.get(s.col + ':' + s.lane)!].sort().map((l) => ids.get(s.col + 1 + ':' + l)!)
  }
  // Once in a thousand lines the dice leave no place for something every line has to offer. They are thrown again.
  for (let i = 0; ; i++) {
    const line = list.map((s) => ({ ...s, next: s.next.slice() }))
    kinds(r, line)
    line.push({ id: boss, col: COLS + 1, lane: 1.5, k: 'boss', next: [], d: lineOf(run.act).end, site: 15 })
    fill(run, r, line)
    if (i > 30 || kept(line)) return line
  }
}
/** A call and a passenger somewhere on the line, a market and a hacker on the way from every start. */
function kept(list: Station[]) {
  const reach = (s: Station, k: StationKind): boolean => s.k === k || s.next.some((n) => reach(list[n], k))
  return (
    list.some((s) => s.k === 'vysilani') &&
    list.some((s) => s.goal === 'pasazer') &&
    list.filter((s) => s.col === 1).every((s) => reach(s, 'trh') && reach(s, 'elita'))
  )
}
const at2 = (m: Map<string, Set<number>>, c: number, l: number) => m.get(c + ':' + l)

const isDive = (k: StationKind) => k === 'server' || k === 'elita'
/** Columns 2 and 3 share one rest, and so do 5 and 6. Whichever way the ride goes, one of the two is a dive. */
const twin = (col: number) => (col === 2 || col === 5 ? 1 : col === 3 || col === 6 ? -1 : 0)
function kinds(r: Rng, list: Station[]) {
  const before = (s: Station) => list.filter((x) => x.next.includes(s.id))
  const mates = (s: Station) => (twin(s.col) > 0 ? s.next.map((n) => list[n]) : twin(s.col) < 0 ? before(s) : [])
  const roomy = (s: Station) => mates(s).every((x) => isDive(x.k))
  // Half way there is always a choice between a find and a depot.
  const half = list.filter((s) => s.col === 4).length
  const middle = shuffle(r, Array.from({ length: half }, (_, i): StationKind => (i % 2 ? 'nalez' : 'depo')))
  for (const s of list) {
    if (s.col === 1) s.k = 'server'
    else if (s.col === 4) s.k = middle.pop()!
    else if (s.col === COLS) s.k = 'utociste'
    else {
      const past = before(s)
      const taken = new Set(past.map((x) => x.k))
      const peers = new Set(past.flatMap((x) => x.next.map((n) => list[n].k)))
      const rest = twin(s.col) > 0 || roomy(s) ? 1 : 0
      const odds: [StationKind, number][] = [
        ['server', 34],
        ['elita', s.col < 3 || taken.has('elita') ? 0 : 17],
        ['vysilani', rest * (peers.has('vysilani') ? 10 : 26)],
        ['trh', rest * (peers.has('trh') ? 0 : 16)],
        ['utociste', rest * (s.col < 3 || s.col === COLS - 1 ? 0 : 10)],
        ['depo', rest * (s.col === 3 || s.col === 5 ? 0 : 6)],
      ]
      s.k = weighted(r, odds)
    }
  }
  // Every line offers at least one hacker, one market and one call.
  const need = (k: StationKind, ok: (s: Station) => boolean) => {
    if (list.some((s) => s.k === k)) return
    const spots = list.filter((s) => s.k === 'server' && ok(s) && (isDive(k) || roomy(s)))
    const other = list.filter((s) => (s.k === 'utociste' || s.k === 'depo') && ok(s))
    if (spots.length || other.length) pick(r, spots.length ? spots : other).k = k
  }
  need('elita', (s) => s.col === 3 || s.col === 5 || s.col === 6)
  need('trh', (s) => twin(s.col) !== 0)
  need('vysilani', (s) => twin(s.col) !== 0)
  // And whichever way the ride starts, a market and a hacker can still be reached.
  const ahead = (s: Station): Station[] => s.next.flatMap((n) => (list[n] ? [list[n], ...ahead(list[n])] : []))
  for (const k of ['trh', 'elita'] as const)
    for (const s of list.filter((x) => x.col === 1)) {
      const way = ahead(s)
      if (way.some((x) => x.k === k)) continue
      // The last call and the last market of the line stay where they are.
      const spare = (x: Station) => (x.k !== 'vysilani' && x.k !== 'trh') || list.some((y) => y !== x && y.k === x.k)
      const late = way.filter((x) => x.col > (k === 'trh' ? 1 : 2) && twin(x.col) !== 0 && spare(x))
      const spots = [
        late.filter((x) => (k === 'elita' ? x.k === 'server' : x.k === 'vysilani' || x.k === 'utociste' || x.k === 'depo')),
        late.filter((x) => (k === 'elita' ? !isDive(x.k) : x.k === 'server' && roomy(x))),
      ].find((x) => x.length)
      if (spots) pick(r, spots).k = k
    }
}

const powers: [number, number][] = [
  [1, 3],
  [4, 5],
  [6, 8],
]
/** What the bets pay. A dive is the only place where the player can win something on top. */
const prizes = (act: number): [string, number][] => [
  ['kc' + [32, 42, 54][act - 1], 22],
  ['up1', 16],
  ['mem2', 16],
  ['s-' + [7, 8, 9][act - 1], 14],
  ['min3', 12],
  ['x1', 12],
  ['del1', 8],
]
const goals: [GoalKind, number][] = [
  ['jadro', 28],
  ['klice', 20],
  ['vymaz', 18],
  ['prenos', 15],
  ['posel', 19],
]
/** A hacker always stands beside something worth guarding. */
const duels: [GoalKind, number][] = [
  ['jadro', 46],
  ['klice', 20],
  ['vymaz', 17],
  ['prenos', 17],
]
/** Names which have a role of their own in the story. */
export const cast = ['Koi', 'Panther', 'Echo', 'Regent', 'Nyx', 'Rook']
function fill(run: Run, r: Rng, list: Station[]) {
  const act = zoneOf(run.act)
  const past = run.act > 3
  const end = lineOf(run.act).end
  const zone = districts.filter((d) => past || d.act === act)
  const open = zone.filter((d) => d.id !== end)
  let bag: string[] = []
  const draw = (col: number) => {
    const used = new Set(list.filter((s) => s.col === col).map((s) => s.d))
    if (!bag.some((id) => !used.has(id))) bag = bag.concat(shuffle(r, open.map((d) => d.id)))
    const at = bag.findIndex((id) => !used.has(id))
    return bag.splice(at, 1)[0]
  }
  const told = new Set(run.stats.letters.map((x) => x[0]))
  const calls = shuffle(r, letters.map((l) => l.id).filter((id) => zone.some((d) => d.id === id) && !told.has(id)))
  const team = shuffle(
    r,
    hackers.filter(
      (h) =>
        (past || (h.power >= powers[act - 1][0] && h.power <= powers[act - 1][1])) &&
        !cast.includes(h.name) &&
        !run.stats.elites.includes(h.name),
    ),
  )
  const styles = new Set<string>()
  const doors = shuffle(r, ['jadro', 'klice', 'vymaz', act === 1 ? 'prenos' : 'posel'] as GoalKind[])
  for (const s of list) {
    s.site = roll(r, 16)
    if (s.k === 'boss') {
      s.boss = past
        ? pick(r, ['regent', 'nyx', 'rook', 'vypravci', ...(run.who === 'panther' ? [] : ['panther'])])
        : act === 1
          ? run.who === 'panther' || next(r) < 0.5
            ? 'regent'
            : 'panther'
          : act === 2
            ? pick(r, ['nyx', 'rook'])
            : 'vypravci'
      continue
    }
    s.d = s.k === 'vysilani' && calls.length ? calls.pop()! : draw(s.col)
    if (s.k === 'server')
      // Every way into the line asks for something else. Only the very first one ever is always the simplest.
      s.goal = s.col > 1 ? weighted(r, goals) : run.first && run.act === 1 ? 'jadro' : doors.pop()
    if (s.k === 'elita') {
      const h = team.find((x) => !styles.has(x.style)) ?? team[0]
      team.splice(team.indexOf(h), 1)
      styles.add(h.style)
      s.hacker = h.name
      s.goal = weighted(r, duels)
    }
  }
  // One person per line waits to be brought out. The first line shows them early.
  const flooded = (s: Station) => districts.find((d) => d.id === s.d)?.rule === 'voda'
  const dry = list.filter((s) => (s.k === 'server' || s.k === 'vysilani') && s.col > 1 && !flooded(s))
  const servers = dry.filter((s) => s.k === 'server')
  const spots = servers.length ? servers : dry
  const early = act === 1 ? spots.filter((s) => s.col < 4) : []
  const there = early.length ? early : spots
  if (there.length) {
    const s = pick(r, there)
    s.k = 'server'
    const waiting = guests.filter((g) => (past || g.act === act) && !run.saved.includes(g.id) && !run.aboard.includes(g.id))
    s.goal = 'pasazer'
    s.guest = waiting.length ? waiting[0].id : ''
  }
  for (const s of list)
    if (s.k === 'server' || s.k === 'elita') {
      const fits = Object.keys(BETS).filter((k) => BETS[k].fits?.(s.goal!) ?? true)
      const k = pick(r, fits)
      s.bet = { k, n: BETS[k].n[act - 1], pay: weighted(r, prizes(act)) }
    }
  // Whoever stopped the last ride waits on this one.
  const foe = hackers.find((h) => h.name === run.nemesis && !run.stats.elites.includes(h.name))
  if (foe && foe.power >= powers[act - 1][0] && foe.power <= powers[act - 1][1] && !list.some((s) => s.hacker === foe.name)) {
    const spot = list.find((s) => s.k === 'elita')
    if (spot) spot.hacker = foe.name
  }
}

// ---------------------------------------------------------------- setup

export interface Start {
  seed: number
  who: Who
  hard?: number
  daily?: string
  locked?: string[]
  lit?: string[]
  /** Number of lights, which decides the shared gifts. */
  lights?: number
  nemesis?: string
  contacts?: string[]
  saved?: string[]
  tokens?: string[]
  known?: string[]
  /** The very first ride of this player. */
  first?: boolean
}
export function newRun(o: Start): Run {
  const hard = o.hard ?? 0
  const run: Run = {
    v: 1,
    seed: o.seed >>> 0,
    who: o.who,
    hard,
    daily: o.daily,
    act: 1,
    map: [],
    at: -1,
    path: [],
    stage: 'dar',
    stopa: 0,
    money: 60,
    memories: 0,
    deck: [],
    mods: [Object.keys(MODS).find((k) => MODS[k].rare === 'start' && MODS[k].who === o.who)!],
    mem: {},
    scripts: [],
    law: [0, 0, 0],
    uid: 0,
    picks: [],
    got: [],
    locked: o.locked ?? [],
    lit: o.lit ?? [],
    nemesis: o.nemesis,
    saved: o.saved ?? [],
    aboard: [],
    tokens: o.tokens ?? [],
    min: 2,
    welded: [],
    known: o.known ?? [],
    contacts: o.contacts ?? [],
    first: o.first,
    recent: [],
    removals: 0,
    pity: 0,
    scriptPity: 0,
    stats: {
      stations: 0,
      dives: 0,
      kills: 0,
      elites: [],
      bosses: [],
      escapes: 0,
      letters: [],
      districts: [],
      earned: 0,
      trace: 0,
      turns: 0,
      programs: 0,
      clean: 0,
      bets: 0,
      guests: 0,
      minutes: 0,
      fast: 0,
    },
  }
  run.mods.push(...run.tokens)
  for (const k of starters[o.who]) add(run, k)
  if (hard >= 9) add(run, 'dluh')
  run.map = chart(run)
  const r = fork(run.seed, 'dar')
  const lights = o.lights ?? 0
  if (lights >= 4) run.scripts.push(someScript(r))
  if (lights >= 8) run.money += 30
  if (lights >= 18) for (const k of ['step', 'kryt']) run.deck.find((c) => c.k === k)!.up = 1
  if (lights >= 24) run.mods.push(someMod(run, r, 1)!)
  const gifts: string[] = []
  const present = (list: string[]) => gifts.push(pick(r, list.filter((x) => !gifts.some((g) => outdoes(x, g) || outdoes(g, x)))))
  present(['x2', 'kc60', 'up1', 'pick1 x1'])
  present(['del1', 'pick2', 'm1', 'up1 up1', 'dup1'])
  present(['swap', 'c3 j:dluh', 'm2 s+14', 'kc130 s+18', 'del1 del1 s+8', 'c3 c3 s+20'])
  if (lights >= 13) present(['m1 x1', 'pick2 kc30', 'del1 kc25', 'up1 up1 kc20'])
  run.gifts = gifts
  return run
}
/** The first gift holds everything the second one does and asks for nothing. Such a pair is no choice. */
function outdoes(a: string, b: string) {
  if (/s\+|j:/.test(a)) return false
  const rest = a.split(' ')
  return b.split(' ').every((x) => {
    const i = rest.indexOf(x)
    if (i < 0) return false
    rest.splice(i, 1)
    return true
  })
}
function add(run: Run, k: string, up = 0): Card {
  const c = { id: ++run.uid, k, up }
  run.deck.push(c)
  return c
}
export const slots = (run: Run) => 3 + (run.mods.includes('kapsa') ? 2 : 0)
/** Seeded by the place, so a reload never changes what waits there. */
const here = (run: Run, label: string) => fork(run.seed, label + run.act + ':' + run.at)

// ---------------------------------------------------------------- pools

const allowed = (run: Run, k: string) => !run.locked.includes(k)
export function cardPool(run: Run, rare: Rarity): string[] {
  return Object.keys(CARDS).filter((k) => {
    const c = CARDS[k]
    return c.rare === rare && c.type !== 'smeti' && (c.who === run.who || c.who === '*') && allowed(run, k)
  })
}
function rarity(run: Run, r: Rng, better = false): Rarity {
  const x = next(r) * 100
  const rare = (better ? 9 : 2.5) + run.pity
  if (x < rare) {
    run.pity = 0
    return 3
  }
  run.pity = Math.min(14, run.pity + 0.5)
  return x < rare + (better ? 46 : 34) ? 2 : 1
}
export function offer(run: Run, r: Rng, n: number, better = false, min: Rarity = 1, not: Card[] = []): Card[] {
  const out: Card[] = []
  const left = (rare: Rarity) => cardPool(run, rare).filter((k) => ![...out, ...not].some((c) => c.k === k))
  while (out.length < n) {
    let rare = Math.max(min, min === 3 ? 3 : rarity(run, r, better)) as Rarity
    let pool = left(rare)
    // While the city is dark some shelves are nearly empty, the next best then fills the offer.
    for (const other of [2, 1, 3] as Rarity[]) if (!pool.length) pool = left((rare = other))
    if (!pool.length) break
    // Programs of the character come up more often than the shared ones.
    const own = pool.filter((k) => CARDS[k].who === run.who)
    const k = pick(r, own.length && next(r) < 0.72 ? own : pool)
    const up = rare < 3 && next(r) < TUNE.ups[zoneOf(run.act) - 1] ? 1 : 0
    out.push({ id: ++run.uid, k, up })
  }
  return out
}
export function modPool(run: Run, rare: 1 | 2 | 3 | 'boss'): string[] {
  return Object.keys(MODS).filter((k) => {
    const m = MODS[k]
    return m.rare === rare && !run.mods.includes(k) && (!m.who || m.who === run.who) && m.not !== run.who && allowed(run, k)
  })
}
function someMod(run: Run, r: Rng, rare?: 1 | 2 | 3, not: string[] = []): string | null {
  const want = rare ?? weighted(r, [[1, 52], [2, 34], [3, 14]] as [1 | 2 | 3, number][])
  for (const x of [want, 2, 1, 3] as (1 | 2 | 3)[]) {
    const pool = modPool(run, x).filter((k) => !not.includes(k))
    if (pool.length) return pick(r, pool)
  }
  return null
}
const someScript = (r: Rng) => pick(r, Object.keys(SCRIPTS))

// ---------------------------------------------------------------- gains

export function giveMod(run: Run, k: string) {
  if (run.mods.includes(k)) return
  run.mods.push(k)
  run.got.push({ k: 'modul', id: k })
  const r = fork(run.seed, 'modul' + k)
  if (k === 'kapsa') giveScript(run, someScript(r))
  if (k === 'kleste') run.picks.push({ act: 'smazat', n: 3 })
  if (k === 'kufr') {
    run.money += 90
    for (const c of offer(run, r, 2, true, 3)) giveCard(run, c)
  }
  if (k === 'strojovna') for (const c of run.deck) if (c.k === 'step' || c.k === 'kryt') c.up = 1
  if (k === 'jizdenka') run.mem.jizdenka = 3
}
export function giveCard(run: Run, c: Card) {
  run.deck.push({ id: c.id, k: c.k, up: c.up })
  run.got.push({ k: 'karta', id: c.k, up: c.up })
}
export function giveScript(run: Run, k: string): boolean {
  if (run.scripts.length >= slots(run)) return false
  run.scripts.push(k)
  run.got.push({ k: 'skript', id: k })
  return true
}
function pay(run: Run, n: number) {
  run.money = Math.max(0, run.money + n)
  if (n > 0) run.stats.earned += n
}
/** What has nothing to wash off is sold, so a clean player never gets an empty hand. */
export function trace(run: Run, n: number) {
  if (n < 0) pay(run, spare(run.stopa, -n))
  run.stopa = Math.min(99, Math.max(0, run.stopa + n))
}

export const upgradable = (run: Run): Card[] => run.deck.filter((c) => !c.up && CARDS[c.k].type !== 'smeti')
/** Can this offer be afforded, and is there anything to use it on. */
export function able(run: Run, code: string): boolean {
  const cost = /kc-(\d+)/.exec(code)
  if (cost && run.money < Number(cost[1])) return false
  if (code.includes('del1') && run.deck.length < 6) return false
  if (code.includes('up1') && !upgradable(run).length) return false
  return true
}
/** A choice with nothing to choose from is void. */
function skim(run: Run) {
  const empty = (p: Pick) =>
    p.act === 'karta' ? !p.cards?.length : p.act === 'vylepsit' ? !upgradable(run).length : p.act === 'smazat' ? run.deck.length < 6 : !run.deck.length
  while (run.picks.length && empty(run.picks[0])) run.picks.shift()
}
/** Runs a short effect code. The letters, the gifts and the finds share it. */
export function effect(run: Run, code: string, r: Rng) {
  // Two programs in one gift are never the same.
  const given: Card[] = []
  for (const t of code.split(' ')) {
    let m: RegExpExecArray | null
    if ((m = /^mem(\d+)$/.exec(t))) run.memories += Number(m[1])
    else if ((m = /^min(\d+)$/.exec(t))) run.min += Number(m[1])
    else if ((m = /^s([+-]\d+)$/.exec(t))) trace(run, Number(m[1]))
    else if ((m = /^kc(-?\d+)$/.exec(t))) pay(run, Number(m[1]))
    else if (t === 'up1') run.picks.push({ act: 'vylepsit', n: 1 })
    else if (t === 'del1') run.picks.push({ act: 'smazat', n: 1 })
    else if (t === 'dup1') run.picks.push({ act: 'kopie', n: 1 })
    else if ((m = /^pick(\d)$/.exec(t))) {
      const min = Number(m[1]) as Rarity
      run.picks.push({ act: 'karta', n: 1, cards: offer(run, r, 3, false, min) })
    } else if ((m = /^c(\d)$/.exec(t))) {
      given.push(...offer(run, r, 1, false, Number(m[1]) as Rarity, given))
      giveCard(run, given[given.length - 1])
    } else if ((m = /^m:(.+)$/.exec(t))) giveMod(run, m[1])
    else if ((m = /^m(\d)$/.exec(t))) {
      const k = someMod(run, r, Number(m[1]) as 1 | 2 | 3)
      if (k) giveMod(run, k)
    } else if ((m = /^x(\d)$/.exec(t))) {
      for (let i = 0; i < Number(m[1]); i++) if (!giveScript(run, someScript(r))) pay(run, 12)
    } else if ((m = /^j:(.+)$/.exec(t))) giveCard(run, { id: ++run.uid, k: m[1], up: 0 })
    else if (t === 'swap') {
      run.mods.shift()
      const pool = modPool(run, 'boss').filter((k) => k !== 'kleste')
      giveMod(run, pick(r, pool))
    }
  }
  skim(run)
}
const plural = (n: number, a: string, b: string, c: string) => (n === 1 ? a : n > 1 && n < 5 ? b : c)
/** The same code in words. Nothing about a choice is hidden. With the trace known also what a part of it would be sold for. */
export function describe(code: string, stopa?: number): string {
  const out: string[] = []
  const tokens = code.split(' ')
  const ups = tokens.filter((t) => t === 'up1').length
  const dels = tokens.filter((t) => t === 'del1').length
  const rares = tokens.filter((t) => t === 'c3').length
  for (const t of new Set(tokens)) {
    let m: RegExpExecArray | null
    if ((m = /^mem(\d+)$/.exec(t))) out.push(`+${m[1]} ${plural(Number(m[1]), 'vzpomínka', 'vzpomínky', 'vzpomínek')}`)
    else if ((m = /^min(\d+)$/.exec(t))) out.push(`+${m[1]} ${plural(Number(m[1]), 'minuta', 'minuty', 'minut')}`)
    else if ((m = /^s([+-])(\d+)$/.exec(t))) out.push(`${m[1] === '-' ? '−' : '+'}${m[2]} % stopy${m[1] === '-' && stopa !== undefined && spare(stopa, Number(m[2])) ? ` (za přebytek ${spare(stopa, Number(m[2]))} $)` : ''}`)
    else if ((m = /^kc(-?)(\d+)$/.exec(t))) out.push(`${m[1] ? '−' : '+'}${m[2]} $`)
    else if (t === 'up1') out.push(ups > 1 ? `vylepši ${ups} programy` : 'vylepši program')
    else if (t === 'del1') out.push(dels > 1 ? `smaž ${dels} programy` : 'smaž program')
    else if (t === 'dup1') out.push('zkopíruj program')
    else if (t === 'pick1') out.push('vyber 1 ze 3 programů')
    else if (t === 'pick2') out.push('vyber 1 ze 3 lepších programů')
    else if (t === 'pick3') out.push('vyber 1 ze 3 vzácných programů')
    else if (t === 'c3') out.push(rares > 1 ? `${rares} náhodné vzácné programy` : 'náhodný vzácný program')
    else if (/^c\d$/.test(t)) out.push('náhodný program')
    else if ((m = /^m:(.+)$/.exec(t))) out.push('modul ' + MODS[m[1]].name)
    else if (t === 'm1') out.push('náhodný modul')
    else if (t === 'm2') out.push('lepší náhodný modul')
    else if (t === 'm3') out.push('vzácný modul')
    else if ((m = /^x(\d)$/.exec(t))) out.push(`${m[1]} ${plural(Number(m[1]), 'skript', 'skripty', 'skriptů')}`)
    else if ((m = /^j:(.+)$/.exec(t))) out.push(`do balíčku ${CARDS[m[1]].name}`)
    else if (t === 'swap') out.push('vyměň svůj první modul za náhodný modul z konečné')
  }
  const text = out.join(', ').replace(/ (?=[%$])/g, '\u00a0')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// ---------------------------------------------------------------- law

/** The night takes a side once it hears enough answers. */
export const lawLevel = (run: Run, side: 0 | 1 | 2) => (run.law[side] >= 4 ? 2 : run.law[side] >= 2 ? 1 : 0)
export const laws = [
  ['Po ponoru máš na výběr o 1 program víc.', 'A hackeři i bossové ti nechají o 1 vzpomínku víc.'],
  ['V útočišti klesne stopa o 6 % navíc.', 'A každý ponor začínáš s 5 krytí.'],
  ['Na trhu platíš o 15 % míň.', 'A za každý splněný ponor +10 $.'],
] as const

// ---------------------------------------------------------------- moving on

export const station = (run: Run): Station | undefined => run.map[run.at]
export function ways(run: Run): number[] {
  if (run.stage !== 'mapa' || run.picks.length) return []
  if (run.at < 0) return run.map.filter((s) => s.col === 1).map((s) => s.id)
  const s = run.map[run.at]
  if (run.mem.jizdenka) return run.map.filter((x) => x.col === s.col + 1).map((x) => x.id)
  return s.next
}
/** What a breach of the timetable costs, in minutes. */
export const COST = { prestup: 2, vymena: 1, zbozi: 1, oboji: 2, lis: 2 }
function spend(run: Run, n: number): string | null {
  if (run.min < n) return 'Na to nemáš dost minut.'
  run.min -= n
  return null
}
/** Stations off the track. A few minutes are enough to run across. */
export function leaps(run: Run): number[] {
  if (run.stage !== 'mapa' || run.picks.length || run.at < 0 || run.min < COST.prestup) return []
  const col = run.map[run.at].col
  const near = ways(run)
  return run.map.filter((s) => s.col === col + 1 && !near.includes(s.id)).map((s) => s.id)
}
export function travel(run: Run, id: number): string | null {
  const from = run.map[run.at]
  if (leaps(run).includes(id)) spend(run, COST.prestup)
  else if (!ways(run).includes(id)) return 'Tam odsud trať nevede.'
  else if (from && !from.next.includes(id)) run.mem.jizdenka--
  run.at = id
  run.path.push(id)
  run.got = []
  run.stats.stations++
  const s = run.map[id]
  ;(run.tale ??= []).push({ act: run.act, k: s.k, d: s.d, goal: s.goal, who: s.hacker ?? s.boss, stopa: run.stopa })
  if (!run.stats.districts.includes(s.d)) run.stats.districts.push(s.d)
  const r = here(run, 'stanice')
  switch (s.k) {
    case 'server':
    case 'elita':
    case 'boss':
      run.stage = 'ponor'
      run.dive = dive(run)
      break
    case 'vysilani':
      run.stage = 'vysilani'
      run.letter = { id: s.d, step: 0 }
      if (!letterBy(s.d)) run.letter.id = letters[roll(r, letters.length)].id
      if (run.mods.includes('schranka13')) trace(run, -6)
      break
    case 'trh':
      run.stage = 'trh'
      run.shop = stock(run, r)
      break
    case 'utociste':
      run.stage = 'utociste'
      run.rested = []
      break
    case 'depo': {
      run.stage = 'depo'
      run.press = { hint: rumour(run, r), left: run.mods.some((k) => k.startsWith('v_kelimek')) ? 2 : 1 }
      break
    }
    case 'nalez': {
      run.stage = 'nalez'
      const a = someMod(run, r)
      const b = someMod(run, r, undefined, a ? [a] : [])
      run.finds = [a, b].filter((x): x is string => !!x)
      break
    }
  }
  return null
}

export const tier = (s: Station) => (s.col === 1 ? 0 : s.col <= 3 ? 1 : 2)
/** Every stop of a line is a bit harder than the one before it, and the first one after a change lets the player breathe. */
export const grow = (col: number) => 0.88 + 0.06 * (col - 1)
/** Builds the dive for the current station. */
export function dive(run: Run): Dive {
  const s = run.map[run.at]
  const r = here(run, 'ponor')
  const act = zoneOf(run.act)
  const mods = run.mods.slice()
  if (run.ally) mods.push(companion[hackers.find((h) => h.name === run.ally)!.style])
  const base: Omit<Setup, 'nodes' | 'links' | 'ice' | 'goal'> = {
    seed: roll(r, 1e9),
    act,
    who: run.who,
    deck: run.deck,
    stopa: run.stopa,
    mods,
    mem: run.mem,
    hard: run.hard,
    loop: Math.max(0, run.act - 3),
  }
  let d: Dive
  if (s.k === 'boss') {
    const a = arena(r, s.boss!, act)
    d = newDive({ ...base, ...a, boss: s.boss, goal: { k: 'boss', need: 1, done: 0 }, ice: [{ k: s.boss!, node: a.boss }] })
  } else {
    const t = tier(s)
    const goal = s.goal ?? 'jadro'
    // The first network anybody ever sees: two guards, no local rule and no bet. The way to the core is enough to learn.
    const lesson = !!run.first && !!run.gifts
    // The way back counts too, so a sleeper never lies as deep as a core.
    const net = network(r, act, goal === 'pasazer' ? Math.min(act > 1 ? 4 : 3, depth(r, act, t)) : depth(r, act, t), goal)
    let ice: Setup['ice']
    if (s.k === 'elita') {
      const h = hackers.find((x) => x.name === s.hacker)!
      ice = place(r, net, run.hard >= 4 ? [...guards(r, act), guards(r, act)[0]] : guards(r, act))
      const core = net.nodes.reduce((a, b) => (b.layer > a.layer ? b : a))
      const used = new Set(ice.map((i) => i.node))
      const spot = net.links
        .flatMap((l) => (l.a === core.id ? [l.b] : l.b === core.id ? [l.a] : []))
        .find((n) => !used.has(n))
      ice.unshift({ k: eliteByStyle[h.style], node: spot ?? core.id, hacker: h.name })
    } else {
      const team = lesson ? ['hlidka', 'ulomek'] : encounter(r, act, t, run.recent)
      run.recent = [team.join('+'), ...run.recent].slice(0, 4)
      ice = place(r, net, team)
    }
    if (goal === 'posel') {
      // He has a small lead and never starts in a dead end.
      const ways = net.nodes.filter((n) => n.layer === 1 && n.k !== 'data' && !ice.some((i) => i.node === n.id))
      ice.unshift({ k: 'posel', node: pick(r, ways).id })
    }
    const rule = districts.find((x) => x.id === s.d)!.rule
    d = newDive({
      ...base,
      ...net,
      rule: lesson ? undefined : rule,
      grow: grow(s.col),
      goal: { k: goal, need: goal === 'jadro' ? PARTS.jadro[act - 1] : goal === 'klice' ? KEYS + PARTS.klice[act - 1] : goal === 'pasazer' || goal === 'posel' ? 2 : 3, done: 0 },
      guest: s.guest,
      bet: lesson ? undefined : s.bet,
      ice,
    })
  }
  if (lawLevel(run, 1) > 1) d.kryti += 5
  if (run.lit.includes(s.d)) d.kryti += 5
  if (s.hacker && s.hacker === run.nemesis) for (const i of d.ice) if (i.hacker) i.max = i.hp = Math.round(i.hp * 1.2)
  return d
}

/** Whoever loses a duel stops helping the city and covers the tracks instead. */
export const SWEEP = 8
/** Takes over the outcome of a finished dive. */
export function surface(run: Run) {
  const d = run.dive
  if (!d?.result) return
  const s = run.map[run.at]
  run.stats.dives++
  run.stats.kills += d.sum.zabito
  run.stats.trace += d.sum.stopa
  run.stats.turns += d.turn
  run.stats.programs += d.sum.programy
  if (!d.sum.stopa && d.result === 'splneno') run.stats.clean++
  run.stopa = d.stopa
  Object.assign(run.mem, d.mem)
  for (const k of ['pokoj31', 'myto', 'matrika', 'pomeranc']) if (d.mem[k] === undefined) delete run.mem[k]
  run.dive = undefined
  if (d.result === 'odhalen') {
    run.stopa = 100
    noted(run)
    run.killer = d.killer
    run.stage = 'konec'
    return
  }
  // On a closed line a lost bet costs something.
  const won = betState(d) === 'won' && d.result === 'splneno'
  if (!won) trace(run, stake(d))
  if (d.result === 'utek') {
    run.stats.escapes++
    noted(run)
    run.stage = onTrack(run)
    return
  }
  const r = here(run, 'odmena')
  const act = zoneOf(run.act)
  const base = TUNE.pay[act - 1]
  const rate = RULES[d.rule]?.pay ?? 1
  let money = Math.round((base + between(r, 0, 6) + d.loot.money) * rate)
  if (lawLevel(run, 2) > 1) money += 10
  if (run.mods.includes('vodic')) money = 0
  const reward: Reward = { money, memories: d.loot.memories, mods: [], scripts: [], minutes: minutes(d) }
  run.min += reward.minutes!
  run.stats.minutes += reward.minutes!
  if (!d.boss) run.stats.fast = Math.min(run.stats.fast || 99, d.goal.turn ?? d.turn)
  if (d.goal.k === 'pasazer') {
    run.stats.guests++
    reward.guest = d.guest ?? ''
    reward.memories += d.guest ? 2 : 3
    if (d.guest) run.aboard.push(d.guest)
  }
  if (d.bet) {
    reward.bet = { k: d.bet.k, n: d.bet.n, pay: d.bet.pay, won }
    if (won) {
      run.stats.bets++
      if (run.mods.includes('v_kapky')) trace(run, -5)
      if (run.mods.includes('v_kapky2')) trace(run, -9)
    }
  }
  const n = 3 + Number(run.mods.includes('dvojita')) + Number(lawLevel(run, 0) > 0)
  if (s.k === 'boss') {
    run.stats.bosses.push(s.boss!)
    reward.boss = true
    reward.money = run.mods.includes('vodic') ? 0 : 70 + run.act * 10
    reward.memories += [3, 4, 6][act - 1] + Number(lawLevel(run, 0) > 1)
    // On the last line only those who ride on have a use for the spoils, see onward().
    if (run.act < 3) {
      reward.better = true
      reward.rare = 3
      reward.cards = offer(run, r, n, true, 3)
      reward.mods = sample(r, modPool(run, 'boss'), 3)
      reward.one = true
    }
  } else {
    const beaten = s.k === 'elita' && !d.ice.some((i) => i.hacker)
    reward.better = beaten
    reward.cards = offer(run, r, n, beaten)
    if (beaten) {
      run.stats.elites.push(s.hacker!)
      reward.hacker = s.hacker
      reward.memories += 1 + Number(lawLevel(run, 0) > 1)
      for (let i = 0; i < 2; i++) {
        const k = someMod(run, r, undefined, reward.mods)
        if (k) reward.mods.push(k)
      }
      reward.one = !run.mods.includes('klicnam')
      reward.up = upgradable(run).length > 0
      reward.swept = Math.min(run.stopa, SWEEP)
      reward.sold = spare(run.stopa, SWEEP)
      trace(run, -SWEEP)
    }
    if (next(r) * 100 < 34 + run.scriptPity) {
      reward.scripts.push(someScript(r))
      run.scriptPity = 0
    } else run.scriptPity += 14
  }
  run.reward = reward
  run.stage = 'odmena'
  run.got = []
  if (reward.bet?.won) {
    reward.bet.full = /\bx\d/.test(reward.bet.pay) && run.scripts.length >= slots(run)
    effect(run, reward.bet.pay, here(run, 'sazka'))
  }
}

// ---------------------------------------------------------------- reward

export function takeMoney(run: Run) {
  const w = run.reward
  if (!w) return
  pay(run, w.money)
  run.memories += w.memories
  w.money = 0
  w.memories = 0
}
/** Other programs for a minute. */
export function reroll(run: Run): string | null {
  const w = run.reward
  if (!w?.cards) return 'Není co vyměnit.'
  const problem = spend(run, COST.vymena)
  if (problem) return problem
  w.rolls = (w.rolls ?? 0) + 1
  // A ride saved by an older version does not know which shelf it came from.
  const better = w.better ?? (!!w.hacker || !!w.boss)
  w.cards = offer(run, here(run, 'vymena' + w.rolls), w.cards.length, better, w.rare ?? (w.boss ? 3 : 1), w.cards)
  return null
}
export function takeCard(run: Run, id: number) {
  const c = run.reward?.cards?.find((x) => x.id === id)
  if (!c) return
  giveCard(run, c)
  run.reward!.cards = undefined
}
export function takeMod(run: Run, k: string) {
  const w = run.reward
  if (!w?.mods.includes(k)) return
  giveMod(run, k)
  w.mods = w.one ? [] : w.mods.filter((x) => x !== k)
}
export function takeScript(run: Run, k: string): string | null {
  const w = run.reward
  if (!w?.scripts.includes(k)) return null
  if (!giveScript(run, k)) return 'Víc skriptů neuneseš. Nejdřív nějaký zahoď.'
  w.scripts.splice(w.scripts.indexOf(k), 1)
  return null
}
/** One program goes through the hands of somebody who has just lost to it. */
export function takeUp(run: Run) {
  if (!run.reward?.up) return
  run.reward.up = false
  effect(run, 'up1', here(run, 'naradi'))
}
export function drop(run: Run, at: number) {
  run.scripts.splice(at, 1)
}
/** Leaves the station. After an end station the ride continues on the next line. */
const noted = (run: Run) => {
  const last = run.tale?.at(-1)
  if (last) last.stopa = run.stopa
}
export function depart(run: Run) {
  if (run.picks.length) return
  noted(run)
  if (run.reward) takeMoney(run)
  // Whoever takes nothing saves the time others spend by choosing.
  if (run.reward?.cards && !run.reward.boss) {
    run.min++
    run.stats.minutes++
  }
  const boss = run.reward?.boss
  run.reward = run.shop = run.letter = run.finds = run.rested = run.press = undefined
  run.got = []
  if (boss) {
    if (run.act >= 3) {
      run.won = true
      run.finale = true
      run.home = { stopa: run.stopa, money: run.money, deck: run.deck.length }
      run.stage = 'konec'
      return
    }
    onto(run)
  }
  run.stage = onTrack(run)
}
/** What is left of the trace after a change. Nobody on the next line knows the whole story. */
export const eased = (run: Run) => Math.round(run.stopa * (run.hard >= 10 ? 0.5 : 0.25))
/** Changes over to the next line. */
function onto(run: Run) {
  run.act++
  run.at = -1
  run.path = []
  run.recent = []
  delete run.mem.pomeranc
  run.stopa = eased(run)
  run.map = chart(run)
}
/** The line ends here, the rails do not. The win is safe, from now on it is only about how far. */
export function onward(run: Run) {
  if (!run.finale) return
  run.finale = false
  onto(run)
  const r = here(run, 'dal')
  run.reward = {
    money: 0,
    memories: 0,
    cards: offer(run, r, 3 + Number(run.mods.includes('dvojita')) + Number(lawLevel(run, 0) > 0), true, 3),
    better: true,
    rare: 3,
    mods: sample(r, modPool(run, 'boss'), 3),
    one: true,
    scripts: [],
  }
  run.stage = 'odmena'
}

// ---------------------------------------------------------------- market

export function rate(run: Run) {
  let x = 1
  if (run.mods.includes('roleta')) x *= 0.75
  if (run.ally && hackers.find((h) => h.name === run.ally)!.style === 'Makléř') x *= 0.85
  if (lawLevel(run, 2)) x *= 0.85
  if (run.mods.includes('dluhopis')) x *= 1.1
  return x
}
function stock(run: Run, r: Rng): Shop {
  const x = rate(run)
  const cost = (lo: number, hi: number) => Math.round(between(r, lo, hi) * x)
  const shelf = offer(run, r, 2, false, 1)
  shelf.push(...offer(run, r, 2, true, 2, shelf))
  shelf.push(...offer(run, r, 1, true, 3, shelf))
  const cards = shelf.map((c) => ({
    c,
    price: [0, cost(38, 46), cost(56, 68), cost(98, 118)][CARDS[c.k].rare] + (c.up ? 12 : 0),
    sale: false,
  }))
  const sale = pick(r, cards)
  sale.sale = true
  sale.price = Math.round(sale.price / 2)
  const mods: Shop['mods'] = []
  for (const rare of [1, 2, 3] as const) {
    const k = someMod(
      run,
      r,
      rare,
      mods.map((m) => m.k),
    )
    if (k) mods.push({ k, price: cost(...(({ 1: [88, 102], 2: [118, 134], 3: [156, 176] })[MODS[k].rare as 1] as [number, number])) })
  }
  const scripts = sample(r, Object.keys(SCRIPTS), 3).map((k) => ({ k, price: cost(26, 38) }))
  const contacts = run.contacts.filter((n) => n !== run.ally)
  return {
    cards,
    mods,
    scripts,
    remove: Math.round((50 + run.removals * 25) * x),
    ally: contacts.length ? { name: pick(r, contacts), price: cost(48, 62) } : undefined,
  }
}
/** For a minute the stalls bring out something else. */
export function restock(run: Run): string | null {
  const s = run.shop
  if (!s) return 'Trh je zavřený.'
  const problem = spend(run, COST.zbozi)
  if (problem) return problem
  const n = (s.turns ?? 0) + 1
  const fresh = stock(run, here(run, 'zbozi' + n))
  Object.assign(s, { cards: fresh.cards, mods: fresh.mods, scripts: fresh.scripts, turns: n })
  return null
}
export function buy(run: Run, what: 'card' | 'mod' | 'script', i: number): string | null {
  const s = run.shop
  if (!s) return 'Trh je zavřený.'
  const x = what === 'card' ? s.cards[i] : what === 'mod' ? s.mods[i] : s.scripts[i]
  if (!x || x.sold) return 'To už je pryč.'
  if (x.price > run.money) return 'Na to nemáš.'
  if (what === 'script' && run.scripts.length >= slots(run)) return 'Víc skriptů neuneseš.'
  run.money -= x.price
  x.sold = true
  if ('c' in x) giveCard(run, x.c)
  else if (what === 'mod') giveMod(run, x.k)
  else giveScript(run, x.k)
  return null
}
export function erase(run: Run): string | null {
  const s = run.shop
  if (!s || s.removed) return 'Dnes už nic nesmaže.'
  if (s.remove > run.money) return 'Na to nemáš.'
  if (run.deck.length < 6) return 'Menší balíček už nejde.'
  run.money -= s.remove
  s.removed = true
  run.removals++
  run.picks.push({ act: 'smazat', n: 1 })
  return null
}
export function hire(run: Run): string | null {
  const a = run.shop?.ally
  if (!a) return 'Nikdo tu nečeká.'
  if (a.price > run.money) return 'Na to nemáš.'
  run.money -= a.price
  run.ally = a.name
  run.shop!.ally = undefined
  return null
}

// ---------------------------------------------------------------- shelter

export function comfort(run: Run) {
  if (run.mods.includes('baterie')) return 0
  return (
    26 -
    (run.hard >= 2 ? 5 : 0) +
    (run.mods.includes('termoska') ? 10 : 0) +
    (lawLevel(run, 1) > 0 ? 6 : 0)
  )
}
export function rest(run: Run, what: 'spat' | 'vylepsit'): string | null {
  if (!run.rested) return 'Tady není kde.'
  if (run.rested.includes(what)) return 'To už máš za sebou.'
  const late = run.rested.length > 0 && !run.mods.includes('prevoznik')
  if (late && run.min < COST.oboji) return 'Na obojí nezbývá čas.'
  if (what === 'spat') {
    if (!comfort(run)) return 'Baterie v kapse ti nedá usnout.'
    trace(run, -comfort(run))
  } else {
    if (!upgradable(run).length) return 'Všechno už je vylepšené.'
    run.picks.push({ act: 'vylepsit', n: 1 })
  }
  if (late) spend(run, COST.oboji)
  run.rested.push(what)
  return null
}

// ---------------------------------------------------------------- depot

/** A rumour about a pair which this character could make and nobody has made yet. */
function rumour(run: Run, r: Rng): string {
  const own = (k: string) => CARDS[k].who === '*' || CARDS[k].who === run.who
  const list = Object.keys(RECIPES).filter((k) => halves(k).every((h) => own(h.k)) && !run.known.includes(k) && !run.welded.includes(k))
  // Something close to the deck is more useful than a pair which may never come together.
  const near = list.filter((k) => halves(k).some((h) => run.deck.some((c) => c.k === h.k)))
  const pool = near.length ? near : list
  return pool.length ? pick(r, pool) : ''
}
/** Programs which could go into the press beside the given one. */
export const matches = (run: Run, id: number) => {
  const a = run.deck.find((c) => c.id === id)
  return a ? run.deck.filter((c) => c !== a && !misfit(a, c)).map((c) => c.id) : []
}
/** Percent of trace for every weld. The ram can be heard up in the street. */
export const NOISE = 5
/** Two programs go in and one comes out. */
export function press(run: Run, a: number, b: number): string | null {
  const p = run.press
  if (!p) return 'Tady žádný lis není.'
  if (p.made === '-' || (!p.left && p.paid)) return 'Lis dneska už znovu nenaběhne.'
  if (!p.left && run.min < COST.lis) return 'Na další kolo nemáš dost minut.'
  const [x, y] = [run.deck.find((c) => c.id === a), run.deck.find((c) => c.id === b)]
  if (!x || !y || x === y) return 'Vyber dva programy.'
  const problem = misfit(x, y)
  if (problem) return problem
  const { k, up } = weld(x, y)
  const at = run.deck.indexOf(x)
  run.deck[at] = { id: ++run.uid, k, up }
  run.deck.splice(run.deck.indexOf(y), 1)
  if (p.left) p.left--
  else {
    spend(run, COST.lis)
    p.paid = true
  }
  p.made = k
  run.welded.push(pairOf(k))
  trace(run, NOISE)
  run.got = [{ k: 'karta', id: k, up }]
  return null
}
/** Nobody has to weld anything. The scrap in the corner is worth something too. */
export function scrap(run: Run): string | null {
  if (!run.press || run.press.made) return 'Tady už nic není.'
  run.press.made = '-'
  pay(run, 30)
  return null
}

// ---------------------------------------------------------------- finds, gifts, letters, picks

export function find(run: Run, k: string | null) {
  if (!run.finds?.length) return
  if (k && run.finds.includes(k)) giveMod(run, k)
  else pay(run, 35)
  run.finds = []
}
/** What follows a stop. On the very first ride the conductor comes through the train only after it. */
const onTrack = (run: Run): Stage => (run.first && run.gifts ? 'dar' : 'mapa')
/** The very first ride begins in the middle: a network comes before the conductor, her gifts and the map. */
export function plunge(run: Run) {
  if (!run.first || run.stage !== 'dar' || run.at >= 0) return
  run.stage = 'mapa'
  const [to] = ways(run).sort((a, b) => run.map[b].next.length - run.map[a].next.length || a - b)
  travel(run, to)
}
export function gift(run: Run, i: number) {
  if (run.stage !== 'dar' || !run.gifts?.[i]) return
  effect(run, run.gifts[i], fork(run.seed, 'gift' + i))
  run.gifts = undefined
  run.stage = 'mapa'
}
export function reply(run: Run, i: number): string | null {
  const b = run.letter
  if (!b || b.step === 2 || run.picks.length) return 'Teď není na co odpovědět.'
  const l = letterBy(b.id)
  const code = (b.step ? l.b : l.a)[i]
  if (!able(run, code)) return 'Na to teď nemáš.'
  run.got = []
  effect(run, code, here(run, 'dopis' + b.step))
  run.law[i as 0 | 1 | 2]++
  if (b.step) {
    b.b = i
    b.step = 2
    run.stats.letters.push([b.id, b.a!, i])
  } else {
    b.a = i
    b.step = 1
  }
  return null
}
export function resolve(run: Run, id: number | null): string | null {
  const p = run.picks[0]
  if (!p) return 'Není co vybírat.'
  if (id === null) {
    // Only a new program can be turned down.
    if (p.act !== 'karta' && p.act !== 'smazat') return 'Vyber program.'
    run.picks.shift()
    return null
  }
  if (p.act === 'karta') {
    const c = p.cards!.find((x) => x.id === id)
    if (!c) return 'Tenhle program tu není.'
    giveCard(run, c)
    run.picks.shift()
    return null
  }
  const at = run.deck.findIndex((c) => c.id === id)
  if (at < 0) return 'Tenhle program tu není.'
  const c = run.deck[at]
  if (p.act === 'vylepsit') {
    if (c.up || CARDS[c.k].type === 'smeti') return 'Tenhle vylepšit nejde.'
    c.up = 1
    run.got.push({ k: 'vylepseno', id: c.k, up: 1 })
  } else if (p.act === 'smazat') {
    if (run.deck.length < 6) return 'Menší balíček už nejde.'
    run.deck.splice(at, 1)
    run.got.push({ k: 'smazano', id: c.k, up: c.up })
  } else giveCard(run, { id: ++run.uid, k: c.k, up: c.up })
  if (--p.n <= 0) run.picks.shift()
  skim(run)
  return null
}
export const site = (s: Station) => sites[s.d][s.site]

/** The state in which the ride reached the last lamp. Until then it is the present one. */
export const arrival = (run: Run) => run.home ?? { stopa: run.stopa, money: run.money, deck: run.deck.length }
/** One number for the whole night. */
export function score(run: Run) {
  const s = run.stats
  const home = arrival(run)
  return Math.round(
    (s.stations * 10 +
      s.dives * 15 +
      s.kills * 4 +
      s.elites.length * 40 +
      s.bosses.length * 150 +
      s.clean * 20 +
      s.bets * 15 +
      run.aboard.length * 60 +
      run.memories * 5 +
      Math.max(run.money, home.money) / 4 +
      (run.won ? 300 + (100 - home.stopa) * 3 : 0)) *
      (1 + run.hard * 0.12),
  )
}
