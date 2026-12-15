import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, newGame, start } from '../src/game.ts'
import { categories, stock, price, sell } from '../src/exchange.ts'
import { key, write, restore } from '../src/storage.ts'

test('all specializations have a market, market prices tick once per simulated minute', () => {
  const g = newGame(77)
  assert.deepEqual(new Set(g.targets.map((t) => t.specialty)), new Set(categories.map((c) => c.id)))
  for (const category of categories) {
    assert.ok(price(g, category) > 0)
    assert.ok(price(g, category) === price(structuredClone(g), category))
  }
  const c = categories[0]
  const quote = price(g, c)
  advance(g, 59.9)
  assert.equal(quote, price(g, c))
  advance(g, 0.1)
  assert.notEqual(quote, price(g, c))
  assert.equal(quote, price(g, c, -1))
})
test('collect and resell one sample per download, never accept stale quotes or duplicate a sale', () => {
  const g = newGame(19)
  const category = categories.find((c) => c.id === g.targets[0].specialty)!
  const quote = price(g, category)
  assert.equal(stock(g), 0)
  assert.equal(start(g, 'breach', g.targets[0].id), null)
  advance(g, 6)
  assert.equal(start(g, 'download', g.targets[0].id), null)
  advance(g, 9)
  assert.equal(stock(g), 1)
  assert.equal(stock(g, category.id), 1)
  const before = g.money
  for (const invalid of [-1, 0, 2, 1.5, NaN]) assert.ok(sell(g, category, invalid, quote))
  assert.ok(sell(g, category, 1, quote + 1))
  assert.equal(g.money, before)
  assert.equal(sell(g, category, 1, quote), null)
  assert.equal(g.money, before + quote)
  assert.equal(stock(g), 0)
  assert.ok(sell(g, category, 1, quote))
  assert.equal(g.money, before + quote)
})

test('old progress migrates once, preserves equipment and running timers, leaves the original intact', () => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    },
  })
  const g = newGame(567)
  advance(g, 30)
  start(g, 'breach', 'node-1')
  g.bots[1].defeated = true
  g.upgrades.ram = 3
  const { gpu, ...hardware } = g.upgrades
  const old = {
    game: {
      ...g,
      version: 1,
      name: 'Ghost_92',
      money: 6600,
      bank: 200,
      rep: 4350,
      upgrades: hardware,
      bots: g.bots.slice(0, 12),
      targets: g.targets.filter((t) => Number(t.id.split('-')[1]) <= 12),
      missions: [{ id: 5 }],
      completed: 3,
      wonAt: 21,
      logs: [{ id: 19, tone: 'info', time: 0, text: 'K dispozici jsou 3 nové mise.' }],
    },
    sound: true,
    avatar: 13,
    paused: false,
  }
  const original = JSON.stringify(old)
  store.set('ghostline.game.v1', original)
  const saved = restore()!
  assert.equal(saved.game.version, 2)
  assert.equal(saved.avatar, 13)
  assert.equal(saved.sound, true)
  assert.equal(saved.game.name, old.game.name)
  assert.equal(saved.game.rep, 4350)
  assert.equal(saved.game.money, 6600)
  assert.equal(saved.game.bank, 200)
  assert.equal(saved.game.upgrades.gpu, 1)
  assert.equal(saved.game.upgrades.ram, 3)
  assert.equal(saved.game.bots.length, 100)
  assert.ok(saved.game.bots[1].defeated)
  assert.equal(saved.game.targets.length, 148)
  assert.ok(!('missions' in saved.game))
  assert.ok(!('wonAt' in saved.game))
  assert.ok(!saved.game.logs.some((l) => l.text.includes('mise')))
  advance(saved.game, 6)
  assert.equal(saved.game.breaches, 1)
  assert.equal(saved.game.money, 7100)
  assert.ok(write(saved))
  assert.ok(store.has(key))
  assert.deepEqual(restore(), saved)
  assert.equal(store.get('ghostline.game.v1'), original)
})
