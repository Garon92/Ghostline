import assert from 'node:assert/strict'
import test from 'node:test'
import { BETS, MODS, RECIPES, RULES, betState, leave, newDive, toll, trapped } from '../src/core/index.ts'
import type { Bet, Dive } from '../src/core/index.ts'
import { ride } from '../src/core/bot.ts'
import { begin, finish, freshMeta } from '../src/core/meta.ts'
import { gossip, keepsOf, listen, nameOfGuest, newsOf, seats, sit, waiting, wishNow } from '../src/core/platform.ts'
import { network } from '../src/core/net.ts'
import { rng } from '../src/core/rng.ts'
import { COST, buy, depart, describe, leaps, newRun, onward, reroll, restock, station, surface, takeCard, travel, ways } from '../src/core/run.ts'
import type { Run, StationKind } from '../src/core/run.ts'
import { districts } from '../src/world/districts.ts'
import { echoes } from '../src/world/echoes.ts'
import { guestBy, guests, overheard, strangers } from '../src/world/guests.ts'
import { parse } from '../src/view/save.ts'

function at(kind: StationKind, seed = 1, min = 9): Run {
  for (let s = seed; ; s += 100) {
    const run = newRun({ seed: s, who: 'zero' })
    run.stage = 'mapa'
    run.min = min
    const target = run.map.find((x) => x.k === kind && x.col > 1)
    if (!target) continue
    run.at = run.map.find((x) => x.next.includes(target.id))!.id
    assert.equal(travel(run, target.id), null)
    return run
  }
}

