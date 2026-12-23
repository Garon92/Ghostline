import assert from 'node:assert/strict'
import test from 'node:test'
import { CARDS, RECIPES, cardBits, clone, halves, hasName, isFused, misfit, newDive, pairOf, plain, play, targets, terms, weld, why } from '../src/core/index.ts'
import type { Card } from '../src/core/index.ts'
import { encounter, network, place } from '../src/core/net.ts'
import { fork, pick, rng, shuffle } from '../src/core/rng.ts'
import { matches, newRun, press, scrap, travel, ways } from '../src/core/run.ts'
import { parse } from '../src/view/save.ts'
import { freshSave } from '../src/view/save.ts'

const printed = Object.keys(CARDS).filter((k) => CARDS[k].type !== 'smeti' && k !== 'sepot')
const card = (k: string, up = 0, id = 1): Card => ({ id, k, up })
const cost = (k: string, up: number) => CARDS[k].cost[up]

test('Every printed program can be welded and gets a name', () => {
  assert.ok(printed.length > 100)
  for (const k of printed) assert.ok(hasName(k), k)
  assert.ok(Object.keys(CARDS).every((k) => !isFused(k)), 'welded programs never mix with the printed ones')
  let pairs = 0
  for (const a of printed)
    for (const b of printed) {
      if (misfit(card(a), card(b))) continue
      pairs++
      const w = weld(card(a), card(b))
      const def = CARDS[w.k]
      assert.ok(def, w.k)
      for (const up of [0, 1]) {
        const text = plain(cardBits({ k: w.k, up }))
        assert.ok(!/[{}*]|undefined|NaN/.test(text), w.k + ': ' + text)
        const [x, y] = [cost(a, up), cost(b, up)]
        if (x < 0 || y < 0) assert.equal(def.cost[up], -1)
        else assert.ok(def.cost[up] <= 3 && def.cost[up] >= Math.max(0, x, y) && def.cost[up] <= Math.max(x, y, x + y - 1), w.k)
      }
      for (const m of def.text.matchAll(/\*([^*]+)\*/g)) assert.ok(terms('*' + m[1] + '*').length, w.k + ' ' + m[1])
    }
  assert.ok(pairs > 5000, String(pairs))
})
test('Improved halves keep their numbers and both together count as an improved program', () => {
  const plainer = CARDS['step+kryt']
  const half = CARDS['step^+kryt']
  assert.equal(half.n![0][0], CARDS.step.n![0][1])
  assert.equal(half.n![1][0], CARDS.kryt.n![0][0])
  assert.equal(plainer.n![0][0], CARDS.step.n![0][0])
  assert.deepEqual(weld(card('step', 1), card('kryt', 1)), { k: 'step+kryt', up: 1 })
  assert.deepEqual(weld(card('step', 1), card('kryt', 0)), { k: 'step^+kryt', up: 0 })
  assert.equal(pairOf('step^+kryt'), pairOf('kryt+step'))
  assert.deepEqual(halves('step^+kryt'), [{ k: 'step', up: true }, { k: 'kryt', up: false }])
})
test('A welded program does what both halves do', () => {
  const r = rng(3)
  const net = network(r, 1, 4, 'jadro')
  const d = newDive({ seed: 3, act: 1, who: 'zero', deck: [card('step+kryt', 0, 5)], stopa: 0, mods: [], goal: { k: 'jadro', need: 4, done: 0 }, ...net, ice: [{ k: 'mnozitel', node: 1 }] })
  d.ice[0].node = targets(d, card('sonda')) && d.links.find((l) => l.a === 0)!.b
  const hp = d.ice[0].hp
  d.used = [card('sonda', 0, 8)]
  assert.equal(play(d, 5, d.ice[0].uid), null)
  assert.equal(d.ice[0].hp, hp - CARDS.step.n![0][0])
  assert.equal(d.kryti, CARDS.kryt.n![0][0])
  assert.equal(d.hand.length, 1, 'the recipe draws one more')
  assert.equal(d.takty, 2)
})
test('Recipes are valid pairs, each with a hint', () => {
  assert.ok(Object.keys(RECIPES).length >= 30)
  for (const [k, x] of Object.entries(RECIPES)) {
    const [a, b] = halves(k)
    assert.equal(pairOf(k), k, 'sorted')
    assert.equal(misfit(card(a.k), card(b.k, 0, 2)), null, k)
    assert.ok(x.hint.length > 10 && x.text.length > 5)
    const w = weld(card(a.k), card(b.k, 0, 2))
    assert.equal(CARDS[w.k].name, x.name)
    const mine = CARDS[a.k].who === '*' ? CARDS[b.k].who : CARDS[a.k].who
    assert.ok(CARDS[a.k].who === '*' || CARDS[b.k].who === '*' || CARDS[a.k].who === CARDS[b.k].who, k + ' ' + mine)
  }
  assert.equal(new Set(Object.values(RECIPES).map((x) => x.name)).size, Object.keys(RECIPES).length)
})
test('Welded programs survive any use', () => {
  const r = rng(11)
  for (let i = 0; i < 700; i++) {
    const who = pick(r, ['zero', 'koi', 'panther', 'echo'] as const)
    const own = printed.filter((k) => CARDS[k].who === who || CARDS[k].who === '*')
    const deck: Card[] = []
    while (deck.length < 6) {
      const [a, b] = [card(pick(r, own), i % 2, 1), card(pick(r, own), 0, 2)]
      if (!misfit(a, b)) deck.push({ ...weld(a, b), id: 10 + deck.length })
    }
    const net = network(r, 1 + (i % 3), 4, 'jadro')
    const d = newDive({ seed: i, act: 1 + (i % 3), who, deck, stopa: 0, mods: [], goal: { k: 'jadro', need: 4, done: 0 }, ...net, ice: place(r, net, encounter(r, 1 + (i % 3), 1)) })
    d.takty = 9
    d.pos = d.nodes[1 + (i % 4)].id
    d.ice = d.ice.filter((x) => x.node !== d.pos)
    for (const c of shuffle(r, d.hand.slice())) {
      if (d.ask.length) d.ask = []
      if (why(d, c)) continue
      const x = clone(d)
      const t = pick(r, targets(d, c))
      assert.equal(play(d, c.id, t), null, c.k)
      play(x, c.id, t)
      x.out = d.out = null
      assert.deepEqual(JSON.parse(JSON.stringify(x)), JSON.parse(JSON.stringify(d)), 'the same twice: ' + c.k)
      assert.ok([...d.hand, ...d.used, ...d.draw, ...d.gone].every((y) => CARDS[y.k]))
      assert.ok(d.stopa >= 0 && d.takty >= 0 && d.ice.every((y) => y.hp > 0 && Number.isFinite(y.hp)), c.k)
    }
  }
})
test('The press in a depot turns two programs into one', () => {
  let seen = 0
  for (let seed = 1; seed < 80 && seen < 12; seed++) {
    const run = newRun({ seed, who: (['zero', 'koi', 'panther', 'echo'] as const)[seed % 4] })
    run.stage = 'mapa'
    const depot = run.map.find((s) => s.k === 'depo')
    if (!depot) continue
    run.at = run.map.find((s) => s.next.includes(depot.id))!.id
    assert.equal(travel(run, depot.id), null)
    assert.equal(run.stage, 'depo')
    seen++
    assert.ok(RECIPES[run.press!.hint], 'a rumour on the wall')
    const n = run.deck.length
    const a = run.deck[0]
    const list = matches(run, a.id)
    assert.ok(list.length)
    const b = list[seed % list.length]
    assert.equal(press(run, a.id, b), null)
    assert.equal(run.deck.length, n - 1)
    assert.equal(run.deck.filter((c) => isFused(c.k)).length, 1)
    assert.ok(press(run, run.deck[2].id, run.deck[3].id) === null ? run.min < 2 : true)
    assert.ok(scrap(run), 'it was used')
    // Such a deck can be saved and loaded.
    const save = { ...freshSave(), run }
    const back = parse(JSON.stringify(save))
    assert.deepEqual(back.run?.deck, run.deck)
  }
  assert.ok(seen >= 12)
  const other = newRun({ seed: 5, who: 'zero' })
  assert.ok(press(other, 1, 2))
  assert.ok(ways(other).length === 0)
  void fork
})
