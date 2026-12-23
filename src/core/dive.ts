import { KEYS } from './net.ts'
import { CARDS, ICE, MODS, POWERS, RULES, TUNE } from './registry.ts'
import { rng, roll, shuffle } from './rng.ts'
import type {
  Arrival,
  Ask,
  Card,
  Decoy,
  Dive,
  Ev,
  Goal,
  Hooks,
  Ice,
  Intent,
  NetNode,
  Player,
  Result,
  Status,
  Who,
} from './types.ts'

/** 100 % means the city has found you. */
export const LIMIT = 100
export const HAND = 10
/** Steps of the alarm at which the network calls for help. */
export const ALARM = [3, 6, 9, 12]
const NOW = { skoky: 0, programy: 0, utoky: 0, triky: 0, zabito: 0, vratka: 0, stazeno: 0, znovu: 0, duch: 0 }

/** Module memory which survives from one dive to the next. Everything else starts clean. */
const RIDE = ['pokoj31', 'myto', 'matrika', 'pomeranc']

const emit = (d: Dive, ev: Ev) => {
  if (d.out) d.out.push(ev)
}

// ---------------------------------------------------------------- network

export const iceAt = (d: Dive, n: number) => d.ice.find((i) => i.node === n)
export const iceBy = (d: Dive, uid: number) => d.ice.find((i) => i.uid === uid)
export const decoyAt = (d: Dive, n: number) => d.decoys.find((x) => x.node === n)
export const linkBetween = (d: Dive, a: number, b: number) =>
  d.links.findIndex((l) => (l.a === a && l.b === b) || (l.a === b && l.b === a))

/** Neighbours through open links. The player also passes between any two backdoors. */
export function around(d: Dive, n: number, doors = false): number[] {
  const list: number[] = []
  for (const l of d.links) {
    if (l.cut) continue
    if (l.a === n) list.push(l.b)
    else if (l.b === n) list.push(l.a)
  }
  if (doors && d.nodes[n].door)
    for (const m of d.nodes) if (m.door && m.id !== n && !list.includes(m.id)) list.push(m.id)
  return list
}
/** Steps from one node to every other, −1 where there is no way. */
export function reach(d: Dive, from: number, doors = false, solid = false): number[] {
  const out: number[] = new Array(d.nodes.length).fill(-1)
  out[from] = 0
  const queue = [from]
  for (let q = 0; q < queue.length; q++) {
    const n = queue[q]
    if (solid && n !== from && iceAt(d, n)) continue
    for (const m of around(d, n, doors)) {
      if (out[m] >= 0) continue
      out[m] = out[n] + 1
      queue.push(m)
    }
  }
  return out
}
export const free = (d: Dive, n: number) => n !== d.pos && !iceAt(d, n)

export interface Jump {
  to: number
  cost: number
  door: boolean
}
/** Nobody is left to watch the network, so walking through it costs nothing. */
export const calm = (d: Dive) => !d.ice.length && !d.boss
export function jumps(d: Dive): Jump[] {
  if (d.result || d.ask.length) return []
  const list: Jump[] = []
  const quiet = calm(d)
  const base = d.skoky > 0 || quiet ? 0 : 1
  for (const l of d.links) {
    if (l.cut || (l.a !== d.pos && l.b !== d.pos)) continue
    const to = l.a === d.pos ? l.b : l.a
    if (free(d, to)) list.push({ to, cost: base + (quiet ? 0 : l.web), door: false })
  }
  if (d.nodes[d.pos].door) {
    const cost = d.powers.some(([k]) => k === 'vsude') && !d.now.vratka ? 0 : base
    for (const m of d.nodes) {
      if (!m.door || !free(d, m.id)) continue
      const known = list.find((j) => j.to === m.id)
      if (!known) list.push({ to: m.id, cost, door: true })
      else if (known.cost > cost) {
        known.cost = cost
        known.door = true
      }
    }
  }
  return list
}

// ---------------------------------------------------------------- hooks

type Key = { [K in keyof Hooks]-?: K }[keyof Hooks]
function each(d: Dive, key: Key, run: (h: Hooks, n: number, id: string) => void) {
  // Snapshots keep iteration stable when an effect adds another one.
  for (const id of d.mods.slice()) {
    const m = MODS[id]
    if (m?.[key]) run(m, 1, id)
  }
  for (const [id, n] of d.powers.slice()) {
    const p = POWERS[id]
    if (p?.[key]) run(p, n, id)
  }
  const r = RULES[d.rule]
  if (r?.[key]) run(r, 1, d.rule)
}
/** Lights up the module which just worked. */
export const blink = (d: Dive, k: string) => emit(d, { e: 'mod', k })

// ---------------------------------------------------------------- player effects

export function cover(d: Dive, n: number) {
  if (n <= 0 || d.result) return
  d.kryti += n
  emit(d, { e: 'block', n })
}
export function gain(d: Dive, n: number) {
  d.takty += n
  emit(d, { e: 'takty', n })
}
/** There is always somebody who buys a clean identity: dollars for every percent which has nothing to wash off. */
export const SPARE = 2
export const spare = (stopa: number, n: number) => Math.max(0, n - stopa) * SPARE
export function cool(d: Dive, n: number) {
  const before = d.stopa
  d.stopa = Math.max(0, d.stopa - n)
  if (before !== d.stopa) emit(d, { e: 'heal', n: before - d.stopa })
}
export function status(d: Dive, k: keyof Player, n: number) {
  d.p[k] = Math.max(0, d.p[k] + n)
  emit(d, { e: 'status', k, n })
}
export function power(d: Dive, k: string, n: number) {
  const known = d.powers.find((p) => p[0] === k)
  if (known) known[1] += n
  else d.powers.push([k, n])
}
export const level = (d: Dive, k: string) => d.powers.find((p) => p[0] === k)?.[1] ?? 0

export function make(d: Dive, k: string, where: 'hand' | 'used' | 'draw', extra: Partial<Card> = {}) {
  const c: Card = { id: ++d.uid, k, up: 0, temp: true, ...extra }
  if (where === 'hand' && d.hand.length < HAND) d.hand.push(c)
  else if (where === 'draw') d.draw.splice(roll(d.rng, d.draw.length + 1), 0, c)
  else d.used.push(c)
  return c
}
export function draw(d: Dive, n: number) {
  for (let i = 0; i < n; i++) {
    if (d.hand.length >= HAND) return
    if (!d.draw.length) {
      if (!d.used.length) return
      d.draw = shuffle(d.rng, d.used)
      d.used = []
      emit(d, { e: 'shuffle' })
      each(d, 'shuffle', (h, k) => h.shuffle!(d, k))
    }
    // Copies of a dive share their piles, so a program becomes a separate object once it is in hand.
    d.hand.push({ ...d.draw.pop()! })
  }
}
export function ask(d: Dive, a: Ask) {
  const pool = d[a.from]
  if (pool.length) d.ask.push(a)
}

function finish(d: Dive, result: Result) {
  if (d.result) return
  d.result = result
  d.ask = []
  if (result === 'splneno') each(d, 'win', (h, n) => h.win!(d, n))
  emit(d, { e: 'end', result })
}