test('Everybody on the platform has a story, a wish and a thing to lend', () => {
  assert.equal(guests.length, 10)
  assert.equal(new Set(guests.map((g) => g.face)).size, 10)
  assert.deepEqual([1, 2, 3].map((a) => guests.filter((g) => g.act === a).length), [3, 4, 3])
  const m = freshMeta()
  for (const g of guests) {
    for (const k of g.keep) assert.equal(MODS[k]?.rare, 'vec', k)
    assert.ok(g.talks.length >= 5 && g.intro.length && g.done.length && g.end && g.found)
    const all = [...g.intro, ...g.talks.flatMap((t) => t.lines), ...g.done, g.end, g.found, g.wish.text, ...g.ride.any, g.ride.elita, g.ride.boss, g.ride.high]
    for (const line of all) assert.ok(line.length > 5 && !/undefined/.test(line))
    assert.equal(wishNow(m, g), 0, g.id + ' has nothing yet')
  }
  for (const o of overheard) {
    assert.ok(o.who.every((id) => guestBy(id)), o.id)
    assert.ok(o.lines.every(([id, text]) => o.who.includes(id) && text))
  }
  assert.equal(new Set(overheard.map((o) => o.id)).size, overheard.length)
  assert.ok(strangers.length && Object.keys(echoes).length === districts.length)
})
test('One conversation per ride until everything is told', () => {
  const m = freshMeta()
  m.people = Object.fromEntries(guests.map((g) => [g.id, { heard: 0, ride: -1, at: 1 }]))
  m.rides = 1
  assert.equal(waiting(m), 10)
  for (const g of guests) {
    assert.equal(newsOf(m, g.id), 'intro')
    assert.deepEqual(listen(m, g.id), g.intro)
    assert.equal(newsOf(m, g.id), '', 'the rest waits for the next ride')
    assert.ok(listen(m, g.id).length, 'but nobody stays silent')
  }
  const told = new Map(guests.map((g) => [g.id, new Set<string>()]))
  for (m.rides = 2; m.rides < 9; m.rides++) for (const g of guests) if (newsOf(m, g.id) === 'talk') told.get(g.id)!.add(listen(m, g.id).join())
  for (const g of guests) assert.equal(told.get(g.id)!.size, g.talks.filter((t) => !t.when || t.when(m)).length, g.id)
  // Afterwards they pass on rumours about recipes.
  assert.equal(newsOf(m, 'magda'), 'hint')
  const n = m.hints.length
  listen(m, 'magda')
  assert.equal(m.hints.length, n + 1)
  assert.ok(RECIPES[m.hints[n]])
  let pairs = 0
  for (let o = gossip(m); o; o = gossip(m)) {
    m.told.push('nastupiste:' + o.id)
    pairs++
  }
  assert.ok(pairs >= 10)
})
test('Every wish can come true and makes the lent thing better', () => {
  const m = freshMeta()
  m.people = Object.fromEntries(guests.map((g) => [g.id, { heard: 1, ride: 0, at: 0 }]))
  Object.assign(m, { bets: 8, fast: 4, rescued: 9, recipes: Object.keys(RECIPES).slice(0, 3), lit: districts.map((d) => d.id) })
  for (const g of guests) {
    m.seats = [g.id]
    assert.deepEqual(keepsOf(m), [g.keep[0]])
    assert.equal(newsOf(m, g.id), 'done', g.id)
    const before = m.memories
    assert.deepEqual(listen(m, g.id), g.done)
    assert.equal(m.memories, before + 3)
    assert.deepEqual(keepsOf(m), [g.keep[1]])
    assert.equal(nameOfGuest(m, g), g.after ?? g.name)
  }
  m.endings = ['minuta']
  for (const g of guests) assert.deepEqual([newsOf(m, g.id), listen(m, g.id)], ['end', [g.end]])
})
test('The train grows with the people on the platform', () => {
  const m = freshMeta()
  assert.equal(seats(m), 0)
  sit(m, 'magda')
  assert.deepEqual(m.seats, [], 'nobody to ask yet')
  const some = (n: number) => (m.people = Object.fromEntries(guests.slice(0, n).map((g) => [g.id, { heard: 1, ride: 0, at: 1 }])))
  some(1)
  assert.equal(seats(m), 1)
  sit(m, 'oldrich')
  some(4)
  assert.equal(seats(m), 2)
  sit(m, 'magda')
  sit(m, 'rytir')
  assert.deepEqual(m.seats, ['magda', 'rytir'], 'the last ones stay')
  sit(m, 'magda')
  assert.deepEqual(m.seats, ['rytir'])
  const run = begin(m, 'zero', 0, 3)
  assert.ok(run.mods.includes('v_mec'))
  assert.ok(!begin(m, 'zero', 0, 3, '2026-12-24').mods.some((k) => k.startsWith('v_')), 'the daily ride is the same for everybody')
  some(8)
  assert.equal(seats(m), 3)
})
test('Whoever is brought out stays out, even when the ride fails', () => {
  const m = freshMeta()
  const run = begin(m, 'zero', 0, 12)
  assert.ok(run.map.some((s) => s.goal === 'pasazer' && s.guest === 'oldrich'), 'the first one waits on the first line')
  const s = run.map.find((x) => x.goal === 'pasazer')!
  run.stage = 'mapa'
  run.at = run.map.find((x) => x.next.includes(s.id))!.id
  travel(run, s.id)
  run.dive!.goal.done = 2
  run.dive!.result = 'splneno'
  surface(run)
  assert.equal(run.reward!.guest, 'oldrich')
  Object.assign(run, { stage: 'konec', killer: 'Hlídka' })
  const o = finish(m, run, 1)
  assert.deepEqual(o.guests, ['oldrich'])
  assert.equal(m.rescued, 1)
  assert.equal(newsOf(m, 'oldrich'), 'intro')
  const next = begin(m, 'zero', 0, 12)
  assert.ok(next.map.some((x) => x.guest === 'magda'), 'somebody else waits there now')
})
test('Bets are open, can be won and can be lost', () => {
  const r = rng(4)
  const make = (b: Bet): Dive => newDive({ seed: 4, act: 1, who: 'zero', deck: [], stopa: 0, mods: [], goal: { k: 'jadro', need: 4, done: 0 }, bet: b, ...network(r, 1, 4, 'jadro'), ice: [{ k: 'ohar', node: 2 }] })
  for (const [k, def] of Object.entries(BETS)) {
    for (const n of def.n) assert.ok(def.text(n).length > 8)
    const d = make({ k, n: def.n[0], pay: 'mem1' })
    assert.equal(betState(d), 'live', k)
    assert.ok(def.now?.(d, def.n[0]), k)
    d.goal.done = 4
    d.ice = []
    d.poplach = 8
    for (const x of d.nodes) if (x.k === 'data') x.done = true
    d.bet!.hit = true
    assert.equal(betState(d), 'won', k)
  }
  const lose: [string, (d: Dive) => void][] = [
    ['ticho', (d) => (d.sum.stopa = 50)],
    ['holub', (d) => (d.sum.zabito = 9)],
    ['uspora', (d) => (d.sum.programy = 99)],
    ['bajt', (d) => (d.nodes.find((x) => x.k === 'data')!.robbed = true)],
  ]
  for (const [k, spoil] of lose) {
    const d = make({ k, n: BETS[k].n[0], pay: 'mem1' })
    spoil(d)
    assert.equal(betState(d), 'lost', k)
  }
  const run = newRun({ seed: 9, who: 'koi' })
  for (const s of run.map) {
    assert.equal(!!s.bet, s.k === 'server' || s.k === 'elita')
    if (s.bet) assert.ok(BETS[s.bet.k] && describe(s.bet.pay))
  }
})
test('A won bet pays at once and a lost one costs only on a closed line', () => {
  for (const [hard, won] of [[0, true], [0, false], [1, false]] as const) {
    const run = at('server', 21)
    run.hard = hard
    run.stopa = 20
    const d = run.dive!
    d.hard = hard
    d.stopa = 20
    d.goal.done = d.goal.need
    d.bet = { k: 'uspora', n: won ? 10 : -1, pay: 'min2' }
    d.poplach = 9
    d.result = 'splneno'
    const min = run.min
    surface(run)
    assert.equal(run.reward!.bet!.won, won)
    assert.equal(run.min, min + (won ? 2 : 0))
    assert.equal(run.stopa, hard && !won ? 23 : 20)
  }
})
test('What running away will cost is known to the last percent', () => {
  const run = at('server', 21)
  for (const hard of [0, 1])
    for (let stopa = 0; stopa < 100; stopa += 3)
      for (let poplach = 0; poplach < 12; poplach++) {
        const one = structuredClone(run)
        Object.assign(one, { hard, stopa })
        const d = Object.assign(one.dive!, { hard, stopa, poplach })
        if (trapped(d)) continue
        const price = toll(d)
        assert.equal(leave(d), null)
        surface(one)
        assert.equal(one.stopa, stopa + price, `closure ${hard}, trace ${stopa}, alarm ${poplach}`)
        assert.equal(one.stage, 'mapa')
      }
})
test('Minutes buy small breaches of the timetable', () => {
  const run = at('server', 31, 9)
  Object.assign(run.dive!, { result: 'splneno', poplach: 3 })
  run.dive!.goal.done = 4
  surface(run)
  assert.equal(run.reward!.minutes, 4)
  assert.equal(run.min, 13)
  const first = run.reward!.cards!.map((c) => c.k)
  assert.equal(reroll(run), null)
  assert.ok(run.reward!.cards!.every((c) => !first.includes(c.k)))
  assert.equal(run.min, 13 - COST.vymena)
  depart(run)
  assert.equal(run.min, 13, 'taking nothing saves a minute')
  const far = leaps(run)
  const near = ways(run)
  assert.ok(far.every((id) => !near.includes(id) && run.map[id].col === station(run)!.col + 1))
  if (far.length) {
    assert.equal(travel(run, far[0]), null)
    assert.equal(run.min, 13 - COST.prestup)
  }
  const market = at('trh', 41, 1)
  const goods = JSON.stringify(market.shop!.cards)
  assert.equal(restock(market), null)
  assert.notEqual(JSON.stringify(market.shop!.cards), goods)
  assert.ok(restock(market), 'no more minutes')
  market.money = 999
  assert.equal(buy(market, 'card', 0), null)
  const poor = at('server', 51, 0)
  poor.stage = 'mapa'
  assert.deepEqual(leaps(poor), [])
})
test('Behind the last lamp the rails go on', () => {
  const run = newRun({ seed: 77, who: 'echo' })
  run.act = 3
  run.map = run.map.slice(-1)
  Object.assign(run, { stage: 'odmena', at: 0, stopa: 40, reward: { money: 0, memories: 6, mods: [], scripts: [], boss: true } })
  depart(run)
  assert.ok(run.won && run.finale && run.stage === 'konec')
  onward(run)
  assert.equal(run.act, 4)
  assert.ok(run.won && !run.finale)
  assert.equal(run.stage, 'odmena')
  assert.equal(run.reward!.mods.length, 3)
  takeCard(run, run.reward!.cards![0].id)
  depart(run)
  assert.equal(run.stage, 'mapa')
  assert.ok(run.map.some((s) => s.k === 'boss'))
  const plain = newRun({ seed: 1, who: 'echo' })
  assert.ok(plain.map.length)
  travel(run, ways(run)[0])
  assert.equal(run.dive!.loop, 1)
  assert.equal(run.dive!.act, 3)
  // The bot can ride on for as long as it survives.
  const { run: end } = ride(run, 5)
  assert.equal(end.stage, 'konec')
  assert.ok(end.won, 'the win is safe')
  assert.equal(JSON.stringify(parse(JSON.stringify({ v: 6, run: { ...run, stage: 'mapa' }, meta: {}, settings: {} })).run?.act), String(run.act))
})
test('Every line lets every start reach a market and a hacker', () => {
  for (let seed = 1; seed < 200; seed++) {
    const run = newRun({ seed, who: 'koi' })
    const reach = (id: number, k: string): boolean => run.map[id].k === k || run.map[id].next.some((n) => reach(n, k))
    for (const s of run.map.filter((x) => x.col === 1)) for (const k of ['trh', 'elita']) assert.ok(reach(s.id, k), `${seed} ${k}`)
    assert.equal(run.map.filter((s) => s.goal === 'pasazer').length, 1)
    const p = run.map.find((s) => s.goal === 'pasazer')!
    assert.ok(RULES[districts.find((d) => d.id === p.d)!.rule])
  }
})
