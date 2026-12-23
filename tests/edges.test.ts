// Corners of the rules which only a stubborn player finds. Each of them was broken once.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CARDS,
  ICE,
  TUNE,
  around,
  calm,
  choose,
  clone,
  endTurn,
  fee,
  forecast,
  halves,
  iceBy,
  jump,
  jumps,
  known,
  leave,
  misfit,
  newDive,
  play,
  reach,
  rewind,
  skim,
  source,
  spawn,
  targets,
  trapped,
  weld,
  why,
  work,
  cardText,
  cardBits,
  plain,
  type Card,
  type Dive,
  type Who,
} from '../src/core/index.ts'
import { WHO, finish, freshMeta, stamps } from '../src/core/meta.ts'
import { encounter, network, place } from '../src/core/net.ts'
import { pick, rng, roll } from '../src/core/rng.ts'
import { arrival, chart, depart, dive, effect, newRun, onward, reroll, resolve, score, surface, takeUp, type Run } from '../src/core/run.ts'
import { hackers } from '../src/world/hackers.ts'
import { parse } from '../src/view/save.ts'

const printed = Object.keys(CARDS).filter((k) => !k.includes('+') && CARDS[k].type !== 'smeti' && CARDS[k].play)
const own = (who: Who) => printed.filter((k) => CARDS[k].who === who || CARDS[k].who === '*')
function board(seed: number, o: Partial<Parameters<typeof newDive>[0]> = {}): Dive {
  const r = rng(seed)
  const act = o.act ?? 1 + (seed % 3)
  const net = network(r, act, 4, o.goal?.k ?? 'jadro')
  return newDive({ seed, act, who: 'zero', deck: [], stopa: 0, mods: [], goal: { k: 'jadro', need: 4, done: 0 }, ...net, ice: place(r, net, encounter(r, act, 1)), ...o })
}
const card = (id: number, k: string, up = 0): Card => ({ id, k, up })
/** Any legal move. Questions are answered from what is really on offer, exactly as on the screen. */
function fumble(d: Dive, r: ReturnType<typeof rng>, moves: number, each: (d: Dive) => void = () => {}) {
  for (let m = 0; m < moves && !d.result; m++) {
    each(d)
    if (d.ask.length) {
      const pool = d[d.ask[0].from]
      assert.ok(pool.length, 'a question with nothing to choose from')
      assert.equal(choose(d, [pick(r, pool).id]), null)
      continue
    }
    const x = roll(r, 10)
    const c = d.hand.length ? pick(r, d.hand) : undefined
    if (x < 7 && c && !why(d, c)) assert.equal(play(d, c.id, pick(r, targets(d, c))), null)
    else if (x < 8) {
      const j = jumps(d).filter((y) => y.cost <= d.takty)
      if (j.length) jump(d, pick(r, j).to)
    } else if (x < 9 && source(d)) work(d)
    else endTurn(d)
  }
}