/** Incoming trace. Heat passes under the cover. */
export function hurt(d: Dive, amount: number, by?: Ice, heat = false, cause = heat ? 'Teplo' : 'Voda') {
  if (d.result || amount <= 0) return
  let n = amount
  let block = 0
  if (!heat) {
    if (d.nodes[d.pos].k === 'stin') n = d.mods.includes('oko') ? 0 : Math.floor(n / 2)
    if (d.p.trhlina) n = Math.floor(n * 1.5)
    const ghost = level(d, 'prizrak') > 0 && !d.now.duch && !!d.nodes[d.pos].door
    if (n > 0 && (ghost || d.p.minuti > 0)) {
      if (ghost) d.now.duch++
      else d.p.minuti--
      emit(d, { e: 'hurt', n: 0, block: 0, by: by?.uid, node: d.pos, miss: true })
      return
    }
    block = Math.min(d.kryti, n)
    d.kryti -= block
    n -= block
  }
  if (n > 0) each(d, 'hurt', (h, k) => (n = h.hurt!(d, k, n)))
  d.stopa += n
  d.sum.stopa += n
  if (d.tally && by) d.tally[by.uid] = (d.tally[by.uid] ?? 0) + n
  emit(d, { e: 'hurt', n, block, by: by?.uid, node: d.pos, heat })
  if (n > 0) each(d, 'took', (h, k) => h.took!(d, k, n, by))
  if (d.stopa >= LIMIT) {
    if (d.mods.includes('matrika') && !d.mem.matrika) {
      d.mem.matrika = 1
      d.stopa = 70
      blink(d, 'matrika')
    } else {
      d.stopa = LIMIT
      d.killer = by ? (by.hacker ?? ICE[by.k].name) : cause
      finish(d, 'odhalen')
    }
  }
}

/** Every landing goes through here, whatever brought the player over. */
export function land(d: Dive, to: number, how: 'skok' | 'vratka' | 'krok') {
  const from = d.pos
  if (from === to || d.result) return
  d.pos = to
  d.now.skoky++
  d.sum.skoky++
  if (how === 'vratka') d.now.vratka++
  const n = d.nodes[to]
  const fresh = !n.seen
  n.seen = true
  emit(d, { e: 'jump', from, to, how })
  follow(d, from)
  if (n.k === 'senzor' && !d.p.neviditelnost) raise(d, 1)
  each(d, 'jump', (h, k) => h.jump!(d, k, from, to, how === 'vratka'))
  if (fresh) each(d, 'fresh', (h, k) => h.fresh!(d, k, to))
  for (const i of d.ice) if (i.asleep) stir(d, i)
}
/**
 * The red line of the alarm. Every step below it is a minute saved for the ride. From the line up the
 * network closes in: each turn ends with a bit of trace which no cover stops.
 */
export const redLine = (d: Dive) => (d.boss ? 8 : 7) - Number(d.hard >= 5)
export const search = (d: Dive) => Math.max(0, d.poplach - redLine(d) + 1)
/** Running away costs the more the longer the network knows about you. */
export const fee = (d: Dive) => Math.round(TUNE.flee * d.poplach)
/** On a closed line a lost bet costs trace, and who runs away has lost it. */
export const LOST = 3
export const stake = (d: Dive) => (d.bet && d.hard >= 1 ? LOST : 0)
/** What the player really pays for running away. The bet alone never ends a ride. */
export const toll = (d: Dive) => Math.min(LIMIT - 1 - d.stopa, fee(d) + stake(d))
/** Too late to run: the price itself would be the end. */
export const trapped = (d: Dive) => d.stopa + fee(d) >= LIMIT
export const minutes = (d: Dive) => (d.boss ? 0 : Math.max(0, redLine(d) - d.poplach))
/** The network notices one more thing. */
export function raise(d: Dive, n: number) {
  const before = d.poplach
  d.poplach = Math.max(0, d.poplach + n)
  if (n < 0) return
  for (const [i, at] of ALARM.entries()) if (before < at && d.poplach >= at) call(d, i)
  emit(d, { e: 'alarm', n: d.poplach, level: ALARM.filter((a) => d.poplach >= a).length })
}
const HELP = [
  ['ulomek', 'ohar', 'ohar', 'hlidka'],
  ['ohar', 'stin', 'kat', 'stitonos'],
  ['stin', 'beran', 'kat', 'beran'],
]
/** Help is announced a turn ahead: close enough to matter, far enough to be seen coming. */
function call(d: Dive, i: number) {
  if (d.boss) return
  if (d.mods.includes('dozor') && !d.mem.dozor) {
    d.mem.dozor = 1
    return blink(d, 'dozor')
  }
  announce(d, HELP[d.act - 1][i])
  // On a closed line somebody small comes along.
  if (d.hard >= 8) announce(d, d.act < 3 ? 'ulomek' : 'ohar')
}
/** The next messenger sets out through the way in. */
function dispatch(d: Dive) {
  if (d.next.some((x) => x.k === 'posel') || d.ice.some((i) => i.k === 'posel')) return
  d.next.push({ k: 'posel', node: 0, t: d.turn })
  emit(d, { e: 'call', node: 0, k: 'posel' })
}
function announce(d: Dive, k: string) {
  const map = reach(d, d.pos)
  const far = (n: NetNode) => (map[n.id] < 0 ? 9 : Math.abs(map[n.id] - 2))
  const spots = d.nodes
    .filter((n) => free(d, n.id) && !decoyAt(d, n.id) && map[n.id] !== 1 && !d.next.some((x) => x.node === n.id))
    .sort((a, b) => far(a) - far(b) || a.layer - b.layer || a.id - b.id)
  if (!spots.length) return
  const x: Arrival = { k, node: spots[0].id, t: d.turn }
  d.next.push(x)
  emit(d, { e: 'call', node: x.node, k: x.k })
}
/** What it costs to hold the way in shut. Cover helps. */
export const HOLD = [5, 8, 12]
/** Announced helpers step in. Whoever stands in the way stops them. */
function arrive(d: Dive) {
  for (const x of d.next.slice()) {
    if (d.result) return
    if (x.t >= d.turn) continue
    const y = decoyAt(d, x.node)
    // A messenger has time. Somebody in the doorway only makes him wait.
    if (x.k === 'posel' && (d.pos === x.node || y || iceAt(d, x.node))) continue
    d.next.splice(d.next.indexOf(x), 1)
    if (d.pos === x.node || y) {
      emit(d, { e: 'stop', node: x.node })
      const prop = d.mods.includes('v_vydreva2') ? 2 : d.mods.includes('v_vydreva') ? 1 : 0
      if (d.pos === x.node && prop) {
        blink(d, prop > 1 ? 'v_vydreva2' : 'v_vydreva')
        d.p.takty += prop
      } else if (y) sting(d, y, HOLD[d.act - 1])
      else hurt(d, HOLD[d.act - 1], undefined, false, ICE[x.k].name)
    } else if (iceAt(d, x.node)) d.next.push({ ...x, t: d.turn })
    else spawn(d, x.k, x.node, true)
  }
}

// ---------------------------------------------------------------- people

