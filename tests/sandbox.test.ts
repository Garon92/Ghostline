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

test('the city saves and reloads a running game in its own slot', () => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    },
  })
  const snapshot = restore()!
  const g = snapshot.game
  assert.equal(g.targets.length, 612)
  advance(g, 30)
  assert.equal(start(g, 'breach', 'node-1'), null)
  g.bots[1].defeated = true
  snapshot.favorites = ['node-512', 'bot-100']
  snapshot.avatar = 13
  assert.ok(write(snapshot))
  const saved = restore()!
  assert.deepEqual(saved, snapshot)
  advance(saved.game, 6)
  assert.equal(saved.game.breaches, 1)
  store.set(key, '{"game":null}')
  assert.equal(restore(), null)
})
