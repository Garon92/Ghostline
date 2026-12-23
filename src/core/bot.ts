import { HALT, clone, complete, endTurn, forecast, halt, jump, jumps, locked, play, reach, redLine, source, targets, why, work, choose, leave } from './dive.ts'
import { betState } from './bets.ts'
import { RECIPES, isFused, pairOf, weld } from './fuse.ts'
import { CARDS, ICE, MODS, TUNE } from './registry.ts'
import { runScript, scriptTargets } from './scripts.ts'
import { next, rng } from './rng.ts'
import type { Card, Dive } from './types.ts'
import * as R from './run.ts'
import type { Run } from './run.ts'
import { letterBy } from '../world/letters.ts'

// A careful but short-sighted player. It is the measuring stick for the balance: people read the
// board further ahead, so its win rate is a floor and never a target.

/** How good is this position if the turn ended now. */
function value(d: Dive): number {
  if (d.result === 'odhalen') return -10000
  if (d.result === 'splneno') return 5000 - d.stopa * 4
  const f = forecast(d)
  if (f.caught) return -9000 + d.stopa
  let v = -f.n * 4 - d.stopa * 4
  const core = d.nodes.find((n) => n.k === 'jadro')
  if (d.goal.k === 'boss') {
    for (const i of d.ice) {
      const boss = ICE[i.k].rank === 'boss'
      if (boss) {
        // Hiding does not win a fight, so the patience runs out turn by turn.
        const far = reach(d, d.pos, true)[i.node]
        v -= Math.max(0, (far < 0 ? 6 : far) - 1) * Math.min(26, 1 + d.turn * 1.1)
        // Somebody measures whoever ends two turns on the same roof.
        if (i.mem.strecha === d.pos + 1) v -= 22 * d.act
      }
      v -= (i.hp + i.armor * 0.5) * (boss ? 3 : 2)
      v += Math.min(i.hp, (i.st.vir ?? 0) * 2.2) * 2.4 + (i.st.trhlina ?? 0) * 5 + (i.st.ruseni ?? 0) * 4
    }
  } else {
    let goal = 0
    if (locked(d)) {
      const map = reach(d, d.pos, true)
      const rest = d.nodes.filter((n) => n.k === 'klic' && !n.done).map((n) => (map[n.id] < 0 ? 9 : map[n.id]))
      goal = Math.min(...rest) * 9 + rest.length * 14
      v += d.goal.done * 40
    } else if (d.goal.k === 'posel') {
      const map = reach(d, d.pos, true)
      const exit = d.nodes.find((n) => n.k === 'vychod')!
      const him = d.ice.find((i) => i.k === 'posel')
      v += d.goal.done * 90
      if (him) {
        const left = reach(d, him.node)[exit.id]
        const at = him.intent.t === 'run' ? him.intent.to : him.node
        goal = Math.min(map[him.node], map[at] + 0.4) * 8 + him.hp * 1.6 + Math.max(0, 3 - left) * 6
      } else goal = Math.max(0, map[0] - 1) * 5
    } else if ((d.goal.k === 'jadro' || d.goal.k === 'klice') && core) {
      const far = reach(d, d.pos, true)[core.id]
      goal = (far < 0 ? 9 : far) * 9
      v += d.goal.done * 40
    } else if (d.goal.k === 'prenos' && core) {
      const far = reach(d, d.pos, true)[core.id]
      goal = Math.max(0, (far < 0 ? 9 : far) - 1) * 10
      v += d.goal.done * 26
    } else if (d.goal.k === 'vymaz') {
      const map = reach(d, d.pos, true)
      const rest = d.nodes.filter((n) => n.k === 'zaznam' && !n.done).map((n) => (map[n.id] < 0 ? 9 : map[n.id]))
      goal = (rest.length ? Math.min(...rest) : 0) * 9 + rest.length * 8
      v += d.goal.done * 34
    } else if (d.goal.k === 'pasazer') {
      const map = reach(d, d.pos, true)
      const g = d.decoys.find((x) => x.guest)
      if (g) {
        goal = (map[0] < 0 ? 9 : map[0]) * 11
        // Whoever would not live through the turn is better left asleep.
        v += f.guest ? 70 + Math.min(f.guest, 30) * 1.1 : -12
      } else {
        const bed = d.nodes.find((n) => n.k === 'spac')!
        goal = (map[bed.id] < 0 ? 9 : map[bed.id]) * 9
      }
    }
    if (complete(d)) v += 90
    // Nobody waits in the shadow for ever.
    else v -= goal * (1 + Math.max(0, d.turn - 5) * 0.14)
    if (d.bet) {
      const at = betState(d)
      v += at === 'won' ? 12 : at === 'lost' ? -12 : 0
      if (d.bet.k === 'zpatky' && complete(d)) v -= Math.max(0, reach(d, d.pos, true)[0]) * 3
      if (d.bet.k === 'bajt' && at !== 'lost') v -= d.nodes.filter((n) => n.k === 'data' && !n.done).length * 7
    }
    v -= d.poplach * 2.2
    // Loot in the bag is worth something, loot next door a little less.
    v += d.loot.money * 0.45 + d.loot.memories * 9
    for (const i of d.ice) {
      // A hacker is a prize, not only an obstacle.
      v -= (i.hp + i.armor * 0.4) * (i.hacker ? 1.5 : 0.75) + (i.hacker ? 60 : 5)
      v += Math.min(i.hp, (i.st.vir ?? 0) * 2.2) * 0.7 + (i.st.trhlina ?? 0) * 1.4 + (i.st.ruseni ?? 0) * 1.6
      if (i.st.zmraz) v += 5
    }
    v += d.nodes.filter((n) => n.miner).length * 4
    // Somebody is coming. A lock on the door is worth a little, an open one costs a little.
    v -= d.next.length * 4
  }
  v += d.p.vykon * 9 + d.powers.reduce((s, [, n]) => s + 10 + n, 0) + (d.taktyMax - 3) * 25 + (d.skokyMax - 1) * 12
  v += d.nodes.filter((n) => n.door).length * 2.5 + d.decoys.reduce((s, x) => s + (x.guest ? 0 : Math.min(12, x.hp) * 0.25), 0)
  v += d.takty * 1.2 + d.skoky * 0.8 + d.hand.length * 0.6 + d.tape.length * 5 - d.p.teplo * 3
  v += d.p.ozvena * 6 + (d.p.neviditelnost ? 2 : 0)
  return v
}

