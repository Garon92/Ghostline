import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, type Game } from '../src/game.ts'
import { artifacts, auctionMods, benefit, equip, groups, joinAuction } from '../src/auctions.ts'
import { adjacent, crews, dive, east, leave, origin, walk, type Floor } from '../src/depth.ts'
import { salvageLead, canReach, recover, type SearchCost } from '../src/salvage.ts'
import { board, playSignal, tune, you } from '../src/pulse.ts'
import { buildPrice, rebuildCity, streets, outreach, buildTogether } from '../src/renewal.ts'
import { listen } from '../src/street.ts'
import { letters, type Bloc } from '../src/letters.ts'
import { remember, sentiment } from '../src/memories.ts'

function shared() {
  const g = newGame()
  assert.equal(playSignal(g, g.pulse!.serial, 0, 'rescue'), null)
  return g
}
function start(g: Game, site = crews(g)[0].site) {
  assert.equal(dive(g, 'hold', site), null)
  return g.deep!.current!
}
const pay = (g: Game, cost: SearchCost) => recover(g, cost, g.deep!.runs, g.deep!.current!.floor.turn)
function approach(g: Game, offset = 0) {
  const d = g.deep!.current!
  const at = d.recovery!.cell!
  assert.ok(at >= 14 && at <= 16)
  while (d.floor.player < at - offset) assert.equal(walk(g, d.floor.player + 1), null)
}
function exit(g: Game) {
  const f = g.deep!.current!.floor
  while (!east(f.player)) assert.equal(walk(g, f.player + 1), null)
}
test('real shared connection locates district item; cashout credits collection, set bonus and local effects', () => {
  const g = shared(),
    site = crews(g)[0].site
  const lead = salvageLead(g, site)!
  assert.equal(lead.item, 0)
  assert.equal(lead.name, 'Žeton na konečnou')
  assert.equal(lead.set, 'Jízdné')
  assert.equal(lead.partner, 'Koi')
  assert.equal(lead.depth, 1)
  assert.equal(lead.available, true)
  const d = start(g)
  assert.equal(canReach(g), false)
  assert.ok(pay(g, 'steps'))
  approach(g)
  const before = JSON.stringify(g)
  assert.ok(recover(g, 'steps', g.deep!.runs - 1, d.floor.turn))
  assert.ok(recover(g, 'steps', g.deep!.runs, d.floor.turn - 1))
  assert.ok(pay(g, 'charge'))
  assert.equal(JSON.stringify(g), before)
  const steps = d.floor.steps,
    loot = d.floor.loot,
    money = g.money
  assert.equal(pay(g, 'steps'), null)
  assert.equal(d.floor.steps, steps - 2)
  assert.equal(d.floor.loot, loot)
  assert.equal(g.money, money)
  assert.equal(g.auction, undefined)
  assert.ok(pay(g, 'steps'))
  exit(g)
  assert.equal(g.auction, undefined)
  const loaded: Game = JSON.parse(JSON.stringify(g))
  assert.equal(leave(loaded, 'cash'), null)
  assert.equal(loaded.deep!.result!.artifact, 0)
  assert.deepEqual(loaded.deep!.recovered, [0])
  const a = loaded.auction!
  assert.equal(a.owned[0], 1)
  assert.equal(benefit(a, 5), 0)
  a.owned[groups[5][1].id] = 1
  assert.equal(benefit(a, 5), -5)
  assert.equal(equip(loaded, 0), null)
  const target = loaded.targets.find((t) => t.id === site)!
  assert.equal(auctionMods(loaded, target, 'breach').money, 1.2)
  assert.equal(auctionMods(loaded, target, 'breach').duration, 0.95)
  assert.ok(leave(loaded, 'cash'))
  assert.equal(salvageLead(loaded, site)!.available, false)
  a.owned[0] = 0
  assert.equal(salvageLead(loaded, site)!.available, false)
  assert.equal(start(loaded, site).recovery, undefined)
})
test('no change for solo, old running expeditions, skipped items or losses; retry possible', () => {
  const g = shared()
  assert.equal(dive(g, 'shell'), null)
  assert.equal(g.deep!.current!.recovery, undefined)
  assert.equal(leave(g, 'quit'), null)
  start(g)
  approach(g)
  assert.equal(pay(g, 'steps'), null)
  assert.equal(leave(g, 'quit'), null)
  assert.equal(g.deep!.recovered, undefined)
  assert.equal(g.auction, undefined)
  const old = start(g)
  assert.ok(old.recovery)
  delete old.recovery
  exit(g)
  assert.equal(leave(g, 'cash'), null)
  start(g)
  exit(g)
  assert.ok(pay(g, 'steps'))
  assert.equal(leave(g, 'cash'), null)
  assert.equal(g.auction, undefined)
})
test('a late auction purchase cannot generate a duplicate, even if the relic was packed', () => {
  const g = shared()
  joinAuction(g)
  start(g)
  approach(g)
  assert.equal(pay(g, 'steps'), null)
  g.auction!.owned[0] = 1
  exit(g)
  assert.equal(leave(g, 'cash'), null)
  assert.equal(g.deep!.result!.artifact, undefined)
  assert.equal(g.auction!.owned[0], 1)
  assert.equal(start(g).recovery, undefined)
})
test('local ending unlocks real field choices and recalls the original caller, even after retuning', () => {
  for (const ending of [0, 1, 2] as Bloc[]) {
    const g = shared(),
      site = crews(g)[0].site
    assert.equal(listen(g, 0, 1), null)
    g.time = g.life!.until
    assert.equal(listen(g, g.life!.serial, ending), null)
    const d = start(g)
    assert.equal(tune(g, 11), null)
    const lead = salvageLead(g, site)!
    assert.equal(lead.district, streets[0])
    assert.equal(lead.story!.choice, letters[0].choices[ending])
    assert.equal(lead.story!.text, letters[0].endings[ending])
    assert.equal(lead.caller, true)
    assert.equal(lead.radius, Number(ending === 0))
    assert.equal(lead.steps, ending === 1 ? 1 : 2)
    assert.equal(lead.charge, ending === 2)
    approach(g, ending === 0 ? 1 : 0)
    const steps = d.floor.steps
    assert.equal(pay(g, ending === 2 ? 'charge' : 'steps'), null)
    assert.equal(d.floor.steps, steps - [2, 1, 0][ending])
    assert.equal(d.floor.charges, ending === 2 ? 1 : 2)
    exit(g)
    assert.equal(leave(g, 'lower'), null)
    assert.equal(d.recovery!.packed, true)
    assert.equal(d.floor.depth, 2)
    assert.equal(salvageLead(g, site)!.item, 0)
  }
})
test('only services in the actual source district apply. Cost, available turns and keys are rechecked', () => {
  const g = shared(),
    d = start(g),
    site = d.escort!.site
  g.money = 50000
  assert.equal(rebuildCity(g, streets[2], 0, buildPrice(0)), null)
  approach(g, 1)
  assert.equal(canReach(g), false)
  assert.equal(rebuildCity(g, streets[0], 0, buildPrice(1)), null)
  assert.equal(canReach(g), true)
  assert.equal(rebuildCity(g, streets[0], 2, 0), null)
  assert.equal(salvageLead(g, site)!.charge, true)
  assert.equal(canReach(g), false)
  approach(g)
  d.floor.charges = 0
  d.floor.keys = 0
  d.floor.steps = 2
  assert.ok(pay(g, 'key'))
  assert.ok(pay(g, 'charge'))
  assert.ok(pay(g, 'steps'))
  assert.equal(rebuildCity(g, streets[0], 1, 0), null)
  assert.equal(pay(g, 'steps'), null)
  assert.equal(d.floor.steps, 1)
})
test('friend can collect from the marked field on their own path, once, in exchange for a key', () => {
  const g = shared(),
    d = start(g)
  d.escort!.at = d.recovery!.cell!
  d.floor.keys = 1
  assert.equal(canReach(g), false)
  remember(g, d.escort!.id, 'cover', 'Endstop')
  assert.ok(sentiment(g, d.escort!.id) >= 3)
  assert.equal(canReach(g), true)
  assert.equal(pay(g, 'key'), null)
  assert.equal(d.floor.keys, 0)
  assert.ok(pay(g, 'steps'))
})
function path(f: Floor) {
  const queue = [[origin]],
    seen = new Set([origin])
  for (const trail of queue) {
    const at = trail.at(-1)!
    if (east(at)) return trail.slice(1)
    for (const n of adjacent(at)) {
      if (seen.has(n) || f.tiles[n] === 'wall' || f.tiles[n] === 'noise') continue
      seen.add(n)
      queue.push([...trail, n])
    }
  }
  throw new Error('No safe exit')
}
test('all district artifacts live on safe reachable cells at the matching depth; every one can be extracted', () => {
  const seen = new Set()
  for (const zone of streets.keys()) {
    for (const seed of [3, 211, 0x76234ad0]) {
      const g = newGame()
      g.seed = seed
      tune(g, zone)
      const link = board(g.pulse!).links[0]
      link.partner = link.holder
      link.holder = you
      const lead = salvageLead(g, link.site)!
      seen.add(lead.item)
      assert.equal(artifacts[lead.item].district, streets[zone])
      assert.equal(lead.depth, artifacts[lead.item].grade + 1)
      g.money = 5000
      assert.equal(rebuildCity(g, streets[zone], 2, 5000), null)
      const d = start(g, link.site)
      for (let floor = 1; floor <= lead.depth; floor++) {
        const route = path(d.floor)
        if (floor === lead.depth) assert.ok(route.includes(d.recovery!.cell!))
        else assert.equal(d.recovery!.cell, undefined)
        for (const n of route) {
          assert.equal(walk(g, n), null)
          if (n === d.recovery!.cell) assert.equal(pay(g, 'charge'), null)
        }
        assert.equal(leave(g, floor === lead.depth ? 'cash' : 'lower'), null)
      }
      assert.deepEqual(g.deep!.recovered, [lead.item])
      assert.equal(g.auction!.owned[lead.item], 1)
    }
  }
  assert.equal(seen.size, 29)
})

test('after the original connection is lost a recovered item can still fund the caller’s neighborhood', () => {
  const g = shared()
  assert.equal(listen(g, 0, 0), null)
  g.time = g.life!.until
  assert.equal(listen(g, g.life!.serial, 1), null)
  const d = start(g)
  approach(g)
  assert.equal(pay(g, 'steps'), null)
  exit(g)
  const link = board(g.pulse!).links[0]
  delete link.partner
  link.holder = 'bot-13'
  assert.equal(outreach(g, streets[0])?.ready, false)
  assert.equal(leave(g, 'cash'), null)
  const plan = outreach(g, streets[0])!
  assert.equal(plan.ready, true)
  assert.equal(plan.caller.id, d.escort!.id)
  assert.equal(plan.type, 1)
  const cash = g.money
  assert.equal(buildTogether(g, streets[0], plan.caller.id, plan.type), null)
  assert.equal(g.money, cash)
  assert.equal(g.life!.favors[plan.caller.id], plan.favors - 1)
  assert.equal(g.renewal![streets[0]], 1)
  assert.equal(g.auction!.owned[0], 1)
})