export const GUEST_HP = [24, 30, 38]
export const guest = (d: Dive) => d.decoys.find((x) => x.guest)
/** The sleeper gets up and from now on keeps one node behind the player. */
function wake(d: Dive, n: NetNode) {
  const hp = GUEST_HP[d.act - 1]
  d.decoys.push({ uid: ++d.uid, node: n.id, hp, max: hp, guest: true })
  d.goal.done = 1
  emit(d, { e: 'guest', k: 'vzhuru', node: n.id })
  emit(d, { e: 'goal', done: d.goal.done, need: d.goal.need })
}
function follow(d: Dive, from: number) {
  const g = guest(d) ?? d.decoys.find((x) => x.trail)
  if (!g) return shade(d, from)
  if (g.node !== from) {
    g.node = from
    const other = d.decoys.find((x) => x !== g && x.node === from)
    if (other) {
      // A decoy on the way goes with them.
      g.hp += other.hp
      d.decoys.splice(d.decoys.indexOf(other), 1)
    }
    emit(d, { e: 'guest', k: 'jde', node: from })
  }
  if (d.pos || !g.guest) return
  d.decoys.splice(d.decoys.indexOf(g), 1)
  d.goal.done = d.goal.need
  d.goal.turn = d.turn
  emit(d, { e: 'guest', k: 'doma', node: d.pos })
  emit(d, { e: 'goal', done: d.goal.done, need: d.goal.need })
}
/** The little shadow slips out behind the first step of a dive. */
function shade(d: Dive, from: number) {
  const hp = d.mods.includes('v_lodicka2') ? 14 : d.mods.includes('v_lodicka') ? 7 : 0
  if (!hp || d.mem.lodicka || iceAt(d, from) || decoyAt(d, from)) return
  d.mem.lodicka = 1
  blink(d, hp > 7 ? 'v_lodicka2' : 'v_lodicka')
  d.decoys.push({ uid: ++d.uid, node: from, hp, trail: true })
  emit(d, { e: 'node', id: from, k: 'decoy' })
}
/** The network stores them again, back where they slept. */
function lose(d: Dive, at: number) {
  const n = d.nodes.find((x) => x.k === 'spac')
  if (n) {
    n.done = false
    n.need = 1
  }
  d.goal.done = 0
  emit(d, { e: 'guest', k: 'ztracen', node: at })
  emit(d, { e: 'goal', done: 0, need: d.goal.need })
}

// ---------------------------------------------------------------- ICE

export function spawn(d: Dive, k: string, at: number, extra = false): Ice {
  const def = ICE[k]
  const extraHp =
    def.rank === 'boss' ? (d.hard >= 6 ? 1.1 : 1) : !def.rank && d.hard >= 7 ? 1.08 : 1
  const hp = Math.round(def.hp[d.act - 1] * extraHp * (d.grow ?? 1) * (1 + d.loop * 0.3) * (def.rank === 'boss' ? TUNE.bossHp : TUNE.hp)[d.act - 1] * (def.rank === 'elita' ? TUNE.hackerHp : 1))
  const i: Ice = {
    uid: ++d.uid,
    k,
    node: at,
    hp,
    max: hp,
    armor: 0,
    st: {},
    intent: { t: 'none' },
    mem: extra ? { free: 1 } : {},
  }
  if (def.sleep && !extra) i.asleep = true
  d.ice.push(i)
  emit(d, { e: 'spawn', uid: i.uid, node: at, k, hp })
  def.born?.(d, i)
  if (extra) i.intent = { t: 'none' }
  return i
}
function stir(d: Dive, i: Ice, force = false) {
  if (!i.asleep) return
  const limit = d.rule === 'sny' ? 1 : (ICE[i.k].sleep ?? 1)
  const far = reach(d, i.node)[d.pos]
  if (force || d.poplach >= 4 || (!d.p.neviditelnost && far >= 0 && far <= limit)) {
    i.asleep = false
    if (!d.result) intend(d, i)
    emit(d, { e: 'status', uid: i.uid, k: 'vzhuru', n: 1 })
  }
}
export function afflict(d: Dive, i: Ice, k: Status, n: number) {
  if (d.result || !d.ice.includes(i)) return
  // Commanders shrug off full stops: the freeze costs them half of the next blow instead.
  if (k === 'zmraz' && ICE[i.k].rank && i.mem.odolny) {
    i.st.ruseni = (i.st.ruseni ?? 0) + n
    emit(d, { e: 'status', uid: i.uid, k: 'ruseni', n })
    return
  }
  if (k === 'zmraz' && ICE[i.k].rank) i.mem.odolny = 1
  i.st[k] = (i.st[k] ?? 0) + n
  emit(d, { e: 'status', uid: i.uid, k, n })
  if (i.asleep) stir(d, i, true)
}
/** Damage which ignores the attack modifiers: viruses, traps, decoys, reflections. */
export function wound(d: Dive, i: Ice, amount: number, src = '', pierce = false) {
  if (d.result || amount <= 0 || !d.ice.includes(i)) return
  const armor = pierce ? 0 : Math.min(i.armor, amount)
  i.armor -= armor
  const n = amount - armor
  i.hp -= n
  const dead = i.hp <= 0
  emit(d, { e: 'hit', uid: i.uid, n, armor, dead, src })
  if (dead) kill(d, i)
  else {
    if (i.asleep) stir(d, i, true)
    if (n > 0) ICE[i.k].hit?.(d, i, n)
  }
}
function kill(d: Dive, i: Ice) {
  d.ice.splice(d.ice.indexOf(i), 1)
  d.now.zabito++
  d.sum.zabito++
  if (d.bet?.k === 'dvojice' && d.now.zabito > 1) d.bet.hit = true
  emit(d, { e: 'die', uid: i.uid, node: i.node, k: i.k })
  if (!i.mem.free) d.loot.money += [4, 6, 8][d.act - 1] * (ICE[i.k].rank ? 4 : 1)
  if (i.st.korist) {
    gain(d, 1)
    draw(d, 2)
  }
  ICE[i.k].die?.(d, i)
  each(d, 'kill', (h, n) => h.kill!(d, n, i))
  if (d.goal.k === 'posel' && i.k === 'posel' && !complete(d)) {
    progress(d, d.nodes[i.node])
    if (!complete(d)) dispatch(d)
  }
  if (d.goal.k === 'boss' && ICE[i.k].rank === 'boss') {
    d.goal.done = d.goal.need
    emit(d, { e: 'goal', done: d.goal.done, need: d.goal.need })
    finish(d, 'splneno')
  }
}

/** What an attack would do right now, before armour. Shared by the card text and the strike. */
export function damage(d: Dive, base: number, i?: Ice, card?: Card, far = 1): number {
  let n = base + d.p.vykon + d.bonus
  if (i) each(d, 'dmg', (h, k) => (n = h.dmg!(d, k, n, i, far, card)))
  else
    for (const [id, k] of d.powers) {
      const p = POWERS[id]
      if (p?.dmg && id === 'drapy') n = p.dmg(d, k, n, d.ice[0], far, card)
    }
  if (i?.st.trhlina) n = Math.floor(n * 1.5)
  if (d.p.ruseni) n = Math.floor(n * 0.75)
  return Math.max(0, Math.floor(n))
}
export function strike(d: Dive, i: Ice | undefined, base: number, card?: Card): boolean {
  if (!i || d.result || !d.ice.includes(i)) return false
  const far = Math.max(1, reach(d, d.pos, true)[i.node])
  const amount = damage(d, base, i, card, far)
  const armor = Math.min(i.armor, amount)
  i.armor -= armor
  const n = amount - armor
  i.hp -= n
  const dead = i.hp <= 0
  emit(d, { e: 'hit', uid: i.uid, n, armor, dead, from: d.pos })
  const thorns = ICE[i.k].thorns?.(d, i)
  if (dead) kill(d, i)
  else {
    if (i.asleep) stir(d, i, true)
    if (n > 0) ICE[i.k].hit?.(d, i, n)
  }
  if (thorns && !dead && !i.st.zmraz) hurt(d, thorns, i)
  return dead
}
/** All ICE within the distance. The run-up counts for each of them. */
export function volley(d: Dive, r: number, base: number, card?: Card, from = d.pos) {
  const map = reach(d, from, from === d.pos)
  for (const i of d.ice.slice()) if (map[i.node] >= 0 && map[i.node] <= r) strike(d, i, base, card)
}
export const near = (d: Dive, r: number, from = d.pos) => {
  const map = reach(d, from, from === d.pos)
  return d.ice.filter((i) => map[i.node] >= 0 && map[i.node] <= r)
}

