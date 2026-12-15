import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  actions,
  advance,
  deposit,
  downloadValue,
  income,
  newGame,
  start,
  withdraw,
  type Game,
  type Op,
} from '../src/game.ts'
import {
  book,
  buySamples,
  cancelOrder,
  categories,
  exchange,
  placeOrder,
  portfolio,
  sell,
  stock,
} from '../src/exchange.ts'
import { activeModule, blueprints, equip, research, resources, type ModuleId } from '../src/lab.ts'
import { restore, write } from '../src/storage.ts'

const archive = categories.find((c) => c.id === 'Archiv')!
const vault = categories.find((c) => c.id === 'Trezor')!
const echo = blueprints.find((b) => b.id === 'echo')!

function labGame() {
  const g = newGame(181)
  // Isolate ledger and trace changes from random raids during the lab experiments.
  g.safeUntil = 1000
  return g
}

function complete(g: Game, op: Op, node: string) {
  assert.equal(start(g, op, node), null)
  const task = g.tasks.at(-1)!
  advance(g, task.end - g.time)
  assert.ok(!g.tasks.includes(task))
}

function collect(g: Game, node: string) {
  complete(g, 'breach', node)
  complete(g, 'download', node)
  complete(g, 'erase', node)
}

function researchFromDownloads(g: Game, module: ModuleId) {
  const recipe = blueprints.find((b) => b.id === module)!
  for (const c of resources(recipe)) {
    const source = g.targets.find((t) => !t.bot && t.level === 1 && t.specialty === c.id)!
    collect(g, source.id)
  }
  const wallet = g.money
  assert.equal(research(g, module), null)
  assert.equal(g.money, wallet - recipe.cost)
  advance(g, recipe.seconds)
  assert.ok(g.lab?.unlocked.includes(module))
}

function rejectsWithoutMutation(g: Game, submit: () => string | null) {
  const before = JSON.stringify(g)
  assert.ok(submit())
  assert.equal(JSON.stringify(g), before)
}

test('research consumes free samples only, preserving locked sales and the weighted cost of mixed inventory', () => {
  const g = labGame()
  collect(g, 'node-2')
  assert.equal(stock(g, archive.id), 1)
  const archiveAsk = book(g, archive).ask
  const vaultAsk = book(g, vault).ask
  assert.equal(buySamples(g, archive, 1, archiveAsk), null)
  assert.equal(buySamples(g, vault, 1, vaultAsk), null)
  assert.equal(stock(g), 3)
  // One of two archive units, and the sole vault unit, are committed to standing offers.
  assert.equal(placeOrder(g, archive, 'sell', 1, 99999), null)
  assert.equal(placeOrder(g, vault, 'sell', 1, 99999), null)
  assert.equal(stock(g), 1)
  rejectsWithoutMutation(g, () => research(g, 'echo'))
  const order = exchange(g).orders.find((o) => o.category === vault.id)!
  assert.equal(cancelOrder(g, order.id), null)
  assert.equal(stock(g), 2)
  const cash = g.money
  assert.equal(research(g, 'echo'), null)
  assert.equal(g.money, cash - echo.cost)
  assert.equal(stock(g), 0)
  assert.equal(portfolio(g, archive).locked, 1)
  assert.equal(portfolio(g, archive).total, 1)
  assert.equal(portfolio(g, vault).total, 0)
  assert.equal(book(g, vault).researchCost, vaultAsk)
  assert.equal(book(g, archive).researchCost, Math.round(archiveAsk / 2))
  assert.equal(book(g, archive).researchCost + portfolio(g, archive).cost, archiveAsk)
  assert.equal(book(g, archive).consumed, 1)
  assert.equal(book(g, vault).consumed, 1)
  assert.deepEqual(g.soldSamples, {})
  rejectsWithoutMutation(g, () => sell(g, archive, 1, book(g, archive).bid))
  assert.equal(cancelOrder(g, exchange(g).orders[0].id), null)
  assert.equal(stock(g, archive.id), 1)
  assert.equal(sell(g, archive, 1, book(g, archive).bid), null)
  assert.equal(portfolio(g, archive).cost, 0)
  assert.equal(stock(g), 0)
})