export interface Act {
  do: (d: Dive) => void
  /** "card:target", "jump:node", "work" or "script:name" */
  tag: string
  /** The card in hand and the target of a card or of a script. */
  id?: number
  t?: number
  toll?: number
}
function options(d: Dive, scripts: string[] = []): Act[] {
  const list: Act[] = []
  const seen = new Set<string>()
  for (const c of d.hand) {
    const key = c.k + c.up + (c.cost ?? '')
    if (seen.has(key) || why(d, c)) continue
    seen.add(key)
    for (const t of targets(d, c)) list.push({ do: (x) => void play(x, c.id, t), tag: c.k + ':' + t, id: c.id, t })
  }
  for (const j of jumps(d)) if (j.cost <= d.takty) list.push({ do: (x) => void jump(x, j.to), tag: 'jump:' + j.to, t: j.to })
  if (source(d)) list.push({ do: (x) => void work(x), tag: 'work' })
  // A script is gone for good, so it has to change something.
  const toll = d.boss ? 9 : d.ice.some((i) => i.hacker) ? 14 : d.stopa > 70 ? 12 : 26
  for (const k of new Set(scripts))
    for (const t of scriptTargets(d, k)) list.push({ do: (x) => void runScript(x, k, t), tag: 'script:' + k, t, toll })
  return list
}
/** Resolves a pending choice in the most sensible way without looking ahead. */
export function answer(d: Dive) {
  while (d.ask.length && !d.result) {
    const a = d.ask[0]
    const pool = d[a.from]
    const worth = (c: Card) => {
      const def = CARDS[c.k]
      return def.type === 'smeti' ? -10 : def.rare * 3 + c.up * 2 + (def.type === 'utok' ? 1 : 0) + def.cost[0]
    }
    const sorted = pool
      .filter((c) => a.act !== 'vylepsit' || !c.up)
      .sort((x, y) => worth(y) - worth(x) || x.id - y.id)
    const c = a.act === 'smazat' || a.act === 'nahoru' ? sorted[sorted.length - 1] : sorted[0]
    if (!c || choose(d, [c.id])) d.ask.shift()
  }
}