export const force = (d: Dive, i: Ice, base: number) =>
  Math.max(0, Math.floor((base * (1 + d.loop * 0.15) + (i.st.vykon ?? 0) + Number(d.hard >= 3)) * (i.st.ruseni ? 0.7 : 1)))

interface Aim {
  node: number
  far: number
  me?: boolean
  decoy?: Decoy
  ice?: Ice
}
/** ICE goes for the closest thing which looks like an intruder. Decoys win ties. */
export function aim(d: Dive, i: Ice): Aim | null {
  const map = reach(d, i.node)
  let best: Aim | null = null
  const offer = (a: Aim) => {
    if (a.far >= 0 && (!best || a.far < best.far)) best = a
  }
  if (i.st.zmateni) {
    for (const x of d.ice) if (x !== i) offer({ node: x.node, far: map[x.node], ice: x })
    return best
  }
  for (const x of d.decoys) offer({ node: x.node, far: map[x.node], decoy: x })
  if (!d.p.neviditelnost) offer({ node: d.pos, far: map[d.pos], me: true })
  return best
}
function deal(d: Dive, i: Ice, a: Aim, n: number, r = 1) {
  if (a.me) hurt(d, n, i)
  else if (a.ice) wound(d, a.ice, n, i.k)
  else if (a.decoy) {
    const rest = n - Math.max(0, a.decoy.hp)
    sting(d, a.decoy, n, i)
    // Hackers and bosses reach past a decoy: what it cannot take flies on.
    if (rest <= 0 || !ICE[i.k].rank || d.p.neviditelnost || !d.ice.includes(i)) return
    const far = reach(d, i.node)[d.pos]
    if (far >= 0 && far <= r) hurt(d, rest, i)
  }
}
function sting(d: Dive, x: Decoy, n: number, i?: Ice) {
  if (!d.decoys.includes(x)) return
  x.hp -= n
  const dead = x.hp <= 0
  if (dead) d.decoys.splice(d.decoys.indexOf(x), 1)
  emit(d, { e: 'decoyhit', node: x.node, n, by: i?.uid ?? 0, dead, guest: x.guest })
  if (dead && x.guest) lose(d, x.node)
  else if (dead) each(d, 'decoy', (h, k) => h.decoy!(d, k, x.node))
}
/** Walks towards the target and stops beside it. */
export function walk(d: Dive, i: Ice, steps: number, to: number, beside = true) {
  const path = [i.node]
  for (let s = 0; s < steps; s++) {
    const map = reach(d, to, false, true)
    let best = -1
    let far = Infinity
    for (const n of around(d, i.node)) {
      const v = map[n]
      if (v < 0 || v >= far) continue
      if ((n === to && beside) || !free(d, n) || decoyAt(d, n)) continue
      best = n
      far = v
    }
    const here = around(d, i.node).includes(to) ? 1 : Infinity
    if (best < 0 || (beside && (here === 1 || i.node === to)) || i.node === to) break
    i.node = best
    path.push(best)
    snap(d, i)
    if (!d.ice.includes(i) || d.result) break
  }
  if (path.length > 1) emit(d, { e: 'move', uid: i.uid, path })
}
/** A trap waits for the first ICE which steps in. */
function snap(d: Dive, i: Ice) {
  const n = d.nodes[i.node]
  if (!n.trap) return
  const amount = n.trap
  n.trap = 0
  emit(d, { e: 'node', id: n.id, k: 'boom' })
  wound(d, i, amount, 'past')
}
/** Pushes ICE one node further from the player. Reports whether there was room. */
export function shove(d: Dive, i: Ice): boolean {
  const map = reach(d, d.pos)
  const spots = around(d, i.node)
    .filter((n) => free(d, n) && !decoyAt(d, n) && map[n] > map[i.node])
    .sort((a, b) => map[b] - map[a] || a - b)
  if (!spots.length) return false
  const from = i.node
  i.node = spots[0]
  emit(d, { e: 'move', uid: i.uid, path: [from, i.node] })
  snap(d, i)
  return true
}

/** Throws the player one node back towards the entry. */
function knock(d: Dive) {
  const map = reach(d, 0)
  const back = around(d, d.pos)
    .filter((n) => free(d, n) && map[n] < map[d.pos])
    .sort((x, y) => map[x] - map[y])[0]
  if (back === undefined || d.result) return
  const from = d.pos
  d.pos = back
  emit(d, { e: 'jump', from, to: back, how: 'krok' })
  // Whoever walked behind the player ends up in front.
  for (const x of d.decoys)
    if (x.node === back && (x.guest || x.trail)) {
      x.node = from
      emit(d, { e: 'guest', k: 'jde', node: from })
    }
}
function perform(d: Dive, i: Ice, it: Intent) {
  switch (it.t) {
    case 'hit': {
      for (let k = 0; k < (it.times ?? 1); k++) {
        const a = aim(d, i)
        if (!a || a.far > it.r || d.result) break
        const before = d.stopa
        deal(d, i, a, force(d, i, it.dmg), it.r)
        if (a.me && it.steal && d.stopa > before) {
          const n = Math.min(d.loot.money, it.steal)
          d.loot.money -= n
        }
        if (a.me && it.push) knock(d)
      }
      break
    }
    case 'dark':
    case 'mark': {
      emit(d, { e: 'blast', nodes: it.nodes, uid: i.uid })
      const n = force(d, i, it.dmg)
      for (const x of d.decoys.slice()) if (it.nodes.includes(x.node)) sting(d, x, n, i)
      if (it.nodes.includes(d.pos)) hurt(d, n, i)
      break
    }
    case 'train': {
      const nodes = d.nodes.filter((n) => it.rows.includes(n.layer)).map((n) => n.id)
      emit(d, { e: 'blast', nodes, uid: i.uid, train: true })
      const n = force(d, i, it.dmg)
      for (const x of d.decoys.slice()) if (nodes.includes(x.node)) sting(d, x, n, i)
      // The dispatcher is not spared either, half of the train is enough for him.
      for (const x of d.ice.slice()) if (nodes.includes(x.node)) wound(d, x, x === i ? Math.ceil(n / 2) : n, 'vlak')
      if (nodes.includes(d.pos)) hurt(d, n, i)
      break
    }
    case 'chase': {
      const a = aim(d, i)
      if (!a) break
      walk(d, i, it.steps, a.node)
      if (!d.ice.includes(i) || d.result) break
      for (let k = 0; k < (it.times ?? 1); k++) {
        const b = aim(d, i)
        if (!b || b.far > 1 || d.result) break
        deal(d, i, b, force(d, i, it.dmg))
        if (it.junk && b.me && k === 0) make(d, it.junk, 'used')
        if (it.push && b.me) knock(d)
      }
      break
    }
    case 'blink': {
      if (free(d, it.node) && !decoyAt(d, it.node)) {
        const from = i.node
        i.node = it.node
        emit(d, { e: 'move', uid: i.uid, path: [from, it.node] })
        snap(d, i)
      }
      break
    }
    case 'guard': {
      const map = reach(d, i.node)
      for (const x of d.ice)
        if (map[x.node] >= 0 && map[x.node] <= it.r) {
          x.armor += it.armor
          emit(d, { e: 'icearmor', uid: x.uid, n: it.armor })
        }
      break
    }
    case 'heal': {
      const x = iceBy(d, it.to) ?? i
      const n = Math.min(it.amount, x.max - x.hp)
      if (n > 0) {
        x.hp += n
        emit(d, { e: 'iceheal', uid: x.uid, n })
      } else {
        x.armor += it.amount
        emit(d, { e: 'icearmor', uid: x.uid, n: it.amount })
      }
      break
    }
    case 'alarm':
      raise(d, it.n)
      break
    case 'spawn': {
      for (let k = 0; k < it.n; k++) {
        const spot =
          around(d, i.node).find((n) => free(d, n) && !decoyAt(d, n)) ??
          d.nodes.find((n) => n.layer >= d.nodes[i.node].layer && free(d, n.id) && !decoyAt(d, n.id))?.id
        if (spot !== undefined) spawn(d, it.kind, spot, true)
      }
      break
    }
    case 'lock': {
      const l = d.links[it.link]
      if (l && !l.cut) {
        l.cut = 2
        emit(d, { e: 'link', i: it.link, k: 'cut' })
      }
      break
    }
    case 'web': {
      const l = d.links[it.link]
      if (l && l.web < 2) {
        l.web = 1
        emit(d, { e: 'link', i: it.link, k: 'web' })
      }
      const a = aim(d, i)
      if (a && a.far <= 1) deal(d, i, a, force(d, i, it.dmg))
      break
    }
    case 'buff':
      i.st.vykon = (i.st.vykon ?? 0) + it.n
      if (it.armor) i.armor += it.armor
      emit(d, { e: 'status', uid: i.uid, k: 'vykon', n: it.n })
      break
    case 'junk': {
      const a = aim(d, i)
      if (a && a.far <= it.r) {
        deal(d, i, a, force(d, i, it.dmg))
        if (a.me) for (let k = 0; k < it.n; k++) make(d, it.card, 'used')
      }
      break
    }
    case 'grab': {
      walk(d, i, it.steps, it.node, false)
      if (!d.ice.includes(i)) break
      const n = d.nodes[i.node]
      if (i.node === it.node && !n.done && n.need > 0 && (n.k === 'data' || n.k === 'zaznam')) {
        n.done = true
        n.robbed = true
        n.need = 0
        if (n.k === 'data') i.mem.kapsa = (i.mem.kapsa ?? 0) + n.value
        else i.mem.pamet = (i.mem.pamet ?? 0) + n.value
        emit(d, { e: 'loot', node: n.id, k: n.k, n: 0 })
      }
      break
    }
    case 'run': {
      if (!free(d, it.to) || decoyAt(d, it.to) || linkBetween(d, i.node, it.to) < 0 || d.links[linkBetween(d, i.node, it.to)].cut) break
      const from = i.node
      i.node = it.to
      emit(d, { e: 'move', uid: i.uid, path: [from, it.to] })
      snap(d, i)
      if (!d.ice.includes(i) || d.nodes[i.node].k !== 'vychod') break
      d.ice.splice(d.ice.indexOf(i), 1)
      emit(d, { e: 'away', uid: i.uid, node: i.node })
      raise(d, 2)
      dispatch(d)
      break
    }
    case 'charge':
    case 'none':
      break
  }
}

