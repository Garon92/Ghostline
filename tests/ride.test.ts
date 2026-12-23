import assert from 'node:assert/strict'
import test from 'node:test'
import { CARDS, MODS, SCRIPTS } from '../src/core/index.ts'
import { WHO, begin, canLight, closures, dailyRide, finish, freshMeta, library, light, locked, maxHard, stamps } from '../src/core/meta.ts'
import {
  able,
  buy,
  cardPool,
  comfort,
  depart,
  describe,
  drop,
  effect,
  erase,
  find,
  gift,
  newRun,
  offer,
  reply,
  resolve,
  rest,
  score,
  slots,
  surface,
  takeCard,
  takeMod,
  takeMoney,
  takeScript,
  travel,
  ways,
  type Run,
  type StationKind,
} from '../src/core/run.ts'
import { fork } from '../src/core/rng.ts'
import { districts } from '../src/world/districts.ts'
import { letterBy, letters } from '../src/world/letters.ts'

/** A ride standing at the first station of that kind. */
function at(kind: StationKind, seed = 1, o: Partial<Parameters<typeof newRun>[0]> = {}): Run {
  const run = newRun({ seed, who: WHO[seed % 4], ...o })
  gift(run, 0)
  run.picks = []
  const s = run.map.find((x) => x.k === kind)!
  const before = run.map.find((x) => x.next.includes(s.id))
  if (before) run.at = before.id
  assert.equal(travel(run, s.id), null)
  return run
}
/** Answers whatever the ride asks for. */
function settle(run: Run) {
  for (let i = 0; i < 20 && run.picks.length; i++) {
    const p = run.picks[0]
    const c = p.act === 'karta' ? p.cards![0] : run.deck.find((x) => p.act !== 'vylepsit' || (!x.up && CARDS[x.k].type !== 'smeti'))
    assert.equal(resolve(run, c?.id ?? null), null, p.act)
  }
  assert.equal(run.picks.length, 0)
}