test('incomplete orders, insufficient cash, locked equipment, duplicate projects and repeat research never spend resources', () => {
  const g = labGame()
  rejectsWithoutMutation(g, () => research(g, 'echo'))
  rejectsWithoutMutation(g, () => equip(g, 'echo'))
  collect(g, 'node-2')
  assert.equal(placeOrder(g, vault, 'buy', 1, 1), null)
  rejectsWithoutMutation(g, () => research(g, 'echo'))
  collect(g, 'node-3')
  assert.equal(deposit(g, g.money - echo.cost + 1), null)
  assert.equal(g.money, echo.cost - 1)
  rejectsWithoutMutation(g, () => research(g, 'echo'))
  assert.equal(withdraw(g, 1), null)
  assert.equal(research(g, 'echo'), null)
  assert.equal(g.money, 0)
  rejectsWithoutMutation(g, () => equip(g, 'echo'))
  assert.equal(withdraw(g, g.bank), null)
  rejectsWithoutMutation(g, () => research(g, 'veil'))
  advance(g, echo.seconds)
  assert.equal(activeModule(g), null)
  assert.deepEqual(g.lab?.unlocked, ['echo'])
  rejectsWithoutMutation(g, () => research(g, 'echo'))
  rejectsWithoutMutation(g, () => equip(g, 'pulse'))
})

test('save and restore preserve a partially complete project, its consumed stock and a later equipped module', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    },
  })
  try {
    const g = labGame()
    collect(g, 'node-2')
    collect(g, 'node-3')
    assert.equal(research(g, 'echo'), null)
    advance(g, 12.25)
    const snapshot = { game: g, avatar: 0, sound: false, paused: false, favorites: [] }
    assert.ok(write(snapshot))
    const loaded = restore()!.game
    assert.deepEqual(loaded, g)
    assert.equal(stock(loaded), 0)
    const remaining = loaded.lab!.project!.until - loaded.time
    assert.equal(remaining, echo.seconds - 12.25)
    advance(loaded, remaining - 0.1)
    assert.deepEqual(loaded.lab!.unlocked, [])
    advance(loaded, 0.1)
    advance(g, remaining)
    assert.deepEqual(loaded, g)
    assert.equal(loaded.lab!.project, undefined)
    assert.deepEqual(loaded.lab!.unlocked, ['echo'])
    assert.equal(equip(loaded, 'echo'), null)
    assert.ok(write({ ...snapshot, game: loaded }))
    const active = restore()!.game
    advance(active, 120)
    assert.equal(activeModule(active), 'echo')
    assert.deepEqual(active.lab!.unlocked, ['echo'])
    assert.equal(stock(active), 0)
    assert.equal(book(active, archive).consumed, 1)
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test('Echo settles boosted data rewards, Veil cuts trace, and a running task freezes module selection', () => {
  const g = labGame()
  researchFromDownloads(g, 'echo')
  researchFromDownloads(g, 'veil')
  const source = g.targets[0]
  const plain = downloadValue(source, g)
  const heat = actions(g, source.id)[0].trace
  const cleanup = actions(g, source.id).find((a) => a.op === 'erase')!.trace
  const before = g.money
  assert.equal(equip(g, 'echo'), null)
  assert.equal(g.money, before)
  complete(g, 'breach', source.id)
  const wallet = g.money
  const amount = downloadValue(source, g)
  assert.equal(amount, Math.round(plain * 1.5))
  assert.equal(start(g, 'download', source.id), null)
  rejectsWithoutMutation(g, () => equip(g, 'veil'))
  rejectsWithoutMutation(g, () => equip(g, null))
  advance(g, g.tasks[0].end - g.time)
  assert.equal(g.money, wallet + amount)
  assert.equal(stock(g, source.specialty), 1)
  complete(g, 'erase', source.id)
  assert.equal(equip(g, 'veil'), null)
  assert.equal(downloadValue(source, g), plain)
  assert.equal(g.trace, 0)
  complete(g, 'breach', source.id)
  assert.equal(g.trace, Math.ceil(heat * 0.7))
  assert.equal(actions(g, source.id).find((a) => a.op === 'erase')!.trace, cleanup)
  assert.equal(equip(g, null), null)
  assert.equal(activeModule(g), null)
})

test('Pulse changes the next mining payments without starting a second mine', () => {
  const g = labGame()
  researchFromDownloads(g, 'pulse')
  const source = g.targets.find((t) => !t.bot && t.level === 1 && t.specialty === 'Těžba')!
  complete(g, 'breach', source.id)
  complete(g, 'link', source.id)
  const end = source.linkUntil
  const wallet = g.money
  const plain = income(g, source)
  advance(g, 3)
  assert.equal(equip(g, 'pulse'), null)
  const boosted = income(g, source)
  assert.equal(boosted, Math.round(plain * 1.5))
  advance(g, 7)
  assert.equal(g.money, wallet + 3 * plain + 7 * boosted)
  assert.equal(equip(g, null), null)
  advance(g, 5)
  assert.equal(g.money, wallet + 8 * plain + 7 * boosted)
  assert.equal(source.linkUntil, end)
})