function icePhase(d: Dive) {
  for (const uid of d.ice.map((i) => i.uid)) {
    const i = iceBy(d, uid)
    if (!i || d.result) continue
    if (!ICE[i.k].solid) i.armor = 0
    if (i.st.vir) {
      const n = i.st.vir
      wound(d, i, n, 'vir', true)
      if (d.result) return
      if (!d.ice.includes(i)) continue
      if (d.rule !== 'koreny') i.st.vir = n - 1
    }
    if (i.asleep) continue
    if (i.st.zmraz) i.st.zmraz--
    else {
      perform(d, i, i.intent)
      if (i.also && !d.result && d.ice.includes(i)) perform(d, i, i.also)
    }
    if (d.result) return
    if (i.st.trhlina) i.st.trhlina--
    if (i.st.ruseni) i.st.ruseni--
    if (i.st.zmateni) i.st.zmateni--
  }
}
export function plan(d: Dive) {
  for (const i of d.ice.slice()) {
    if (i.asleep) {
      stir(d, i)
      continue
    }
    intend(d, i)
  }
}
/** Decides the next move. District rules may stretch it. */
function intend(d: Dive, i: Ice) {
  const it = ICE[i.k].plan(d, i)
  if (Array.isArray(it)) [i.intent, i.also] = it
  else {
    i.intent = it
    delete i.also
  }
  if (d.rule === 'signal') for (const x of [i.intent, i.also]) if (x?.t === 'hit') x.r++
}

// ---------------------------------------------------------------- turn

/** What happens after the player lets go, up to the first ICE move. */
function closing(d: Dive) {
  each(d, 'end', (h, n) => h.end!(d, n))
  for (const n of d.nodes)
    if (n.miner && !d.result) {
      const power = 2 + level(d, 'farma')
      const map = reach(d, n.id)
      for (const i of d.ice.slice()) if (map[i.node] >= 0 && map[i.node] <= 1) afflict(d, i, 'vir', power)
    }
  if (d.p.teplo && !d.result) {
    hurt(d, d.p.teplo, undefined, true)
    d.p.teplo--
  }
  if (d.nodes[d.pos].flood && !d.result) hurt(d, 6)
  for (const c of d.hand) if (c.k === 'prehrati' && !d.result) hurt(d, 2, undefined, true)
  if (!d.result) hurt(d, search(d), undefined, true, 'Poplach')
}
/** The hand is put away before anybody else moves. */
function tidy(d: Dive) {
  const keepAll = d.mods.includes('rem')
  const stay: Card[] = []
  for (const c of d.hand) {
    delete c.cost
    if (c.eth) d.gone.push(c)
    else if (keepAll || CARDS[c.k].keep) stay.push(c)
    else d.used.push(c)
  }
  d.hand = stay
}
export function endTurn(d: Dive) {
  if (d.result || d.ask.length) return
  closing(d)
  if (d.result) return
  tidy(d)
  if (d.goal.k === 'prenos' && d.goal.done < d.goal.need) {
    const core = d.nodes.find((n) => n.k === 'jadro')!
    const far = reach(d, d.pos, true)[core.id]
    if (far >= 0 && far <= 1) progress(d, core)
  }
  emit(d, { e: 'ice', n: d.turn })
  icePhase(d)
  arrive(d)
  if (d.result) return
  for (const [i, l] of d.links.entries())
    if (l.cut > 0 && l.cut < 90 && --l.cut === 0) emit(d, { e: 'link', i, k: 'open' })
  if (!stands(d) && d.turn > (d.mods.includes('v_prukaz2') ? 4 : d.mods.includes('v_prukaz') ? 2 : 0)) raise(d, 1)
  RULES[d.rule]?.after?.(d)
  if (d.result) return
  for (const i of d.ice.slice()) ICE[i.k].after?.(d, i)
  if (d.result) return
  plan(d)
  opening(d)
}
function opening(d: Dive) {
  d.turn++
  d.now = { ...NOW }
  d.bonus = 0
  d.last = undefined
  d.takty = d.skoky = 0
  if (d.turn > 1) {
    burst(d)
    if (d.mods.includes('srdce') || d.rule === 'tlak') d.kryti = Math.min(10, d.kryti)
    else d.kryti = 0
    if (d.p.neviditelnost) d.p.neviditelnost--
    if (d.p.ruseni) d.p.ruseni--
    if (d.p.trhlina) d.p.trhlina--
  }
  d.p.rozbeh = 0
  d.takty += d.taktyMax + d.p.takty + (d.nodes[d.pos].k === 'rele' ? 1 : 0)
  d.skoky += d.skokyMax + d.p.skoky
  const n = d.drawN + d.p.lizni
  d.p.takty = d.p.lizni = d.p.skoky = 0
  emit(d, { e: 'turn', n: d.turn })
  draw(d, n)
  for (const [k, up] of d.tape) make(d, k, 'hand', { up, cost: 0, eth: true })
  d.tape = []
  each(d, 'turn', (h, k) => h.turn!(d, k))
}