test('A market always has five different programs, one of them for half', () => {
  for (let seed = 1; seed < 80; seed++) {
    const run = at('trh', seed)
    const s = run.shop!
    assert.equal(new Set(s.cards.map((x) => x.c.k)).size, 5, 'seed ' + seed)
    assert.equal(s.cards.filter((x) => x.sale).length, 1)
    assert.equal(new Set(s.mods.map((x) => x.k)).size, 3)
    for (const x of [...s.cards, ...s.mods, ...s.scripts]) assert.ok(x.price > 10 && x.price < 200, String(x.price))
  }
})
test('Buying takes the money once and never more than there is', () => {
  const run = at('trh', 5)
  run.money = 0
  assert.ok(buy(run, 'card', 0))
  assert.ok(erase(run))
  run.money = 1000
  const deck = run.deck.length
  const { price } = run.shop!.cards[0]
  assert.equal(buy(run, 'card', 0), null)
  assert.equal(run.money, 1000 - price)
  assert.equal(run.deck.length, deck + 1)
  assert.ok(buy(run, 'card', 0), 'sold only once')
  run.scripts = ['a', 'b', 'c'].map(() => Object.keys(SCRIPTS)[0])
  assert.ok(buy(run, 'script', 0), 'no free pocket')
  assert.equal(run.scripts.length, slots(run))
  drop(run, 0)
  assert.equal(buy(run, 'script', 0), null)
  assert.equal(erase(run), null)
  settle(run)
  assert.equal(run.deck.length, deck)
  assert.ok(erase(run), 'only once in one market')
})
test('No gift at the turnstile is plainly better than another one', () => {
  for (let seed = 1; seed < 150; seed++) {
    const run = newRun({ seed, who: WHO[seed % 4], lights: seed % 30 })
    const gifts = run.gifts!
    assert.equal(gifts.length, seed % 30 >= 13 ? 4 : 3)
    assert.equal(new Set(gifts).size, gifts.length)
    for (const [i, g] of gifts.entries()) {
      assert.match(describe(g), /^[\p{Lu}+−\d]/u, g)
      const copy = structuredClone(run)
      gift(copy, i)
      settle(copy)
      assert.equal(copy.stage, 'mapa')
      assert.ok(ways(copy).length)
    }
  }
})
test('Every answer in every letter works and says everything it does', () => {
  for (const l of letters)
    for (const a of [0, 1, 2])
      for (const b of [0, 1, 2]) {
        const run = at('vysilani', 3)
        run.money = 500
        run.stopa = 50
        run.letter = { id: l.id, step: 0 }
        for (const [step, i] of [a, b].entries()) {
          const code = (step ? l.b : l.a)[i]
          const parts = new Set(code.split(' ')).size
          assert.equal(describe(code).split(', ').length, parts, code)
          assert.ok(able(run, code))
          assert.equal(reply(run, i), null)
          settle(run)
        }
        assert.ok(letterBy(l.id).endings[run.letter.b!].length > 20)
        assert.deepEqual(run.stats.letters, [[l.id, a, b]])
        assert.equal(run.law[0] + run.law[1] + run.law[2], 2)
        assert.ok(reply(run, 0), 'the conversation is over')
        depart(run)
        assert.equal(run.stage, 'mapa')
      }
})
test('A shelter offers one of two things', () => {
  const run = at('utociste', 2, { hard: 0 })
  run.stopa = 60
  const n = comfort(run)
  assert.equal(rest(run, 'spat'), null)
  assert.equal(run.stopa, 60 - n)
  assert.ok(rest(run, 'spat'))
  run.min = 1
  assert.ok(rest(run, 'vylepsit'), 'there is no time for both')
  run.min = 3
  assert.equal(rest(run, 'vylepsit'), null, 'unless somebody has saved a few minutes')
  assert.equal(run.min, 1)
  const other = at('utociste', 2)
  assert.equal(rest(other, 'vylepsit'), null)
  assert.equal(other.deck.filter((c) => c.up).length, 0)
  settle(other)
  assert.equal(other.deck.filter((c) => c.up).length, 1)
})
test('Finds and rewards are taken once', () => {
  const run = at('nalez', 4)
  const n = run.mods.length
  const [k] = run.finds!
  find(run, k)
  find(run, k)
  assert.equal(run.mods.length, n + 1)
  assert.ok(run.mods.includes(k))

  for (const kind of ['server', 'elita', 'boss'] as const) {
    const ride = at(kind, 6)
    ride.dive!.result = 'splneno'
    if (kind === 'elita') ride.dive!.ice = ride.dive!.ice.filter((i) => !i.hacker)
    surface(ride)
    const w = ride.reward!
    const [money, deck, mods] = [ride.money, ride.deck.length, ride.mods.length]
    const due = w.money
    takeMoney(ride)
    takeMoney(ride)
    assert.equal(ride.money, money + due)
    const [c] = w.cards!
    takeCard(ride, c.id)
    takeCard(ride, c.id)
    assert.equal(ride.deck.length, deck + 1)
    if (kind === 'boss') assert.ok(ride.deck.every((x) => x.k !== c.k || CARDS[x.k].rare === 3))
    const offered = w.mods.slice()
    assert.equal(offered.length, kind === 'boss' ? 3 : kind === 'elita' ? 2 : 0)
    for (const m of offered) takeMod(ride, m)
    assert.equal(ride.mods.length, mods + Math.min(1, offered.length), 'only one of them')
    settle(ride)
    ride.scripts = []
    for (const s of w.scripts.slice()) assert.equal(takeScript(ride, s), null)
    depart(ride)
    assert.equal(ride.stage, 'mapa')
    assert.equal(ride.act, kind === 'boss' ? 2 : 1)
  }
})
test('A saved ride continues with the same future', () => {
  for (let seed = 1; seed < 30; seed++) {
    const run = newRun({ seed, who: WHO[seed % 4] })
    gift(run, seed % 3)
    settle(run)
    for (let i = 0; i < 5; i++) {
      const [next] = ways(run)
      const copy = JSON.parse(JSON.stringify(run)) as Run
      travel(run, next)
      travel(copy, next)
      assert.deepEqual(JSON.parse(JSON.stringify(copy)), JSON.parse(JSON.stringify(run)))
      if (run.dive) {
        run.dive.result = 'splneno'
        surface(run)
      }
      depart(run)
    }
  }
})
test('Even with the whole city dark there is always something to offer', () => {
  const meta = freshMeta()
  for (const who of WHO) {
    const run = begin(meta, who, 0, 77)
    for (const rare of [1, 2, 3] as const) assert.ok(cardPool(run, rare).length >= 3, `${who} ${rare}: ${cardPool(run, rare)}`)
    for (const min of [1, 2, 3] as const) {
      const got = offer(run, fork(1, who + min), 4, true, min)
      assert.equal(got.length, 4)
      assert.equal(new Set(got.map((c) => c.k)).size, 4)
      assert.ok(got.every((c) => !run.locked.includes(c.k)))
    }
    const r = fork(2, who)
    for (const code of ['c1', 'c2', 'c3', 'm1', 'm2', 'm3', 'x2', 'pick3']) effect(run, code, r)
    assert.ok(run.deck.every((c) => CARDS[c.k]) && run.mods.every((k) => MODS[k]))
  }
})
test('Lights cost memories and open what the district keeps', () => {
  const meta = freshMeta()
  const [d] = districts
  assert.ok(canLight(meta, d.id), 'nobody has been there yet')
  meta.seen.push(d.id)
  assert.ok(light(meta, d.id), 'nothing to pay with')
  meta.memories = d.cost + 2
  assert.ok(locked(meta).includes(d.mod))
  assert.equal(light(meta, d.id), null)
  assert.equal(meta.memories, 2)
  assert.ok(!locked(meta).includes(d.mod) && !d.cards.some((k) => locked(meta).includes(k)))
  assert.ok(light(meta, d.id), 'already lit')
  // The whole city can be lit in a reasonable time and everything collectable can be found.
  const total = districts.reduce((n, x) => n + x.cost, 0)
  assert.ok(total > 110 && total < 200, String(total))
  meta.lit = districts.map((x) => x.id)
  assert.deepEqual(locked(meta), [])
  assert.ok(library.cards().length > 100 && library.mods().length > 60)
})
test('Characters, closures and the nemesis come with finished rides', () => {
  const meta = freshMeta()
  assert.deepEqual(meta.chars, ['zero'])
  assert.equal(maxHard(meta, 'zero'), 0)
  const end = (o: Partial<Run>, stats: Partial<Run['stats']> = {}, hard = 0, daily?: string) => {
    const run = begin(meta, 'zero', hard, 5, daily)
    Object.assign(run.stats, stats)
    return finish(meta, Object.assign(run, { stage: 'konec', ...o }), 1)
  }
  assert.deepEqual(end({ killer: 'Vega' }).chars, ['koi'])
  assert.equal(meta.nemesis, 'Vega')
  assert.deepEqual(end({}, { bosses: ['regent'], elites: ['Vega'] }).chars, ['panther'])
  assert.equal(meta.nemesis, undefined)
  assert.deepEqual(end({}, { bosses: ['regent', 'nyx'] }).chars, ['echo'])
  assert.equal(maxHard(meta, 'zero'), 0)
  end({ won: true }, {}, 3, '2026-01-01')
  assert.equal(maxHard(meta, 'zero'), 0, 'a daily ride opens no closures')
  for (let h = 0; h <= closures.length; h++) {
    assert.equal(maxHard(meta, 'zero'), h ? Math.max(5, h) : 0, 'the first arrival opens half of them at once')
    assert.equal(end({ won: true }, {}, h).hard, true)
  }
  assert.equal(maxHard(meta, 'zero'), closures.length)
  assert.equal(maxHard(meta, 'koi'), 5, 'everybody earns the rest alone')
  assert.ok(meta.stamps.includes('vyluka10') && !meta.stamps.includes('sbor'))
  assert.equal(meta.rides, meta.log.length)
  assert.equal(new Set(stamps.map((s) => s.id)).size, stamps.length)
})
test('A higher closure is worth more and the daily ride is given by its date', () => {
  const run = at('server', 8)
  Object.assign(run.stats, { stations: 20, dives: 12, kills: 30 })
  const easy = score(run)
  run.hard = 5
  assert.ok(score(run) > easy * 1.5)
  assert.deepEqual(dailyRide('2026-12-24'), dailyRide('2026-12-24'))
  const days = Array.from({ length: 60 }, (_, i) => dailyRide(`2026-11-${i}`))
  assert.equal(new Set(days.map((d) => d.seed)).size, 60)
  assert.equal(new Set(days.map((d) => d.who)).size, 4)
  // Nothing which one player has unlocked may change it for the others.
  const rich = freshMeta()
  rich.lit = districts.map((d) => d.id)
  rich.nemesis = 'Vega'
  rich.people = { oldrich: { heard: 3, ride: 2, at: 1 } }
  rich.seats = ['oldrich']
  rich.recipes = ['kryt+step']
  const { seed, who, hard } = dailyRide('2026-12-24')
  assert.deepEqual(begin(rich, who, hard, seed, '2026-12-24'), begin(freshMeta(), who, hard, seed, '2026-12-24'))
})
