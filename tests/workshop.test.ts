import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame, advance } from '../src/game.ts'
import { knownDistricts, powerOn, place, blueprint, rebuild, rotate, tickBackbone } from '../src/backbone.ts'
import { acquire, assign, dispatch, dispatchQuote, runningService } from '../src/estate.ts'
import { board, playSignal, tune, you } from '../src/pulse.ts'
import { editFile, takeFile } from '../src/drive.ts'
import {
  batchFor,
  configure,
  express,
  outlets,
  production,
  rushCost,
  sources,
  stock,
  useSupply,
} from '../src/logistics.ts'

const bridge = { site: 'node-49', to: 2, kind: 'bridge' } as const
const archive = { site: 'node-49', to: 2, kind: 'archive' } as const
const accord = { site: 'node-49', to: 1, kind: 'accord' } as const
function town() {
  const g = newGame(42)
  assert.equal(playSignal(g, 0, 0, 'rescue'), null)
  assert.equal(powerOn(g), null)
  return g
}

test('map control unlocks new districts, without any gate on starting a free line', () => {
  const g = newGame(42)
  const before = structuredClone(g)
  assert.deepEqual(sources(g), [])
  assert.ok(configure(g, bridge))
  assert.ok(express(g, archive, 'cash'))
  assert.deepEqual(g, before)
  assert.equal(tune(g, 8), null)
  assert.equal(playSignal(g, g.pulse!.serial, 0, 'rescue'), null)
  assert.ok(knownDistricts(g).includes(8))
  assert.equal(powerOn(g), null)
  assert.deepEqual(sources(g)[0].exits, [])
  assert.equal(rebuild(g, place(g.backbone!.tiles, 4, 8)), null)
  assert.deepEqual(outlets(g, 8), [2, 1])
  assert.equal(configure(g, { ...bridge, site: sources(g)[0].target.id }), null)
})

test('district type, partner, installed file and closed loop determine live recipes and speed', () => {
  const g = town()
  assert.equal(sources(g)[0].partner!.name, 'Koi')
  assert.equal(production(g, bridge).speed, 2)
  assert.equal(production(g, archive).speed, 2)
  assert.ok(production(g, { ...accord, to: 2 }).error)
  assert.equal(production(g, accord).speed, 1)
  assert.equal(rebuild(g, rotate(blueprint(), 0)), null)
  assert.equal(production(g, accord).speed, 3)
  delete board(g.pulse!).links[0].partner
  assert.ok(production(g, archive).error)
  const t = g.targets.find((t) => t.specialty === 'Archiv' && !t.bot)!
  t.accessUntil = 30
  assert.equal(takeFile(g, t.id), null)
  assert.equal(editFile(g, t.id, 'install'), null)
  assert.equal(production(g, archive).speed, 1)
  assert.equal(editFile(g, t.id, 'install'), null)
  assert.ok(production(g, archive).error)
})

test('automatic production persists across disconnected wires, lost source, pause, reload and a changed recipe', () => {
  const g = town()
  assert.equal(configure(g, bridge), null)
  advance(g, 10)
  const batch = batchFor(g, 0, 2, 'bridge')!
  assert.equal(batch.progress, 20)
  tickBackbone(g)
  assert.equal(batch.progress, 20)
  assert.equal(rebuild(g, place(blueprint(), 1, null)), null)
  advance(g, 2)
  assert.equal(batch.progress, 20)
  assert.equal(rebuild(g, blueprint()), null)
  board(g.pulse!).links[0].holder = ''
  advance(g, 2)
  assert.equal(batch.progress, 20)
  board(g.pulse!).links[0].holder = you
  assert.equal(configure(g, accord), null)
  advance(g, 2)
  assert.equal(configure(g), null)
  advance(g, 2)
  assert.equal(batchFor(g, 0, 1, 'accord')!.progress, 2)
  assert.equal(configure(g, bridge), null)
  const loaded = JSON.parse(JSON.stringify(g))
  tune(loaded, 3)
  advance(loaded, 35)
  assert.equal(batchFor(loaded, 0, 2, 'bridge')!.quantity, 1)
  assert.equal(batchFor(loaded, 0, 2, 'bridge')!.progress, 0)
  assert.equal(stock(loaded, 'bridge').ready, 0)
  tune(loaded, 2)
  assert.equal(stock(loaded, 'bridge').ready, 1)
})