test('A question always has an answer, also when several programs ask at once', () => {
  for (let i = 1; i <= 160; i++) {
    const r = rng(i * 77)
    const who = WHO[i % 4]
    const deck: Card[] = []
    while (deck.length < 9) {
      const [a, b] = [0, 1].map((id): Card => ({ id, k: pick(r, own(who)), up: roll(r, 2) }))
      if (roll(r, 3) && !misfit(a, b)) deck.push({ ...weld(a, b), id: deck.length + 1 })
      else deck.push({ ...a, id: deck.length + 1 })
    }
    const d = board(i, { who, deck, mods: ['kazetak'] })
    d.taktyMax = 6
    fumble(d, r, 90)
  }
  // The one which used to lock the game: two questions and a single program in the pile.
  const d = board(3, { who: 'echo' })
  d.hand = [{ id: 1, k: weld({ id: 1, k: 'pretocit', up: 0 }, { id: 2, k: 'archiv', up: 0 }).k, up: 0 }]
  d.used = [{ id: 5, k: 'kryt', up: 0 }]
  d.draw = []
  d.takty = 5
  assert.equal(play(d, 1), null)
  while (d.ask.length) assert.equal(choose(d, [d[d.ask[0].from][0].id]), null)
  // Somebody may have saved a ride which was already stuck.
  const stuck = board(4)
  stuck.used = []
  stuck.ask = [{ act: 'kopie', from: 'used', n: 1 } as Dive['ask'][0]]
  skim(stuck)
  assert.equal(stuck.ask.length, 0)
})
test('A move taken back never happened, and nothing which the pile has shown can be taken back', () => {
  const plainly = (d: Dive) => JSON.parse(JSON.stringify({ ...d, out: null, tally: undefined }))
  let [back, shown] = [0, 0]
  for (let i = 1; i <= 120; i++) {
    const r = rng(i * 131)
    const who = WHO[i % 4]
    const deck = Array.from({ length: 14 }, (_, id) => card(id + 1, pick(r, own(who)), roll(r, 2)))
    const d = board(i, { who, deck, mods: i % 3 ? [] : ['kazetak', 'magnet', 'pokoj31'] })
    let before: Dive | undefined
    fumble(d, r, 60, () => {
      if (before && known(before, d)) {
        back++
        const again = clone(d)
        rewind(again, before)
        assert.deepEqual(plainly(again), plainly(before))
        assert.deepEqual(forecast(again), forecast(before))
        // Going back must not tie the two states together.
        if (again.ice[0]) again.ice[0].hp = -7
        assert.ok(!before.ice.some((x) => x.hp === -7))
      } else if (before) shown++
      // The hand grows only by programs which nobody had to look for.
      if (before && known(before, d)) assert.ok(d.hand.every((c) => !before!.draw.some((x) => x.id === c.id)))
      before = clone(d)
    })
  }
  assert.ok(back > 800 && shown > 300, `${back} moves back, ${shown} for good`)
})
test('Both halves of every weld have something to do', { timeout: 60_000 }, () => {
  const calls: string[] = []
  const back: [string, NonNullable<(typeof CARDS)[string]['play']>][] = []
  for (const k of printed) {
    const old = CARDS[k].play!
    back.push([k, old])
    CARDS[k].play = (x) => (calls.push(k), old(x))
  }
  try {
    const boards = Array.from({ length: 34 }, (_, i) => {
      const d = board(i + 1, { act: 1 + (i % 3), who: WHO[i % 4] })
      const r = rng(i)
      for (let s = 0; s < i % 7 && !d.result; s++) {
        const j = jumps(d)
        if (j.length && roll(r, 3)) jump(d, pick(r, j).to)
        else endTurn(d)
      }
      d.takty = 9
      d.stopa = 20
      d.powers = []
      for (const k of ['step', 'kryt', 'ping']) for (const pile of ['hand', 'used', 'draw'] as const) d[pile].push({ id: ++d.uid, k, up: 0 })
      if (i % 2) for (const n of d.nodes.slice(0, 3)) n.miner = true
      if (i % 3) for (const n of d.nodes.slice(1, 4)) n.door = n.seen = true
      const empty = d.nodes.find((n) => n.id !== d.pos && !d.ice.some((x) => x.node === n.id))
      if (i % 4 && empty) d.decoys.push({ uid: ++d.uid, node: empty.id, hp: 9 })
      for (const x of d.ice) Object.assign(x.st, i % 5 ? { vir: 2 } : {})
      return d
    }).filter((d) => !d.result)
    let welds = 0
    for (const who of WHO)
      for (const a of own(who))
        for (const b of own(who)) {
          const [x, y] = [a, b].map((k, id): Card => ({ id, k, up: 0 }))
          if (misfit(x, y) || CARDS[a].type === 'proces') continue
          const w = weld(x, y)
          if (w.k !== a + '+' + b) continue
          welds++
          let used = false
          for (const now of boards) {
            const c = { id: 99999, ...w }
            const base = clone(now)
            base.hand.push(c)
            if (why(base, c)) continue
            for (const t of targets(base, c).slice(0, 6)) {
              const d = clone(base)
              calls.length = 0
              if (play(d, 99999, t)) continue
              const [p, q] = halves(w.k)
              used ||= p.k === q.k ? calls.filter((k) => k === p.k).length > 1 : calls.includes(p.k) && calls.includes(q.k)
              if (used) break
            }
            if (used) break
          }
          assert.ok(used, `${a} + ${b} never does both`)
        }
    assert.ok(welds > 3000, String(welds))
  } finally {
    for (const [k, old] of back) CARDS[k].play = old
  }
})
test('A weld with a leap strikes only where the leap can land', () => {
  let seen = 0
  for (let i = 1; i < 260; i++) {
    const d = board(i, { who: 'panther' })
    const map = reach(d, d.pos, true)
    const foe = d.ice.find((x) => map[x.node] === 3)
    if (!foe) continue
    for (const n of around(d, foe.node)) if (n !== d.pos && !d.ice.some((x) => x.node === n)) spawn(d, 'ulomek', n)
    d.takty = 9
    d.hand = [
      { id: 1, k: 'vypad', up: 0 },
      { id: 2, k: 'vypad+roztrhat', up: 0 },
      { id: 3, k: 'vypad+kryt', up: 0 },
    ]
    const [leap, both, cover] = d.hand.map((c) => targets(d, c).includes(foe.uid))
    if (leap) continue
    seen++
    assert.equal(both, false)
    assert.equal(cover, true, 'a half without a target still works')
  }
  assert.ok(seen > 5, String(seen))
})
test('Riding on behind the last lamp never spoils what has been won', () => {
  const run = newRun({ seed: 12, who: 'zero' })
  run.act = 3
  run.map = chart(run)
  run.at = run.map.length - 1
  Object.assign(run, { stopa: 12, money: 80, stage: 'odmena', reward: { money: 0, memories: 0, mods: [], scripts: [], boss: true } })
  depart(run)
  assert.ok(run.won && run.finale)
  const points = score(run)
  const earned = (r: Run) => stamps.filter((s) => s.ok(freshMeta(), r)).map((s) => s.id)
  assert.ok(earned(run).includes('cisty'))
  onward(run)
  for (let i = 0; i < 25; i++) run.deck.push({ id: 1000 + i, k: 'step', up: 0 })
  Object.assign(run, { stopa: 100, money: 0, stage: 'konec', killer: 'Poplach' })
  assert.ok(score(run) >= points)
  assert.deepEqual(arrival(run), { stopa: 12, money: 80, deck: 10 })
  const now = earned(run)
  assert.ok(now.includes('cisty') && !now.includes('tesne') && !now.includes('tezky') && !now.includes('chudy'))
  assert.ok(finish(freshMeta(), run, 0).score >= points)
})
test('The programs behind the last lamp stay rare after they are exchanged', () => {
  for (let seed = 1; seed < 40; seed++) {
    const run = newRun({ seed, who: WHO[seed % 4] })
    run.act = 3
    run.finale = run.won = true
    run.min = 5
    onward(run)
    assert.equal(reroll(run), null)
    assert.ok(run.reward!.cards!.every((c) => CARDS[c.k].rare === 3))
  }
})
test('Whoever has been beaten does not wait again', () => {
  for (const h of hackers.filter((x) => x.power > 5).slice(0, 12)) {
    const run = newRun({ seed: h.power * 31, who: 'koi', nemesis: h.name })
    run.act = 3
    assert.ok(chart(run).some((s) => s.hacker === h.name), 'a debt is waiting')
    run.stats.elites.push(h.name)
    for (run.act = 3; run.act < 7; run.act++) assert.ok(!chart(run).some((s) => s.hacker === h.name))
  }
})
test('A beaten hacker leaves tools, covers the tracks and gives a choice of modules', () => {
  const run = newRun({ seed: 5, who: 'panther' })
  const s = run.map.find((x) => x.k === 'elita')!
  run.at = s.id
  run.stopa = 30
  run.dive = dive(run)
  run.dive.ice = []
  run.dive.goal.done = run.dive.goal.need
  run.dive.result = 'splneno'
  surface(run)
  const w = run.reward!
  assert.equal(w.hacker, s.hacker)
  assert.ok(run.stopa <= 22 && w.swept === 8)
  assert.ok(w.one && w.mods.length === 2 && w.up)
  takeUp(run)
  assert.equal(run.picks[0].act, 'vylepsit')
  const c = run.deck.find((x) => !x.up)!
  assert.equal(resolve(run, c.id), null)
  assert.ok(c.up && !w.up)
  takeUp(run)
  assert.equal(run.picks.length, 0, 'only once')
})
test('A promise with nothing left to choose from does not hold the ride', () => {
  const run = newRun({ seed: 9, who: 'zero' })
  for (const c of run.deck.slice(1)) c.up = 1
  effect(run, 'up1 up1', rng(1))
  assert.equal(run.picks.length, 2)
  assert.equal(resolve(run, run.deck[0].id), null)
  assert.equal(run.picks.length, 0)
  effect(run, 'up1', rng(1))
  assert.equal(run.picks.length, 0)
})
test('Help comes by the same rules whoever calls it', () => {
  const setup = (mods: string[], hard = 0) => {
    const d = board(8, { mods, hard, act: 2, goal: { k: 'prenos', need: 3, done: 0 } })
    d.ice = []
    d.next = []
    d.pos = d.nodes.find((n) => n.k === 'jadro')!.id
    endTurn(d)
    return d
  }
  assert.equal(setup([]).next.length, 1)
  assert.equal(setup(['dozor']).next.length, 0, 'the first one got lost')
  assert.equal(setup([], 8).next.length, 2, 'on a hard closure nobody comes alone')
})
test('A network without ICE is free to walk, cobwebs or not', () => {
  const d = board(2)
  for (const l of d.links) l.web = 1
  d.ice = []
  d.skoky = d.takty = 0
  assert.ok(calm(d))
  assert.ok(jumps(d).length && jumps(d).every((j) => j.cost === 0))
})
test('A free copy of a program which spends everything still counts the takty', () => {
  const d = board(6, { act: 1 })
  const i = spawn(d, 'hlidka', around(d, d.pos).find((n) => !d.ice.some((x) => x.node === n))!)
  i.hp = i.max = 200
  d.takty = 3
  d.hand = [{ id: 1, k: 'hrubasila', up: 0, cost: 0 }]
  assert.equal(play(d, 1, i.uid), null)
  assert.equal(d.takty, 3)
  assert.equal(200 - iceBy(d, i.uid)!.hp, 18)
})
test('The forecast holds even when kills in the last moment draw programs', () => {
  for (let i = 1; i <= 90; i++) {
    const r = rng(i)
    const deck = Array.from({ length: 9 }, (_, id): Card => ({ id: id + 1, k: pick(r, own('koi')), up: 0 }))
    const d = board(i, { who: 'koi', deck, mods: ['scena', 'klec', 'v_mec'], act: 1 })
    fumble(d, r, 40, (x) => {
      if (x.ask.length) return
      const f = forecast(x)
      const y = clone(x)
      const before = y.stopa
      endTurn(y)
      if (y.result !== 'odhalen') assert.equal(y.stopa - before, f.n, 'seed ' + i)
    })
  }
})
test('A program from the press prints what it deals', () => {
  const d = board(6, { who: 'panther', act: 1 })
  const i = spawn(d, 'hlidka', around(d, d.pos).find((n) => !d.ice.some((x) => x.node === n))!)
  i.hp = i.max = 200
  d.powers = [['drapy', 3]]
  d.takty = 9
  const c = { id: 1, k: 'drap+drap', up: 0 }
  d.hand = [c]
  const numbers = plain(cardBits(c, d, i.uid)).match(/\d+/g)!.map(Number)
  const bare = cardText(c).match(/\d+/g)!.map(Number)
  assert.deepEqual(numbers.slice(0, 2), bare.slice(0, 2).map((n) => n + 3))
  assert.equal(play(d, 1, i.uid), null)
  assert.equal(200 - i.hp, numbers[0] + numbers[1])
})
test('Panther measures whoever stays on one roof', () => {
  const run = newRun({ seed: 1, who: 'zero' })
  const s = run.map[run.map.length - 1]
  s.boss = 'panther'
  run.at = s.id
  const d = dive(run)
  const i = d.ice[0]
  assert.match(ICE.panther.note!(d, i)!, /Když skončíš tah tady/)
  assert.equal(i.mem.meri, 0)
  endTurn(d)
  assert.equal(i.mem.meri, 1, 'nobody moved')
  assert.match(ICE.panther.note!(d, i)!, /Změřila/)
  d.ice = [i]
  jump(d, jumps(d)[0].to)
  endTurn(d)
  assert.equal(i.mem.meri, 0)
})
test('A ride which got stuck in an older version opens again', () => {
  const run = newRun({ seed: 21, who: 'echo' })
  run.stage = 'ponor'
  run.at = 0
  run.dive = dive(run)
  run.dive.used = []
  run.dive.ask = [{ act: 'kopie', from: 'used', n: 1 } as Dive['ask'][0]]
  const back = parse(JSON.stringify({ v: 6, meta: freshMeta(), run, settings: {} })).run!
  assert.equal(back.dive!.ask.length, 0)
})
test('Running away costs what the network knows and one day it is too late', () => {
  const calmly = board(12)
  calmly.stopa = 40
  calmly.poplach = 0
  assert.equal(leave(calmly), null)
  assert.equal(calmly.stopa, 40, 'nobody has noticed anything yet')
  const d = board(12)
  Object.assign(d, { stopa: 40, poplach: 6 })
  d.loot.money = 25
  const price = fee(d)
  assert.equal(price, 6 * TUNE.flee)
  assert.equal(leave(d), null)
  assert.equal(d.stopa, 40 + price)
  assert.equal(d.sum.stopa, price)
  assert.equal(d.result, 'utek')
  assert.equal(d.loot.money, 0)
  const late = board(12)
  Object.assign(late, { stopa: 100 - 6 * TUNE.flee, poplach: 6 })
  assert.ok(trapped(late))
  assert.match(leave(late)!, /pozdě/)
  assert.equal(late.result, '')
  // Whoever has finished the work walks out for free, however late it is.
  late.goal.done = late.goal.need
  assert.equal(leave(late), null)
  assert.equal(late.result, 'splneno')
  assert.equal(late.stopa, 100 - 6 * TUNE.flee)
})
test('A program never asks a question which has no answer', () => {
  // The used programs were shuffled away before the player could choose one of them.
  const d = board(12)
  d.mods = ['prazdnaramka']
  d.draw = []
  d.hand = [card(1, 'archiv')]
  d.used = [card(2, 'step'), card(3, 'kryt'), card(4, 'step')]
  d.takty = 3
  assert.equal(play(d, 1), null)
  for (const a of d.ask) assert.ok(d[a.from].length, a.act)
  for (const [x, y] of [['archiv', 'sonda'], ['archiv', 'predehra'], ['pretocit', 'tisen']]) {
    const e = board(12)
    e.draw = []
    e.hand = [{ ...weld(card(1, x), card(2, y)), id: 9 }]
    e.used = [card(3, 'step'), card(4, 'kryt')]
    e.takty = 3
    const t = targets(e, e.hand[0])[0]
    if (t === undefined) continue
    assert.equal(play(e, 9, t), null)
    for (const a of e.ask) assert.ok(e[a.from].length, `${x} + ${y}`)
  }
})
test('Panther only tells to move somebody who still stands there', () => {
  const d = board(12)
  const boss = spawn(d, 'panther', d.nodes.find((n) => n.id !== d.pos)!.id)
  const note = () => ICE.panther.note!(d, boss)
  boss.mem = { strecha: d.pos + 1, meri: 0 }
  assert.match(note()!, /Když skončíš tah tady/)
  boss.mem.meri = 1
  assert.match(note()!, /silnější\. Skonči tah jinde/)
  boss.st.zmraz = 1
  assert.match(note()!, /Když skončíš tah tady/)
  boss.mem.strecha = 99
  assert.equal(note(), undefined)
  boss.st.zmraz = 0
  assert.ok(!/jinde/.test(note()!))
})
test('Whoever stopped the last ride waits on this one, but only once', () => {
  for (let seed = 1; seed < 400; seed++) {
    const run = newRun({ seed, who: 'zero', nemesis: hackers.filter((h) => h.power <= 3)[seed % 20].name })
    const names = run.map.flatMap((s) => (s.hacker ? [s.hacker] : []))
    assert.equal(new Set(names).size, names.length, `${seed}: ${names}`)
  }
})
test('Two programs in one gift are never the same', () => {
  for (const who of WHO)
    for (let seed = 1; seed < 120; seed++) {
      const run = newRun({ seed, who })
      const before = run.deck.length
      effect(run, 'c3 c3 s+20', rng(seed))
      const [a, b] = run.deck.slice(before).map((c) => c.k)
      assert.ok(a && b && a !== b, `${who} ${seed}: ${a}, ${b}`)
    }
})
test('Every line offers a call, a market and a hacker and never lets the player avoid the dives', () => {
  // The dice once left no place for a call or for a market on these.
  for (const [seed, act] of [[1320003965, 1], [948002849, 2], [1627191792, 1]]) {
    const run = newRun({ seed, who: 'zero' })
    run.act = act
    const map = chart(run)
    const reach = (id: number, k: string): boolean => map[id].k === k || map[id].next.some((n) => reach(n, k))
    assert.ok(map.some((s) => s.k === 'vysilani') && map.some((s) => s.goal === 'pasazer'), `${seed}`)
    for (const s of map) if (s.col === 1) assert.ok(reach(s.id, 'trh') && reach(s.id, 'elita'), `${seed}`)
  }
  for (let seed = 1; seed < 500; seed++) {
    const { map } = newRun({ seed, who: 'zero' })
    for (const k of ['elita', 'trh', 'vysilani', 'utociste', 'depo']) assert.ok(map.some((s) => s.k === k), `${seed} without ${k}`)
    const least = (s: (typeof map)[number]): number => Number(s.k === 'server' || s.k === 'elita') + (s.k === 'boss' ? 0 : Math.min(...s.next.map((n) => least(map[n]))))
    for (const s of map) if (s.col === 1) assert.ok(least(s) >= 3, `${seed}: only ${least(s)} dives`)
  }
})
