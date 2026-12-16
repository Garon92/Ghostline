import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame, advance, actions } from '../src/game.ts'
import { joinAuction } from '../src/auctions.ts'
import { joinClan } from '../src/clans.ts'
import { stock } from '../src/exchange.ts'
import {
  activate,
  backboneMods,
  blueprint,
  capacity,
  districts,
  knownDistricts,
  network,
  place,
  ports,
  powerOn,
  rebuild,
  rotate,
  strengthOf,
  tickBackbone,
} from '../src/backbone.ts'

function town() {
  const g = newGame(42)
  assert.equal(powerOn(g), null)
  return g
}
function loop() {
  const g = town()
  assert.equal(rebuild(g, rotate(g.backbone!.tiles, 0)), null)
  return g
}
test('without opt-in the city, random stream and action quotes are untouched', () => {
  const g = newGame(42)
  const before = structuredClone(g)
  tickBackbone(g)
  assert.equal(strengthOf(g), 0)
  assert.ok(rebuild(g, blueprint()))
  assert.ok(activate(g, 0))
  assert.deepEqual(g, before)
  const reward = actions(g, 'node-49')[0].money
  assert.equal(powerOn(g), null)
  assert.ok(powerOn(g))
  assert.equal(g.money, before.money)
  assert.equal(g.seed, before.seed)
  assert.ok(actions(g, 'node-49')[0].money > reward)
  assert.equal(strengthOf(g), 4)
  assert.deepEqual(backboneMods(g, g.targets[48], 'breach'), {
    money: 1.14,
    heat: 0.98,
    rep: 1.1,
    duration: 0.98,
  })
  assert.equal(backboneMods(g, g.targets[0], 'breach').money, 1.02)
  const neutral = { money: 1, heat: 1, rep: 1, duration: 1 }
  assert.deepEqual(backboneMods(g, g.targets[48], 'erase'), neutral)
  assert.deepEqual(
    backboneMods(
      g,
      g.targets.find((t) => t.bot)!,
      'download',
    ),
    neutral,
  )
})
test('only reciprocal neighbors powered by the center count and four rotations restore each tile', () => {
  const base = blueprint()
  assert.equal(network(base).loops, 0)
  const on = rotate(base, 0)
  assert.equal(network(on).loops, 1)
  assert.equal(network(on).rate, 8)
  assert.equal(network(on).links, 4)
  assert.equal(network(base).rate, 0)
  assert.equal(network(place(on, 4, null)).count, 0)
  assert.equal(network(place(on, 4, 8)).count, 4)
  for (const d of districts) {
    let layout = place(base, 8, d.id)
    const before = layout
    for (let i = 0; i < 4; i++) layout = rotate(layout, 8)
    assert.deepEqual(layout, before)
    assert.ok(ports(layout[8]) >= 1)
  }
  const full = [
    [3, 1],
    [2, 0],
    [4, 2],
    [1, 0],
    [0, 0],
    [5, 2],
    [6, 0],
    [7, 3],
    [10, 3],
  ].map(([id, turn]) => ({ id, turn }))
  const grid = network(full)
  assert.equal(grid.count, 9)
  assert.equal(grid.links, 12)
  assert.equal(grid.loops, 4)
  assert.ok(grid.rate <= 25)
  assert.ok(grid.mixed < 12)
})
test('unlock through server, auction, recording or clan persists even after losing control', () => {
  const g = town()
  assert.deepEqual(knownDistricts(g), [0, 1, 2, 3])
  g.targets.find((t) => t.district === districts[4].name)!.visits++
  joinAuction(g)
  g.auction!.owned[5] = 1
  g.radioArchive = { lastSlot: 1, recordings: [{ district: districts[6].name, time: 0 }], samples: {} }
  joinClan(g, 0)
  g.clans!.territory[districts[7].name] = 0
  g.time++
  tickBackbone(g)
  g.clans!.territory[districts[7].name] = 2
  assert.deepEqual(knownDistricts(g), [0, 1, 2, 3, 4, 5, 6, 7])
  const a = g.backbone!
  const copied = place(a.tiles, 8, 7)
  assert.equal(rebuild(g, copied), null)
  copied[8]!.id = 8
  const before = structuredClone(a)
  assert.ok(rebuild(g, copied))
  assert.ok(rebuild(g, [...a.tiles, a.tiles[0]]))
  assert.ok(
    rebuild(
      g,
      a.tiles.map((t, i) => (i === 8 ? a.tiles[1] : t)),
    ),
  )
  assert.ok(
    rebuild(
      g,
      a.tiles.map((t, i) => (i === 8 ? { id: 7, turn: 5 } : t)),
    ),
  )
  assert.ok(activate(g, -1))
  assert.ok(activate(g, 2))
  assert.deepEqual(a, before)
})
test('charge is per service, rebuild and reload safe, settlement is once per second and bounded', () => {
  const g = loop()
  const money = g.money
  advance(g, 100)
  assert.equal(g.backbone!.charge[0], 800)
  assert.equal(activate(g, 4), null)
  advance(g, 5)
  assert.equal(g.backbone!.charge[4], 40)
  rebuild(g, blueprint())
  advance(g, 12)
  assert.equal(g.backbone!.charge[4], 40)
  rebuild(g, rotate(blueprint(), 0))
  activate(g, 0)
  const loaded = JSON.parse(JSON.stringify(g))
  advance(g, 25)
  for (let i = 0; i < 100; i++) advance(loaded, 0.25)
  assert.deepEqual(g.backbone, loaded.backbone)
  assert.equal(g.backbone!.payouts[0], 1)
  assert.equal(g.money, money + 600)
  tickBackbone(g)
  assert.equal(g.backbone!.charge[0], 0)
})
test('mixed edges grant real benefits, unusable services retain exactly one charge', () => {
  const g = loop()
  const a = g.backbone!
  function pay(i: number) {
    assert.equal(activate(g, i), null)
    a.charge[i] = capacity - 1
    g.time++
    tickBackbone(g)
  }
  pay(1)
  assert.equal(g.deep?.tokens, 3)
  pay(4)
  assert.equal(stock(g, 'Archiv'), 1)
  assert.equal(g.radioArchive?.lastSlot, -1)
  pay(5)
  assert.equal(a.charge[5], capacity)
  g.trace = 22
  g.time++
  tickBackbone(g)
  assert.equal(g.trace, 10)
  assert.equal(a.payouts[5], 1)
  // Exchange the two left tiles to expose both diagonal role pairings.
  const swapped = place(a.tiles, 0, 1)
  swapped[0]!.turn = 0
  swapped[3]!.turn = 0
  rebuild(g, swapped)
  assert.equal(network(a.tiles).loops, 1)
  pay(2)
  assert.equal(g.rep, 35)
  g.targets[0].accessUntil = g.time + 10
  const end = g.targets[0].accessUntil
  pay(3)
  assert.equal(g.targets[0].accessUntil, end + 20)
  assert.equal(g.targets[1].accessUntil, 0)
})