test('a running shift delivers across the city, a draft and rerouting do not', () => {
  const g = town()
  g.money = 5000
  assert.equal(acquire(g, 'ice'), null)
  assert.equal(express(g, archive, 'cash'), null)
  assert.equal(express(g, bridge, 'cash'), null)
  assert.equal(tune(g, 10), null)
  assert.equal(stock(g, 'archive').ready, 0)
  assert.equal(dispatch(g, dispatchQuote(g).cost), null)
  assert.equal(stock(g, 'archive').ready, 1)
  assert.equal(stock(g, 'bridge').ready, 0)
  assert.equal(assign(g, 'ice', 0, 'relay'), null)
  assert.ok(runningService(g, 'mine'))
  assert.equal(stock(g, 'bridge').ready, 0)
  assert.equal(dispatch(g, dispatchQuote(g).cost), null)
  assert.equal(stock(g, 'archive').ready, 0)
  assert.equal(stock(g, 'bridge').ready, 0)
  advance(g, 12)
  assert.equal(stock(g, 'bridge').ready, 1)
  assert.equal(production(g, bridge).speed, 3)
  assert.ok(express(g, bridge, 'btc'))
  g.estate!.wallet = rushCost.btc
  assert.equal(express(g, bridge, 'btc'), null)
  assert.equal(g.estate!.wallet, 0)
})

test('instant orders are optional and atomic, and map actions keep the incoming plan and pay the milestone only once', () => {
  const g = town()
  g.money = 0
  const p = g.pulse!,
    b = board(p)
  const plan = structuredClone(b.plan)
  assert.ok(express(g, bridge, 'cash'))
  assert.ok(express(g, bridge, 'btc'))
  assert.equal(g.backbone?.workshop, undefined)
  g.money = 3 * rushCost.cash
  for (const item of [bridge, bridge, accord]) assert.equal(express(g, item, 'cash'), null)
  assert.equal(g.money, 0)
  const old = p.serial
  assert.ok(useSupply(g, old, 3, 'bridge'))
  assert.ok(useSupply(g, old, 1, 'accord'))
  assert.equal(useSupply(g, old, 1, 'bridge'), null)
  assert.ok(useSupply(g, old, 2, 'bridge'))
  assert.equal(stock(g, 'bridge').ready, 1)
  assert.equal(b.links[1].holder, you)
  assert.equal(useSupply(g, p.serial, 3, 'accord'), null)
  assert.equal(b.links[3].partner, 'bot-13')
  assert.equal(b.links[3].holder, you)
  assert.equal(g.money, 0)
  assert.equal(useSupply(g, p.serial, 2, 'bridge'), null)
  assert.equal(g.money, 600 * g.upgrades.decoder)
  assert.equal(p.victories, 1)
  assert.deepEqual(b.plan, plan)
  assert.equal(b.step, 1)
  assert.ok(useSupply(g, p.serial, 4, 'bridge'))
})

test('delivery bypasses only the access requirement and preserves stock on duplicates or full disk', () => {
  const g = town()
  g.money = 3 * rushCost.cash
  const p = g.pulse!
  for (let i = 0; i < 3; i++) assert.equal(express(g, archive, 'cash'), null)
  assert.ok(takeFile(g, 'node-49'))
  assert.equal(useSupply(g, p.serial, 0, 'archive'), null)
  assert.equal(g.drive!.files[0].id, 'node-49')
  assert.ok(useSupply(g, p.serial, 0, 'archive'))
  assert.equal(stock(g, 'archive').ready, 2)
  const f = g.drive!.files[0]
  for (let i = 0; i < 4; i++) g.drive!.files.push({ ...f, id: 'other' + i })
  assert.ok(useSupply(g, p.serial, 1, 'archive'))
  assert.equal(stock(g, 'archive').ready, 2)
})