/** The paper sword: whatever cover is left after the blows bursts into the faces around. */
function burst(d: Dive) {
  const r = d.mods.includes('v_mec2') ? 2 : d.mods.includes('v_mec') ? 1 : 0
  if (!r || !d.kryti || d.result) return
  const hit = near(d, r)
  if (!hit.length) return
  blink(d, r > 1 ? 'v_mec2' : 'v_mec')
  for (const i of hit) wound(d, i, d.kryti, 'mec')
}
/** The hands do not move this turn: the watchmaker holds them, or the dial of this district got stuck again. */
export const stands = (d: Dive) => d.halted === d.turn || (d.rule === 'zavahani' && d.turn % 4 === 0)
/** The watchmaker holds the hand of the clock: nobody but the player moves this turn. */
export function halt(d: Dive): string | null {
  if (d.result || d.ask.length) return 'Teď to nejde.'
  if (d.halted) return 'Podruhé už se hodiny zastavit nedají.'
  if (!d.ice.length) return 'Není koho zastavit.'
  d.halted = d.turn
  still(d)
  emit(d, { e: 'halt' })
  return null
}
export const HALT = 3
export function still(d: Dive) {
  for (const i of d.ice) i.st.zmraz = Math.max(1, i.st.zmraz ?? 0)
}

export interface Setup {
  seed: number
  act: number
  who: Who
  deck: Card[]
  stopa: number
  mods: string[]
  mem?: Record<string, number>
  rule?: string
  hard?: number
  /** Lines ridden past the last lamp. */
  loop?: number
  /** How much ICE has grown along the line. */
  grow?: number
  boss?: string
  goal: Goal
  guest?: string
  bet?: Dive['bet']
  nodes: NetNode[]
  links: Dive['links']
  ice: { k: string; node: number; hacker?: string }[]
}
export function newDive(s: Setup): Dive {
  const d: Dive = {
    rng: rng(s.seed),
    act: s.act,
    who: s.who,
    turn: 0,
    result: '',
    nodes: s.nodes.map((n) => ({ ...n })),
    links: s.links.map((l) => ({ ...l })),
    ice: [],
    decoys: [],
    pos: 0,
    takty: 0,
    taktyMax: 3,
    skoky: 0,
    // Panther never stands still.
    skokyMax: s.who === 'panther' ? 2 : 1,
    drawN: 5,
    hand: [],
    draw: s.deck.map((c) => ({ id: c.id, k: c.k, up: c.up })),
    used: [],
    gone: [],
    kryti: 0,
    stopa: s.stopa,
    poplach: 0,
    next: [],
    p: {
      vykon: 0,
      neviditelnost: 0,
      rozbeh: 0,
      teplo: 0,
      ozvena: 0,
      ruseni: 0,
      trhlina: 0,
      minuti: 0,
      takty: 0,
      lizni: 0,
      skoky: 0,
    },
    powers: [],
    mods: s.mods.slice(),
    mem: Object.fromEntries(RIDE.filter((k) => s.mem?.[k]).map((k) => [k, s.mem![k]])),
    rule: s.rule ?? '',
    goal: { ...s.goal },
    guest: s.guest,
    bet: s.bet && { ...s.bet },
    loot: { money: 0, memories: 0, scripts: 0, files: [] },
    tape: [],
    ask: [],
    now: { ...NOW },
    sum: { skoky: 0, programy: 0, zabito: 0, stopa: 0, utoky: 0 },
    bonus: 0,
    x: 0,
    uid: 10000,
    boss: s.boss ?? '',
    hard: s.hard ?? 0,
    loop: s.loop ?? 0,
    grow: s.grow ?? 1,
    out: null,
  }
  d.nodes[0].seen = true
  shuffle(d.rng, d.draw)
  // Preinstalled programs wait on top of the pile.
  d.draw.sort((a, b) => Number(!!CARDS[a.k].start) - Number(!!CARDS[b.k].start))
  for (const { k, node, hacker } of s.ice) {
    const i = spawn(d, k, node)
    if (hacker) i.hacker = hacker
  }
  RULES[d.rule]?.setup?.(d)
  each(d, 'start', (h, n) => h.start!(d, n))
  plan(d)
  opening(d)
  return d
}

// ---------------------------------------------------------------- player actions

export function price(d: Dive, c: Card): number {
  const def = CARDS[c.k]
  let n = c.cost ?? def.cost[c.up ? 1 : 0]
  if (n < 0) return -1
  if (def.type === 'utok' && !d.now.utoky && level(d, 'instinkt')) n = Math.max(0, n - 1)
  return n
}
/** Spends every takt there is. A free copy counts them all and leaves them. */
const greedy = (c: Card) => CARDS[c.k].cost[c.up ? 1 : 0] < 0
export const range = (d: Dive, c: Card) => {
  const def = CARDS[c.k]
  const r = def.r?.[c.up ? 1 : 0] ?? 1
  return def.type === 'utok' && d.rule === 'signal' ? r + 1 : r
}
/** Every legal target of a program, or [−1] when it needs none. */
export function targets(d: Dive, c: Card): number[] {
  const def = CARDS[c.k]
  if (def.dead || !def.play) return []
  if (!def.target) return !def.ok || def.ok(d, -1, c) ? [-1] : []
  const r = range(d, c)
  const map = reach(d, d.pos, true)
  let list: number[]
  if (def.target === 'ice') list = d.ice.filter((i) => map[i.node] >= 0 && map[i.node] <= r).map((i) => i.uid)
  else if (def.target === 'uzel')
    list = d.nodes.filter((n) => map[n.id] >= 0 && map[n.id] <= r && n.id !== d.pos).map((n) => n.id)
  else
    list = d.links
      .map((l, i) => ({ l, i }))
      .filter(({ l }) => !l.cut && Math.min(...[map[l.a], map[l.b]].map((v) => (v < 0 ? 99 : v))) <= r)
      .map(({ i }) => i)
  return def.ok ? list.filter((t) => def.ok!(d, t, c)) : list
}
export function why(d: Dive, c: Card): string | null {
  const def = CARDS[c.k]
  if (def.dead || !def.play) return 'Tohle se spustit nedá.'
  const cost = price(d, c)
  if (cost > d.takty || (greedy(c) && !d.takty)) return 'Na tenhle program nemáš dost taktů.'
  if (!targets(d, c).length) return def.target ? 'V dosahu není žádný cíl.' : 'Teď by nic neudělal.'
  return null
}
export function play(d: Dive, id: number, t = -1): string | null {
  if (d.result) return 'Ponor už skončil.'
  if (d.ask.length) return 'Nejdřív vyber program.'
  const c = d.hand.find((x) => x.id === id)
  if (!c) return 'Program není v ruce.'
  const problem = why(d, c)
  if (problem) return problem
  if (!targets(d, c).includes(t)) return 'Sem ten program nedosáhne.'
  const def = CARDS[c.k]
  const cost = price(d, c)
  d.x = greedy(c) ? d.takty : cost
  d.takty -= cost < 0 ? d.takty : cost
  d.hand.splice(d.hand.indexOf(c), 1)
  emit(d, { e: 'play', k: c.k, target: t, kind: def.target ?? '' })
  let times = 1
  if (d.p.ozvena && c.k !== 'ozvena') {
    d.p.ozvena--
    times++
  }
  if (d.mods.includes('kazetak') && d.sum.programy < 2) {
    times++
    blink(d, 'kazetak')
  }
  if (d.mods.includes('pokoj31')) {
    d.mem.pokoj31 = ((d.mem.pokoj31 ?? 0) + 1) % 10
    if (!d.mem.pokoj31) {
      times++
      blink(d, 'pokoj31')
    }
  }
  if (def.type === 'trik' && !d.now.triky && level(d, 'kanal')) times++
  if (def.type === 'utok') {
    d.bonus = d.p.rozbeh
    d.p.rozbeh = 0
  }
  const up = c.up ? 1 : 0
  const n = (i: number) => def.n![i][up]
  for (let k = 0; k < times && !d.result; k++) {
    // A repeated program needs its target to still be there.
    if (k && def.target === 'ice' && !iceBy(d, t)) {
      const other = targets(d, c)[0]
      if (other === undefined) break
      def.play!({ d, c, t: other, n })
    } else if (k && def.target && def.target !== 'ice' && !targets(d, c).includes(t)) break
    else def.play!({ d, c, t, n })
    if (def.type === 'utok') d.bonus = 0
    if (k) {
      d.now.znovu++
      if (level(d, 'dozvuk')) cover(d, level(d, 'dozvuk'))
    }
  }
  d.bonus = 0
  d.now.programy++
  d.sum.programy++
  if (def.type === 'trik') d.now.triky++
  d.last = [c.k, c.up]
  if (def.type === 'utok') {
    d.now.utoky++
    d.sum.utoky++
  }
  delete c.cost
  if (def.type !== 'proces') {
    if (def.ex?.[up] || c.eth || def.type === 'smeti') {
      d.gone.push(c)
      if (!d.result) each(d, 'gone', (h, k) => h.gone!(d, k))
    } else d.used.push(c)
  }
  if (!d.result) each(d, 'card', (h, k) => h.card!(d, k, c, def))
  skim(d)
  return null
}
export function jump(d: Dive, to: number): string | null {
  const j = jumps(d).find((x) => x.to === to)
  if (!j) return 'Tam odsud neskočíš.'
  if (j.cost > d.takty) return 'Na skok nemáš takt.'
  const web = d.links[linkBetween(d, d.pos, to)]
  if (d.skoky > 0 && !calm(d) && !(j.door && j.cost === 0 && level(d, 'vsude') && !d.now.vratka)) d.skoky--
  d.takty -= j.cost
  if (web?.web && !j.door) web.web = 0
  land(d, to, j.door ? 'vratka' : 'skok')
  return null
}