export interface Trace {
  turns: number
  steps: number
}
/** The best thing to do right now, or null when it is time to end the turn. */
export function think(d: Dive, scripts: string[] = []): Act | null {
  const now = value(d)
  let best = now + 0.4
  let pick: Act | null = null
  for (const a of options(d, scripts)) {
    const x = clone(d)
    a.do(x)
    answer(x)
    let v = value(x) - (a.toll ?? 0)
    // One more look for jumps: they rarely pay off on their own.
    if (a.tag.startsWith('jump') && !x.result) {
      let deep = v
      for (const b of options(x)) {
        if (b.tag.startsWith('jump')) continue
        const y = clone(x)
        b.do(y)
        answer(y)
        deep = Math.max(deep, value(y) - 0.5)
      }
      v = Math.max(v, deep)
    }
    if (v > best) {
      best = v
      pick = a
    }
  }
  return pick
}
/** Plays the dive to the end. */
export function solve(d: Dive, limit = 40, trace?: Trace, scripts: string[] = [], purse = { min: 0 }): Dive {
  let greed = 0
  while (!d.result && d.turn < limit) {
    for (let step = 0; step < 24 && !d.result; step++) {
      answer(d)
      const pick = think(d, scripts)
      if (!pick) break
      pick.do(d)
      if (pick.tag.startsWith('script:')) scripts.splice(scripts.indexOf(pick.tag.slice(7)), 1)
      answer(d)
      if (trace) trace.steps++
    }
    if (d.result) break
    if (complete(d)) {
      // Stay for the caches only while it costs next to nothing.
      const rest = d.nodes.filter((n) => !n.done && n.need > 0 && n.k !== 'jadro').length
      const risk = forecast(d).n
      const duel = d.ice.find((i) => i.hacker)
      const close = !!duel && duel.hp < 40 && d.stopa < 60
      // One more turn is fine when it wins the duel or the bet and hurts little.
      const near = close || d.bet && betState(d) === 'live' && (d.bet.k === 'cisto' ? d.ice.length === 1 : d.bet.k === 'bajt' ? d.nodes.filter((n) => n.k === 'data' && !n.done).length < 2 : d.bet.k === 'zpatky' || (d.bet.k === 'cervena' && d.bet.n - d.poplach < 3))
      if (near ? risk > (close ? 14 : 7) || greed++ > 5 : !rest || risk > 5 || d.poplach >= 7 || d.stopa > 70 || greed++ > 3) {
        leave(d)
        break
      }
    }
    // A few minutes stop the clock when the next blow would be too much.
    if (purse.min >= HALT && !d.halted && forecast(d).n >= (d.stopa > 60 ? 12 : 20) && !halt(d)) purse.min -= HALT
    // Running away beats being found.
    if (!d.boss && !complete(d)) {
      const f = forecast(d)
      // The door closes sooner than the net: whoever waits one turn too long cannot get out any more.
      const late = d.stopa + f.n + TUNE.flee * (d.poplach + 1) >= 100
      // A search with nothing to show for it only gets worse, so there is a moment to give up.
      const lost = d.poplach > redLine(d) + 2 + d.goal.done * 2
      if ((f.caught || late || lost) && !leave(d)) break
    } else if (forecast(d).caught && !d.boss && !leave(d)) break
    endTurn(d)
    if (trace) trace.turns++
  }
  if (!d.result) leave(d)
  if (!d.result) d.result = 'odhalen'
  return d
}

// ---------------------------------------------------------------- the whole ride

const CORE: Record<string, RegExp> = {
  vir: /Vir/,
  klam: /klam/i,
  vratka: /vrátk/i,
  skok: /skok/i,
  teplo: /Tepl/,
  tezak: /těžák/i,
  ozvena: /dvakrát|nahra|kopi/i,
}
/** Taste for one program: rarity, fit with the deck and a bit of a mood. */
export function taste(run: Run, c: Card, mood = 0): number {
  const def = CARDS[c.k]
  if (def.type === 'smeti') return -50
  let v = [0, 10, 14, 19][def.rare] + c.up * 3 + mood
  const text = run.deck.map((x) => CARDS[x.k].text).join(' ')
  for (const re of Object.values(CORE)) if (re.test(def.text)) v += Math.min(5, (text.match(new RegExp(re, 'gi')) ?? []).length * 0.8)
  const same = run.deck.filter((x) => x.k === c.k).length
  if (def.type === 'proces') v -= same * 9
  v -= Math.max(0, run.deck.length - 14) * 0.9
  const attacks = run.deck.filter((x) => CARDS[x.k].type === 'utok' && CARDS[x.k].rare).length
  if (def.type === 'utok' && attacks < 4) v += 4
  return v
}
/** The pair which saves the most takts and clears the most clutter. */
export function bestWeld(run: Run): [number, number] | null {
  let pick: [number, number] | null = null
  let top = -Infinity
  for (const a of run.deck)
    for (const id of R.matches(run, a.id)) {
      const b = run.deck.find((c) => c.id === id)!
      const [x, y] = [CARDS[a.k], CARDS[b.k]]
      const w = CARDS[weld(a, b).k]
      const cost = (c: Card) => Math.max(0, CARDS[c.k].cost[c.up ? 1 : 0])
      const saved = cost(a) + cost(b) - Math.max(0, w.cost[a.up && b.up ? 1 : 0])
      // Reach lost by the longer half hurts, a one-shot which drags a good program away hurts more.
      const lost = x.target && y.target ? Math.abs((x.r?.[0] ?? 1) - (y.r?.[0] ?? 1)) * 3 : 0
      const once = !!x.ex?.[0] !== !!y.ex?.[0] ? 12 : 0
      const v = saved * 14 + (taste(run, a) + taste(run, b)) * 0.25 + (RECIPES[pairOf(a.k + '+' + b.k)] ? 9 : 0) - lost - once
      if (v > top) {
        top = v
        pick = [a.id, b.id]
      }
    }
  return pick
}
const worst = (run: Run) =>
  run.deck
    .slice()
    .sort((a, b) => cut(a) - cut(b) || a.id - b.id)[0]