function progress(d: Dive, n: NetNode) {
  if (d.goal.k === 'boss') return
  d.goal.done++
  if (d.goal.done === d.goal.need) d.goal.turn = d.turn
  emit(d, { e: 'goal', done: d.goal.done, need: d.goal.need })
  // A transfer is loud. Every finished part of it calls somebody over.
  if (d.goal.k === 'prenos' && d.goal.done < d.goal.need) call(d, d.goal.done - 1)
  if (d.goal.done >= d.goal.need && n.k === 'jadro') n.done = true
}
/** The core waits for its keys. */
export const locked = (d: Dive) => d.goal.k === 'klice' && d.goal.done < KEYS
/** There is something to download from this node, and nobody stands on it. */
export const ready = (d: Dive, n: NetNode) =>
  !n.done && n.need > 0 && !iceAt(d, n.id) && !(n.k === 'jadro' && (locked(d) || (d.goal.k !== 'jadro' && d.goal.k !== 'klice')))
/** Where the player can download from: here, or next door with a magnet. */
export function source(d: Dive): NetNode | null {
  const here = d.nodes[d.pos]
  if (ready(d, here)) return here
  if (d.mods.includes('magnet'))
    for (const m of around(d, d.pos, true)) {
      const n = d.nodes[m]
      if (ready(d, n) && n.k !== 'jadro') return n
    }
  return null
}

// ---------------------------------------------------------------- an empty network

/** Free steps to another node while nobody is watching, around the sensors where that is possible. */
export function stroll(d: Dive, to: number): number[] {
  if (!calm(d) || d.result || d.ask.length) return []
  const far = d.nodes.map(() => Infinity)
  const back: number[] = []
  far[d.pos] = 0
  const open = new Set(d.nodes.map((n) => n.id))
  while (open.size) {
    const n = [...open].reduce((a, b) => (far[b] < far[a] ? b : a))
    open.delete(n)
    if (n === to || far[n] === Infinity) break
    for (const m of around(d, n, true)) {
      const v = far[n] + 1 + (d.nodes[m].k === 'senzor' && !d.p.neviditelnost ? 50 : 0)
      if (v < far[m]) [far[m], back[m]] = [v, n]
    }
  }
  if (far[to] === Infinity || to === d.pos) return []
  const path = [to]
  while (back[path[0]] !== d.pos) path.unshift(back[path[0]])
  return path
}
export function walkTo(d: Dive, to: number): string | null {
  const path = stroll(d, to)
  if (!path.length) return 'Tam se teď dojít nedá.'
  for (const n of path) {
    const problem = jump(d, n)
    if (problem) return problem
    // Something on the way may have changed everything.
    if (!calm(d) || d.result) break
  }
  return null
}
/** What can be picked up in an empty network with the takts of this turn, the goal first. */
export function haul(d: Dive): { to: number[]; cost: number } {
  const out = { to: [] as number[], cost: 0 }
  if (!calm(d) || d.result || d.ask.length) return out
  const x = clone(d)
  while (x.takty >= workCost(x)) {
    // Only what the goal needs is worth waking a sensor for.
    const far = (n: NetNode) => {
      if (n.id === x.pos) return serves(x, n) ? 0 : 40
      const path = stroll(x, n.id)
      const loud = path.some((m) => x.nodes[m].k === 'senzor' && !x.p.neviditelnost)
      return !path.length || (loud && !serves(x, n)) ? Infinity : path.length + (serves(x, n) ? 0 : 40)
    }
    const list = x.nodes.filter((n) => ready(x, n) && far(n) < Infinity)
    if (!list.length) break
    const n = list.reduce((a, b) => (far(b) < far(a) ? b : a))
    const before = x.takty
    if ((n.id !== x.pos && walkTo(x, n.id)) || work(x)) break
    out.to.push(n.id)
    out.cost += before - x.takty
    if (!calm(x)) break
  }
  return out
}
/** It brings the goal of the dive closer. */
const serves = (d: Dive, n: NetNode) => !complete(d) && (n.k === 'jadro' || n.k === 'klic' || n.k === 'spac' || (n.k === 'zaznam' && d.goal.k === 'vymaz'))
export function collect(d: Dive): string | null {
  const { to } = haul(d)
  if (!to.length) return 'Není co sebrat.'
  for (const n of to) {
    const problem = (n === d.pos ? null : walkTo(d, n)) ?? work(d)
    if (problem) return problem
  }
  return null
}

export function workCost(d: Dive) {
  return d.mods.includes('klic404') && !d.mem.klic404 ? 0 : 1
}
export function work(d: Dive): string | null {
  if (d.result || d.ask.length) return 'Teď to nejde.'
  const n = source(d)
  if (!n) return 'Tady není co stáhnout.'
  const cost = workCost(d)
  if (cost > d.takty) return 'Na stažení nemáš takt.'
  d.takty -= cost
  if (!cost) {
    d.mem.klic404 = 1
    blink(d, 'klic404')
  }
  extract(d, n)
  return null
}
/** What a data store pays out. */
export const coins = (d: Dive, n: NetNode) => Math.round(n.value * (d.mods.includes('mince') ? 1.5 : 1))
/** One unit of download work. */
export function extract(d: Dive, n: NetNode) {
  n.need--
  d.now.stazeno++
  emit(d, { e: 'work', node: n.id, left: n.need })
  if (n.k === 'jadro' || n.k === 'klic') progress(d, n)
  if (n.need > 0) return
  n.done = true
  if (n.k === 'spac') wake(d, n)
  else if (n.k === 'data') {
    const v = coins(d, n)
    d.loot.money += v
    emit(d, { e: 'loot', node: n.id, k: n.k, n: v })
  } else if (n.k === 'cistic') {
    const sold = spare(d.stopa, n.value)
    d.loot.money += sold
    cool(d, n.value)
    emit(d, { e: 'loot', node: n.id, k: n.k, n: sold })
  } else if (n.k === 'klic') emit(d, { e: 'loot', node: n.id, k: n.k, n: 1 })
  else if (n.k === 'zaznam') {
    if (d.goal.k === 'vymaz') progress(d, n)
    else d.loot.memories += n.value
    emit(d, { e: 'loot', node: n.id, k: n.k, n: n.value })
  }
  each(d, 'loot', (h, k) => h.loot!(d, k, n))
}
export const complete = (d: Dive) => d.goal.done >= d.goal.need
/** Disconnects. Before the goal is met this is an escape: it costs trace and the loot stays behind. */
export function leave(d: Dive): string | null {
  if (d.result) return 'Ponor už skončil.'
  if (!complete(d) && d.boss) return 'Odsud se odpojit nedá.'
  if (complete(d)) finish(d, 'splneno')
  else {
    if (trapped(d)) return 'Na útěk už je pozdě.'
    const n = fee(d)
    if (n) {
      d.stopa += n
      d.sum.stopa += n
      emit(d, { e: 'hurt', n, block: 0, node: d.pos, heat: true })
    }
    d.loot = { money: 0, memories: 0, scripts: 0, files: [] }
    finish(d, 'utek')
  }
  return null
}
/** Several programs may ask at once and an answer can empty the pile of the next one. So can drawing, which shuffles the used programs away. */
export function skim(d: Dive) {
  while (d.ask.length && !d[d.ask[0].from].length) d.ask.shift()
}
export function choose(d: Dive, ids: number[]): string | null {
  const a = d.ask[0]
  if (!a) return 'Není co vybírat.'
  if (!ids.length && !a.skip) return 'Vyber program.'
  if (ids.length > a.n) return 'To je moc.'
  const pool = d[a.from]
  if (ids.some((id) => !pool.some((c) => c.id === id))) return 'Tenhle program tu není.'
  d.ask.shift()
  for (const id of ids) {
    const at = pool.findIndex((c) => c.id === id)
    const c = pool[at]
    switch (a.act) {
      case 'vratit':
        pool.splice(at, 1)
        if (d.hand.length < HAND) d.hand.push({ ...c })
        else d.used.push(c)
        break
      case 'nahrat':
        d.tape.push([c.k, c.up])
        break
      case 'vylepsit':
        pool[at] = { ...c, up: 1 }
        break
      case 'smazat':
        pool.splice(at, 1)
        d.gone.push(c)
        each(d, 'gone', (h, k) => h.gone!(d, k))
        break
      case 'kopie':
        make(d, c.k, 'hand', { up: c.up, eth: true })
        break
      case 'nahoru':
        pool.splice(at, 1)
        d.draw.push(c)
        break
    }
  }
  skim(d)
  return null
}

// ---------------------------------------------------------------- thinking ahead

export function clone(d: Dive): Dive {
  return {
    ...d,
    rng: { s: d.rng.s },
    nodes: d.nodes.map((n) => ({ ...n })),
    links: d.links.map((l) => ({ ...l })),
    ice: d.ice.map((i) => ({ ...i, st: { ...i.st }, mem: { ...i.mem } })),
    decoys: d.decoys.map((x) => ({ ...x })),
    next: d.next.map((x) => ({ ...x })),
    hand: d.hand.map((c) => ({ ...c })),
    draw: d.draw.slice(),
    used: d.used.slice(),
    gone: d.gone.slice(),
    p: { ...d.p },
    powers: d.powers.map(([k, n]) => [k, n]),
    mods: d.mods,
    mem: { ...d.mem },
    goal: { ...d.goal },
    bet: d.bet && { ...d.bet },
    loot: { ...d.loot, files: d.loot.files.slice() },
    tape: d.tape.slice(),
    ask: d.ask.slice(),
    now: { ...d.now },
    sum: { ...d.sum },
    out: null,
    tally: undefined,
  }
}
export interface Forecast {
  /** Added trace if the turn ended with the player on this node. */
  n: number
  caught: boolean
  /** A module would step in instead of the end. */
  saved: boolean
  by: Record<number, number>
  /** What the one who walks behind the player is left with. Zero means that they are lost. */
  guest?: number
}
/** The exact outcome of ending the turn, optionally from another node. Intents are
 * fixed in advance, so the promise shown to the player always holds. */
export function forecast(d: Dive, at = d.pos): Forecast {
  const c = clone(d)
  const before = c.stopa
  c.ask = []
  if (at !== d.pos && (calm(c) ? walkTo(c, at) : jump(c, at))) c.pos = at
  const follower = guest(c)
  c.tally = {}
  closing(c)
  if (!c.result) {
    tidy(c)
    icePhase(c)
  }
  if (!c.result) arrive(c)
  return {
    guest: follower && (guest(c)?.hp ?? 0),
    n: c.stopa - before,
    caught: c.result === 'odhalen',
    saved: !d.mem.matrika && !!c.mem.matrika,
    by: c.tally,
  }
}
/** True when ICE would not touch the player if the turn ended now. */
export function unaware(d: Dive, i: Ice): boolean {
  if (i.asleep || i.st.zmraz || d.p.neviditelnost || i.st.zmateni) return true
  return harmless(d, i, i.intent) && (!i.also || harmless(d, i, i.also))
}
function harmless(d: Dive, i: Ice, it: Intent): boolean {
  if (it.t === 'mark' || it.t === 'dark') return !it.nodes.includes(d.pos)
  if (it.t === 'train') return !it.rows.includes(d.nodes[d.pos].layer)
  if (it.t !== 'hit' && it.t !== 'chase' && it.t !== 'junk' && it.t !== 'web') return true
  const a = aim(d, i)
  if (!a?.me) return true
  if (it.t === 'chase') return a.far > it.steps + 1
  return a.far > (it.t === 'web' ? 1 : it.r)
}
/** Nodes this ICE can hurt at the end of the turn. */
export function zone(d: Dive, i: Ice): number[] {
  if (i.asleep || i.st.zmraz) return []
  return [...new Set([...area(d, i, i.intent), ...(i.also ? area(d, i, i.also) : [])])]
}
function area(d: Dive, i: Ice, it: Intent): number[] {
  if (it.t === 'mark' || it.t === 'dark') return it.nodes
  if (it.t === 'train') return d.nodes.filter((n) => it.rows.includes(n.layer)).map((n) => n.id)
  const r = it.t === 'hit' || it.t === 'junk' ? it.r : it.t === 'web' ? 1 : it.t === 'chase' ? it.steps + 1 : 0
  if (!r) return []
  const map = reach(d, i.node, false, it.t === 'chase')
  return d.nodes.filter((n) => map[n.id] > 0 && map[n.id] <= r).map((n) => n.id)
}