const cut = (c: Card) => (CARDS[c.k].type === 'smeti' ? -9 : isFused(c.k) ? 40 : c.k === 'step' ? c.up * 2 : c.k === 'kryt' ? 1 + c.up * 2 : 9 + CARDS[c.k].rare)
const best = (run: Run) =>
  run.deck
    .filter((c) => !c.up && CARDS[c.k].type !== 'smeti')
    .sort((a, b) => CARDS[b.k].rare - CARDS[a.k].rare || (a.k === 'step' ? 1 : 0) - (b.k === 'step' ? 1 : 0))[0]
function settle(run: Run, r: ReturnType<typeof rng>) {
  while (run.picks.length) {
    const p = run.picks[0]
    let id: number | null = null
    if (p.act === 'karta') id = p.cards!.slice().sort((a, b) => taste(run, b, next(r) * 5) - taste(run, a, next(r) * 5))[0]?.id ?? null
    else if (p.act === 'vylepsit') id = best(run)?.id ?? null
    else if (p.act === 'smazat') id = worst(run)?.id ?? null
    else id = run.deck.slice().sort((a, b) => CARDS[b.k].rare - CARDS[a.k].rare)[0].id
    if (R.resolve(run, id)) run.picks.shift()
  }
}
export interface Log {
  act: number
  col: number
  k: string
  stopa: number
  before: number
  turns: number
  result: string
  goal: string
  ice: string
  /** The bet and how it ended. */
  bet: string
  paid: boolean
}
export interface Ride {
  run: Run
  log: Log[]
}
/** Rides until the end of the line or until somebody finds out. */
export function ride(run: Run, seed = run.seed, until: (run: Run) => boolean = () => false): Ride {
  const r = rng(seed ^ 0x5bd1e995)
  const log: Log[] = []
  for (let guard = 0; guard < 400 && run.stage !== 'konec' && !until(run); guard++) {
    settle(run, r)
    switch (run.stage) {
      case 'dar':
        R.gift(run, 1)
        break
      case 'mapa': {
        const list = R.ways(run)
        const hurt = run.stopa
        const want = (id: number): number => {
          const s = run.map[id]
          let v = { server: 10, elita: hurt < 42 ? 16 : -8, vysilani: 11, trh: run.money > 110 ? 15 : 5, utociste: hurt > 45 ? 24 : 7, nalez: 12, depo: 13, boss: 0 }[s.k]
          if (s.goal === 'pasazer') v += hurt < 50 ? 2 : -4
          if (s.next.length && s.col < R.COLS) v += Math.max(...s.next.map(want)) * 0.6
          return v
        }
        const toll = (id: number) => (list.includes(id) ? 0 : 6 + Math.max(0, 7 - run.min))
        const scored = [...list, ...R.leaps(run)].map((id) => ({ id, v: want(id) - toll(id) + next(r) * 3 })).sort((a, b) => b.v - a.v)
        R.travel(run, scored[0].id)
        break
      }
      case 'ponor': {
        const d = run.dive!
        const before = d.stopa
        const ice = d.ice.map((i) => i.k).join('+')
        solve(d, 40, undefined, run.scripts, run)
        log.push({
          act: run.act,
          col: R.station(run)!.col,
          k: R.station(run)!.k,
          stopa: d.stopa,
          before,
          turns: d.turn,
          result: d.result,
          goal: d.goal.k,
          ice,
          bet: d.bet?.k ?? '',
          paid: d.result === 'splneno' && betState(d) === 'won',
        })
        R.surface(run)
        break
      }
      case 'odmena': {
        const w = run.reward!
        R.takeMoney(run)
        for (const k of w.scripts.slice()) R.takeScript(run, k)
        R.takeUp(run)
        if (w.one) {
          const k = w.mods.filter((m) => m !== 'baterie' && m !== 'jizdenka')[0] ?? w.mods[0]
          if (k) R.takeMod(run, k)
        } else for (const k of w.mods.slice()) R.takeMod(run, k)
        settle(run, r)
        if (w.cards) {
          const top = () => w.cards!.map((x) => ({ x, v: taste(run, x, next(r) * 6) })).sort((a, b) => b.v - a.v)[0]
          let c = top()
          if (c && c.v < 14 && run.min > 5 && !R.reroll(run)) c = top()
          if (c && c.v > 9) R.takeCard(run, c.x.id)
        }
        R.depart(run)
        break
      }
      case 'trh': {
        const s = run.shop!
        if (s.remove <= run.money && run.deck.some((c) => c.k === 'step' && !c.up)) R.erase(run)
        settle(run, r)
        const list: { v: number; go: () => unknown }[] = [
          ...s.mods.map((m, i) => ({ v: (30 + ({ 1: 0, 2: 8, 3: 16 }[MODS[m.k].rare as 1] ?? 0)) / m.price, go: () => R.buy(run, 'mod', i) })),
          ...s.cards.map((c, i) => ({ v: (taste(run, c.c) * 1.1) / c.price, go: () => R.buy(run, 'card', i) })),
          ...s.scripts.map((c, i) => ({ v: 9 / c.price, go: () => R.buy(run, 'script', i) })),
        ].sort((a, b) => b.v - a.v)
        for (const x of list) if (x.v > 0.2) x.go()
        if (s.ally && !run.ally) R.hire(run)
        settle(run, r)
        R.depart(run)
        break
      }
      case 'utociste':
        if (run.stopa > 34 && R.comfort(run)) R.rest(run, 'spat')
        else R.rest(run, 'vylepsit')
        if (run.mods.includes('prevoznik') || run.min > 4) R.rest(run, run.rested!.includes('spat') ? 'vylepsit' : 'spat')
        settle(run, r)
        R.depart(run)
        break
      case 'depo': {
        const pair = bestWeld(run)
        if (!pair || R.press(run, pair[0], pair[1])) R.scrap(run)
        else if (run.press!.left || run.min > 5) {
          const again = bestWeld(run)
          if (again) R.press(run, again[0], again[1])
        }
        R.depart(run)
        break
      }
      case 'nalez':
        R.find(run, run.finds?.[0] ?? null)
        settle(run, r)
        R.depart(run)
        break
      case 'vysilani': {
        const b = run.letter!
        while (b.step < 2) {
          const l = letterBy(b.id)
          const codes = b.step ? l.b : l.a
          const worth = (code: string) => {
            if (!R.able(run, code)) return -99
            let v = next(r) * 4
            for (const t of code.split(' ')) {
              if (t.startsWith('s-')) v += Math.min(run.stopa, Number(t.slice(2))) * (run.stopa > 45 ? 1.4 : 0.7)
              else if (t.startsWith('s+')) v -= Number(t.slice(2)) * 1.2
              else if (t.startsWith('kc')) v += Number(t.slice(2)) * 0.18
              else if (t === 'up1' || t === 'dup1') v += 8
              else if (t === 'del1') v += 9
              else if (t.startsWith('pick') || /^c\d/.test(t)) v += 7 + Number(/\d/.exec(t)![0]) * 2
              else if (t.startsWith('m:') || /^m\d/.test(t)) v += 15
              else if (t.startsWith('x')) v += 5 * Number(t[1])
              else if (t.startsWith('mem')) v += 4 * Number(t.slice(3))
              else if (t.startsWith('j:')) v -= 7
            }
            return v
          }
          const i = [0, 1, 2].map((n) => ({ n, v: worth(codes[n]) })).sort((x, y) => y.v - x.v)[0].n
          if (R.reply(run, i)) break
          settle(run, r)
        }
        R.depart(run)
        break
      }
    }
  }
  return { run, log }
}
